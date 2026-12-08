// 도구 공장 첫 화면: tools/ 폴더 목록(GitHub 공개 목록)을 읽고, 각 도구 페이지의 제목·설명·색을 카드로 보여 줘요.
// 도구가 늘어나도 이 파일을 고칠 필요가 없어요.
(function () {
  "use strict";
  const { $ } = window.Kit;
  const REPO = "letsbecodd-coder/commandtalk-test";
  const list = $("#tools");
  const count = $("#count");

  function message(icon, text) {
    list.innerHTML = "";
    const li = document.createElement("li");
    li.className = "empty";
    const b = document.createElement("b");
    b.textContent = icon;
    li.append(b, text);
    list.append(li);
  }

  async function folders() {
    // 1순위: 배포된 tools.json (있으면), 2순위: GitHub 공개 목록
    try {
      const r = await fetch("/tools.json", { cache: "no-store" });
      if (r.ok) {
        const names = await r.json();
        if (Array.isArray(names)) return names.filter((n) => typeof n === "string");
      }
    } catch {
      /* 다음 방법으로 */
    }
    const r = await fetch(`https://api.github.com/repos/${REPO}/contents/tools?ref=main`, { headers: { accept: "application/vnd.github+json" } });
    if (!r.ok) throw new Error(String(r.status));
    const items = await r.json();
    return items.filter((i) => i.type === "dir" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(i.name)).map((i) => i.name);
  }

  async function info(name) {
    const r = await fetch(`/tools/${name}/`, { cache: "no-store" });
    if (!r.ok) return null;
    const doc = new DOMParser().parseFromString(await r.text(), "text/html");
    const title = (doc.querySelector('meta[property="og:title"]')?.getAttribute("content") || doc.title || name).trim();
    const desc = (doc.querySelector('meta[name="description"]')?.getAttribute("content") || "").trim();
    const accent = (doc.querySelector('meta[name="theme-color"]')?.getAttribute("content") || "").trim();
    return { name, title: title.split(/\s[—|-]\s/)[0].slice(0, 40), desc: desc.slice(0, 120), accent: /^#[0-9a-f]{3,8}$/i.test(accent) ? accent : "" };
  }

  function card(t) {
    const li = document.createElement("li");
    const a = document.createElement("a");
    a.className = "tool";
    a.href = `/tools/${t.name}/`;
    const icon = document.createElement("span");
    icon.className = "tool-icon";
    icon.textContent = Array.from(t.title)[0] || "·";
    if (t.accent) icon.style.setProperty("--tool-accent", t.accent);
    const body = document.createElement("span");
    body.className = "tool-body";
    const n = document.createElement("span");
    n.className = "tool-name";
    n.textContent = t.title;
    const d = document.createElement("span");
    d.className = "tool-desc";
    d.textContent = t.desc;
    body.append(n, d);
    const go = document.createElement("span");
    go.className = "tool-go";
    go.setAttribute("aria-hidden", "true");
    go.textContent = "›";
    a.append(icon, body, go);
    li.append(a);
    return li;
  }

  (async () => {
    try {
      const names = await folders();
      const tools = (await Promise.all(names.map((n) => info(n).catch(() => null)))).filter(Boolean);
      if (!tools.length) return message("🛠️", "아직 공개된 도구가 없어요. 곧 채워질 거예요");
      list.innerHTML = "";
      tools.sort((a, b) => a.title.localeCompare(b.title, "ko")).forEach((t) => list.append(card(t)));
      count.textContent = `${tools.length}개`;
    } catch {
      message("⚠️", "목록을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요");
    }
  })();
})();
