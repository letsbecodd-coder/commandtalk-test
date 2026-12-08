/* 🏭 도구 공장 기능 키트 — 모든 도구가 <script src="/kit/kit.js"></script>로 씀 (도구 스크립트보다 먼저)
   외부 서버 요청은 하지 않아요. 기록은 이 기기 브라우저(localStorage)에만 저장돼요.
   이 파일은 AI가 고치지 않아요. 사용 예시는 /kit/example/ 을 보세요. */
(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  // ── 숫자 ─────────────────────────
  /** "12,000" "1.5만" 같은 글자 → 숫자 (못 읽으면 NaN) */
  function parseNum(v) {
    if (typeof v === "number") return v;
    let s = String(v ?? "").replace(/[,\s원%]/g, "");
    let mul = 1;
    if (/만$/.test(s)) {
      mul = 10000;
      s = s.slice(0, -1);
    } else if (/억$/.test(s)) {
      mul = 100000000;
      s = s.slice(0, -1);
    }
    if (s === "" || s === "-" || s === ".") return NaN;
    const n = Number(s);
    return Number.isFinite(n) ? n * mul : NaN;
  }
  /** 12345.6 → "12,346" (digits: 소수 자리) */
  function num(n, digits = 0) {
    if (!Number.isFinite(n)) return "–";
    return n.toLocaleString("ko-KR", { minimumFractionDigits: 0, maximumFractionDigits: digits });
  }
  /** 12345 → "12,345원" */
  function won(n) {
    return Number.isFinite(n) ? `${num(Math.round(n))}원` : "–";
  }
  /** 0.1234 → "12.3%" */
  function pct(ratio, digits = 1) {
    return Number.isFinite(ratio) ? `${num(ratio * 100, digits)}%` : "–";
  }
  /** 큰 금액을 읽기 쉽게: 123456789 → "1억 2,346만원" */
  function wonKo(n) {
    if (!Number.isFinite(n)) return "–";
    const sign = n < 0 ? "-" : "";
    let v = Math.round(Math.abs(n));
    const eok = Math.floor(v / 1e8);
    v -= eok * 1e8;
    const man = Math.floor(v / 1e4);
    const rest = v - man * 1e4;
    const parts = [];
    if (eok) parts.push(`${num(eok)}억`);
    if (man) parts.push(`${num(man)}만`);
    if (rest || !parts.length) parts.push(num(rest));
    return `${sign}${parts.join(" ")}원`;
  }

  /** 입력칸에 쉼표 자동: <input inputmode="numeric" data-money> 를 Kit.moneyInputs()로 */
  function moneyInputs(root) {
    $$("input[data-money]", root).forEach((el) => {
      if (el.dataset.kitMoney) return;
      el.dataset.kitMoney = "1";
      el.setAttribute("inputmode", el.getAttribute("inputmode") || "numeric");
      el.addEventListener("input", () => {
        const n = parseNum(el.value);
        if (!Number.isFinite(n)) return;
        const pos = el.value.length - el.selectionStart;
        el.value = num(Math.trunc(n)) + (/\.\d*$/.test(el.value) ? el.value.match(/\.\d*$/)[0] : "");
        const at = Math.max(0, el.value.length - pos);
        el.setSelectionRange(at, at);
      });
    });
  }

  // ── 알림·복사·공유 ─────────────────────────
  let toastEl;
  let toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.className = "toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("is-on"), 1800);
  }

  async function copy(text, okMsg = "복사했어요") {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch {
        toast("복사하지 못했어요. 길게 눌러 직접 복사해 주세요");
        ta.remove();
        return false;
      }
      ta.remove();
    }
    toast(okMsg);
    return true;
  }

  /** 휴대폰 공유창 → 안 되면 링크 복사 */
  async function share({ title = document.title, text = "", url = location.href } = {}) {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return true;
      } catch (e) {
        if (e && e.name === "AbortError") return false;
      }
    }
    return copy(url, "링크를 복사했어요");
  }

  // ── 링크에 입력값 담기 (친구가 링크를 열면 같은 결과) ─────────────────────────
  const state = {
    /** 주소의 ?a=1&b=2 → defaults와 같은 모양의 객체 (숫자 기본값이면 숫자로) */
    read(defaults = {}) {
      const p = new URLSearchParams(location.search);
      const out = { ...defaults };
      for (const k of Object.keys(defaults)) {
        if (!p.has(k)) continue;
        const raw = p.get(k);
        const d = defaults[k];
        if (typeof d === "number") {
          const n = parseNum(raw);
          if (Number.isFinite(n)) out[k] = n;
        } else if (typeof d === "boolean") out[k] = raw === "1" || raw === "true";
        else out[k] = raw.slice(0, 500);
      }
      return out;
    },
    /** 지금 입력값 → 공유 링크 주소 */
    link(obj) {
      const p = new URLSearchParams();
      for (const [k, v] of Object.entries(obj)) {
        if (v === "" || v === null || v === undefined || (typeof v === "number" && !Number.isFinite(v))) continue;
        p.set(k, typeof v === "boolean" ? (v ? "1" : "0") : String(v));
      }
      const q = p.toString();
      return `${location.origin}${location.pathname}${q ? `?${q}` : ""}`;
    },
    /** 주소창도 조용히 바꿔 둠 (새로고침해도 유지) */
    write(obj) {
      try {
        history.replaceState(null, "", state.link(obj));
      } catch {
        /* 무시 */
      }
    },
  };

  // ── 기록 저장소 (이 기기에만) ─────────────────────────
  /**
   * const box = Kit.store("cs-reply", { max: 30 });
   * box.add({ title: "…", data: {...} }) / box.list() / box.update(id, patch) / box.remove(id) / box.clear()
   * box.exportFile() / box.importFile()  ← 기기를 바꿀 때 옮기기
   * 기록마다 id·createdAt·updatedAt이 붙고, 저장 데이터에는 schemaVersion이 있어요.
   */
  function store(name, { max = 50, version = 1 } = {}) {
    const key = `tool:${name}`;
    const listeners = new Set();
    const read = () => {
      try {
        const v = JSON.parse(localStorage.getItem(key) || "null");
        return v && Array.isArray(v.items) ? v.items : [];
      } catch {
        return [];
      }
    };
    const write = (items) => {
      try {
        localStorage.setItem(key, JSON.stringify({ schemaVersion: version, items: items.slice(0, max) }));
      } catch {
        toast("저장 공간이 부족해서 저장하지 못했어요");
      }
      listeners.forEach((fn) => fn(read()));
    };
    const id = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    return {
      list: read,
      add(item) {
        const now = Date.now();
        const rec = { ...item, id: id(), createdAt: now, updatedAt: now };
        write([rec, ...read()]);
        return rec;
      },
      update(recId, patch) {
        write(read().map((r) => (r.id === recId ? { ...r, ...patch, id: r.id, createdAt: r.createdAt, updatedAt: Date.now() } : r)));
      },
      remove(recId) {
        write(read().filter((r) => r.id !== recId));
      },
      clear() {
        write([]);
      },
      /** 기록이 바뀔 때마다 fn(목록) */
      subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      exportFile() {
        const items = read();
        if (!items.length) return toast("내보낼 기록이 없어요");
        const stamp = new Date().toISOString().slice(0, 10);
        download(`${name}-기록-${stamp}.json`, JSON.stringify({ tool: name, schemaVersion: version, items }, null, 2), "application/json");
        toast("기록 파일을 내려받았어요");
      },
      importFile() {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "application/json,.json";
        input.onchange = async () => {
          const f = input.files && input.files[0];
          if (!f) return;
          try {
            const data = JSON.parse(await f.text());
            const incoming = Array.isArray(data.items) ? data.items.filter((r) => r && typeof r.id === "string") : null;
            if (!incoming) throw new Error("bad");
            const have = new Set(read().map((r) => r.id));
            write([...incoming.filter((r) => !have.has(r.id)), ...read()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
            toast(`기록 ${incoming.length}개를 가져왔어요`);
          } catch {
            toast("이 파일은 읽을 수 없어요");
          }
        };
        input.click();
      },
    };
  }

  /**
   * 쓰다 만 입력 자동 저장 (새로고침·앱을 닫았다 열어도 그대로)
   * const draft = Kit.draft("cs-reply", { read: () => ({...지금 입력값}), apply: (v) => {...입력칸에 다시 넣기} });
   * 입력이 바뀔 때마다 draft.save(), 초기화 때 draft.clear(). 링크로 들어온 값이 있으면 그걸 먼저 써요(restore: false).
   */
  function draft(name, { read, apply, restore = true, version = 1 }) {
    const key = `tool:${name}:draft`;
    if (restore) {
      try {
        const saved = JSON.parse(localStorage.getItem(key) || "null");
        if (saved && saved.schemaVersion === version && saved.value && typeof saved.value === "object") apply(saved.value);
      } catch {
        /* 무시 */
      }
    }
    const save = debounce(() => {
      try {
        localStorage.setItem(key, JSON.stringify({ schemaVersion: version, savedAt: Date.now(), value: read() }));
      } catch {
        /* 저장 공간이 없으면 조용히 넘어가요 */
      }
    }, 300);
    return {
      save,
      clear() {
        try {
          localStorage.removeItem(key);
        } catch {
          /* 무시 */
        }
      },
    };
  }

  function download(filename, text, type = "text/plain") {
    const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ── 화면 도우미 ─────────────────────────
  /** 글자를 안전하게 넣기 (HTML로 해석하지 않음) */
  function text(el, value) {
    if (el) el.textContent = value;
  }
  /** 숫자가 바뀌면 살짝 강조 */
  function pop(el) {
    if (!el) return;
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  }
  function debounce(fn, ms = 200) {
    let t;
    return (...a) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...a), ms);
    };
  }
  function timeAgo(ms) {
    const s = Math.round((Date.now() - ms) / 1000);
    if (s < 60) return "방금";
    if (s < 3600) return `${Math.floor(s / 60)}분 전`;
    if (s < 86400) return `${Math.floor(s / 3600)}시간 전`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)}일 전`;
    return new Date(ms).toLocaleDateString("ko-KR");
  }

  /** 🌓 화면 모드: 자동 → 밝게 → 어둡게. <button data-theme-toggle> 에 자동 연결 */
  const THEME_KEY = "kit:theme";
  function applyTheme(mode) {
    if (mode === "light" || mode === "dark") document.documentElement.dataset.theme = mode;
    else delete document.documentElement.dataset.theme;
    $$("[data-theme-toggle]").forEach((b) => {
      b.textContent = mode === "light" ? "☀️" : mode === "dark" ? "🌙" : "🌓";
      b.setAttribute("aria-label", `화면 모드: ${mode === "light" ? "밝게" : mode === "dark" ? "어둡게" : "자동"}`);
    });
  }
  function initTheme() {
    let mode = "auto";
    try {
      mode = localStorage.getItem(THEME_KEY) || "auto";
    } catch {
      /* 무시 */
    }
    applyTheme(mode);
    $$("[data-theme-toggle]").forEach((b) =>
      b.addEventListener("click", () => {
        mode = mode === "auto" ? "light" : mode === "light" ? "dark" : "auto";
        try {
          localStorage.setItem(THEME_KEY, mode);
        } catch {
          /* 무시 */
        }
        applyTheme(mode);
      }),
    );
  }

  /** 탭: <div class="tabs" data-tabs><button data-tab="a">…</button></div> + <section data-panel="a"> */
  function tabs(root) {
    $$("[data-tabs]", root).forEach((bar) => {
      const btns = $$("[data-tab]", bar);
      const show = (id) => {
        btns.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === id)));
        $$("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== id));
      };
      btns.forEach((b) => {
        b.setAttribute("role", "tab");
        b.addEventListener("click", () => show(b.dataset.tab));
      });
      if (btns[0]) show((btns.find((b) => b.getAttribute("aria-selected") === "true") || btns[0]).dataset.tab);
    });
  }

  function ready(fn) {
    if (document.readyState !== "loading") fn();
    else document.addEventListener("DOMContentLoaded", fn);
  }
  /** 방문 수 세기: Vercel 방문 통계 (쿠키·개인정보 없이 페이지 방문 수만). 배포 주소에서만, 같은 사이트 안 주소라 외부 요청이 아니에요 */
  function analytics() {
    if (!/\.vercel\.app$/.test(location.hostname) || document.querySelector("script[data-kit-insights]")) return;
    window.va =
      window.va ||
      function () {
        (window.vaq = window.vaq || []).push(arguments);
      };
    const s = document.createElement("script");
    s.defer = true;
    s.src = "/_vercel/insights/script.js";
    s.dataset.kitInsights = "1";
    document.head.appendChild(s);
  }

  ready(() => {
    analytics();
    initTheme();
    moneyInputs();
    tabs();
  });

  window.Kit = Object.freeze({ $, $$, parseNum, num, won, wonKo, pct, moneyInputs, toast, copy, share, state, store, draft, download, text, pop, debounce, timeAgo, tabs });
})();
