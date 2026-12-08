// AI가 만든 PR은 도구 폴더 하나(tools/<이름>/)만 바꿀 수 있어요.
// 사용: node scripts/scope.mjs <기준 커밋>
import { execFileSync } from "node:child_process";

const base = process.argv[2];
if (!base || !/^[0-9a-f]{7,40}$/.test(base)) {
  console.log("❌ 기준 커밋이 없어요");
  process.exit(1);
}
const out = execFileSync("git", ["diff", "--name-only", `${base}...HEAD`], { encoding: "utf8" });
const changed = out.split("\n").filter(Boolean);
const folders = new Set(changed.map((f) => f.split("/").slice(0, 2).join("/")));
const ok =
  changed.length > 0 &&
  folders.size === 1 &&
  changed.every((f) => /^tools\/[a-z0-9]+(?:-[a-z0-9]+)*\//.test(f));
if (!ok) {
  console.log("❌ AI 제작 PR은 도구 폴더 하나(tools/<이름>/) 안의 파일만 바꿀 수 있어요. 바뀐 파일:");
  for (const f of changed) console.log(`  - ${f}`);
  process.exit(1);
}
console.log(`✅ 범위 통과: ${[...folders][0]}/ (${changed.length}개 파일)`);
