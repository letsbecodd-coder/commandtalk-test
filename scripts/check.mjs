// 자동 검사: 자바스크립트 문법, HTML이 가리키는 파일, 도구 페이지 기본 태그, 외부 요청 금지
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const skip = new Set(["node_modules", ".git", ".github"]);
const files = [];
(function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else files.push(p);
  }
})(root);

const rel = (f) => path.relative(root, f).split(path.sep).join("/");
let failed = 0;
const fail = (msg) => {
  failed++;
  console.log(`❌ ${msg}`);
};

for (const f of files.filter((f) => /\.(m?js)$/.test(f))) {
  try {
    execFileSync(process.execPath, ["--check", f], { stdio: "pipe" });
  } catch (e) {
    fail(`문법 오류: ${rel(f)}\n${e.stderr}`);
  }
}

for (const f of files.filter((f) => f.endsWith(".html"))) {
  const html = readFileSync(f, "utf8");
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"#?:]+)"/g)) {
    if (ref.startsWith("//")) continue; // 외부 주소는 아래 "외부 요청 금지"에서 걸러요
    // "/kit/kit.css"처럼 /로 시작하면 저장소 맨 위 기준 (배포 주소와 같아요)
    const target = ref.startsWith("/") ? path.join(root, ref) : path.resolve(path.dirname(f), ref);
    if (!existsSync(target)) fail(`${rel(f)}가 없는 파일을 가리켜요: ${ref}`);
  }
}

// 도구 폴더: tools/<영어-소문자-하이픈>/index.html 필수 + 기본 태그
const TOOL_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const toolsDir = path.join(root, "tools");
for (const e of existsSync(toolsDir) ? readdirSync(toolsDir, { withFileTypes: true }) : []) {
  if (!e.isDirectory()) {
    if (e.name !== ".gitkeep") fail(`tools/ 바로 아래에는 폴더만 둬요: tools/${e.name}`);
    continue;
  }
  const name = `tools/${e.name}`;
  if (!TOOL_RE.test(e.name)) fail(`폴더 이름은 영어 소문자·숫자·하이픈만: ${name}`);
  const index = path.join(toolsDir, e.name, "index.html");
  if (!existsSync(index)) {
    fail(`${name}/index.html이 없어요`);
    continue;
  }
  const html = readFileSync(index, "utf8");
  const need = [
    [/<title>[^<]+<\/title>/i, "<title>"],
    [/<meta\s+name="description"\s+content="[^"]+"/i, '설명 메타 태그(name="description")'],
    [/<meta\s+property="og:title"\s+content="[^"]+"/i, "og:title"],
    [/<meta\s+property="og:description"\s+content="[^"]+"/i, "og:description"],
    [/<meta\s+name="viewport"/i, "모바일 viewport"],
    [/<link[^>]+href="\/kit\/kit\.css"/i, '디자인 키트 연결(<link rel="stylesheet" href="/kit/kit.css" />)'],
    [/<script[^>]+src="\/kit\/kit\.js"/i, '기능 키트 연결(<script src="/kit/kit.js"></script>)'],
  ];
  for (const [re, label] of need) if (!re.test(html)) fail(`${name}/index.html에 ${label}이 없어요`);
}

// 외부 요청 금지: 도구 안 HTML·JS·CSS에서 외부 스크립트·스타일·서버 호출
for (const f of files.filter((f) => /^tools\//.test(rel(f)) && /\.(html|m?js|css)$/.test(f))) {
  const text = readFileSync(f, "utf8");
  if (/<script[^>]+src="(https?:)?\/\//i.test(text)) fail(`${rel(f)}: 외부 스크립트는 못 써요`);
  if (/<link[^>]+href="(https?:)?\/\//i.test(text) && /<link[^>]+rel="stylesheet"/i.test(text)) fail(`${rel(f)}: 외부 스타일시트는 못 써요`);
  if (/@import\s+(url\()?["']?(https?:)?\/\//i.test(text)) fail(`${rel(f)}: 외부 CSS import는 못 써요`);
  if (/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(/.test(text) || /new\s+(XMLHttpRequest|WebSocket|EventSource)\b/.test(text))
    fail(`${rel(f)}: 외부 서버 요청(fetch 등)은 못 써요`);
  if (/<form[^>]+action="(https?:)?\/\//i.test(text)) fail(`${rel(f)}: 외부로 보내는 폼은 못 써요`);
  if (/type="(email|tel)"/i.test(text)) fail(`${rel(f)}: 이메일·전화번호 입력칸은 못 써요 (개인정보)`);
  // 생략 금지: 만들다 만 흔적
  const lazy = text.match(
    /\b(TODO|FIXME|TBD)\b|(나머지|이하|추가|기타)\s*(로직|코드|기능|부분|처리)?\s*(은|는|도)?\s*(구현|작성)\s*(예정|필요|하세요|해\s*주세요)?|구현\s*(예정|필요)|(\.\.\.|…)\s*(생략|중략)|(생략|중략)\s*(\.\.\.|…|\))|\/\/\s*(\.\.\.|…)\s*$|placeholder\s+(logic|code|implementation)|rest of (the )?(code|logic)/im,
  );
  if (lazy) fail(`${rel(f)}: 만들다 만 흔적이 있어요 ("${lazy[0].trim()}"). 생략 없이 끝까지 구현해 주세요`);
}

console.log(failed ? `\n${failed}개 문제` : "✅ 검사 통과");
process.exit(failed ? 1 : 0);
