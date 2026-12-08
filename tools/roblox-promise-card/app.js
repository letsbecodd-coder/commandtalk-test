// 우리 집 로블록스 약속 카드 생성기 (비공식 도구)
(function () {
  "use strict";
  const { $, $$, parseNum, num, won, toast, copy, state, store, draft, timeAgo } = window.Kit;

  const NAME = "roblox-promise-card";
  const box = store(NAME, { max: 5 });
  const DISCLAIMER = "비공식 도구로 만든 카드예요. Roblox와 관련이 없고, 로블록스 공식 서비스가 아니에요. 공식 부모 설정에서도 함께 확인하세요.";

  // ── 선택지 ─────────────────────────
  const OPT = {
    wk: [["0", "없음"], ["30", "30분"], ["60", "1시간"], ["custom", "직접"]],
    we: [["0", "없음"], ["60", "1시간"], ["120", "2시간"], ["custom", "직접"]],
    when: [["after", "숙제·할 일을 끝낸 뒤"], ["dinner", "저녁 식사 전까지"], ["family", "가족이 집에 있을 때"], ["custom", "직접 쓰기"]],
    tb: [["reduce", "다음 날 시간 줄이기"], ["talk", "함께 이야기하고 다시 정하기"], ["custom", "직접 쓰기"]],
    pay: [["never", "하지 않아요"], ["ask", "상의 후에만"], ["limit", "월 한도"]],
    pb: [["talk", "이야기하고 그 달 결제 쉬기"], ["check", "무슨 일인지 이야기하고 다시 정하기"], ["custom", "직접 쓰기"]],
    chat: [["off", "쓰지 않아요"], ["friends", "아는 친구만"], ["together", "부모와 함께"]],
    stranger: [["reject", "받지 않아요"], ["ask", "먼저 부모에게 보여줘요"]],
    cb: [["pause", "그 주는 채팅 쉬고 이야기하기"], ["talk", "함께 이야기하고 다시 정하기"], ["custom", "직접 쓰기"]],
    tone: [["polite", "존댓말"], ["casual", "반말"]],
  };
  const BOOLS = ["end", "gift", "showP", "personal", "tell", "sign", "kid", "withName"];
  const TEXTS = ["title", "name", "whenT", "tbT", "cbT", "pbT"];
  const NUMS = ["wkC", "weC", "limit"];

  // ── 날짜 ─────────────────────────
  const pad2 = (n) => String(n).padStart(2, "0");
  const iso = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  function parseDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return iso(d) === s ? d : null;
  }
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  function addMonths(d, n) {
    const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
    return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
  }
  const longDate = (s) => {
    const d = parseDate(s);
    return d ? d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" }) : "";
  };

  const today = new Date();
  const DEF = {
    title: "우리 집 로블록스 약속", name: "", tone: "polite",
    wk: "60", wkC: NaN, we: "120", weC: NaN, when: "after", whenT: "", end: true, tb: "reduce", tbT: "",
    pay: "ask", limit: NaN, gift: true, showP: true, pb: "talk", pbT: "",
    chat: "friends", stranger: "reject", personal: true, tell: true, cb: "pause", cbT: "",
    date: iso(today), review: iso(addMonths(today, 1)), sign: true, kid: false, withName: false,
  };

  const SAFE = { stranger: "reject", personal: true, tell: true, gift: true, showP: true, end: true };
  const PRESETS = [
    { id: "first", label: "처음 시작 (초1~2)", days: 14, v: { ...SAFE, wk: "30", we: "0", when: "after", tb: "reduce", pay: "never", chat: "off" } },
    { id: "mid", label: "익숙해짐 (초3~4)", days: 30, v: { ...SAFE, wk: "60", we: "120", when: "after", tb: "reduce", pay: "ask", chat: "friends" } },
    { id: "high", label: "고학년 (초5~6)", days: 30, v: { ...SAFE, wk: "custom", wkC: 90, we: "custom", weC: 150, when: "dinner", tb: "talk", pay: "limit", limit: 10000, chat: "friends", stranger: "ask" } },
    { id: "exam", label: "시험기간", days: 14, title: "시험기간 로블록스 약속", v: { ...SAFE, wk: "0", we: "30", when: "after", tb: "talk", pay: "ask", chat: "friends" } },
    { id: "vac", label: "주말·방학", days: 30, title: "주말·방학 로블록스 약속", v: { ...SAFE, wk: "60", we: "custom", weC: 180, when: "family", tb: "reduce", pay: "ask", chat: "friends" } },
  ];
  const TITLES = new Set(["", DEF.title, ...PRESETS.filter((p) => p.title).map((p) => p.title)]);
  const same = (a, b) => a === b || (a !== a && b !== b);

  // ── 화면 요소 만들기 ─────────────────────────
  $$("[data-seg]").forEach((el) => {
    const k = el.dataset.seg;
    OPT[k].forEach(([val, label]) => {
      const input = document.createElement("input");
      input.type = "radio";
      input.name = k;
      input.id = `${k}-${val}`;
      input.value = val;
      input.dataset.k = k;
      const lab = document.createElement("label");
      lab.htmlFor = input.id;
      lab.textContent = label;
      el.append(input, lab);
    });
  });
  $$("select[data-opts]").forEach((el) => {
    OPT[el.dataset.opts].forEach(([val, label]) => {
      const o = document.createElement("option");
      o.value = val;
      o.textContent = label;
      el.append(o);
    });
  });
  const presetBox = $("#presets");
  PRESETS.forEach((p) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chip";
    b.dataset.preset = p.id;
    b.textContent = p.label;
    b.addEventListener("click", () => applyPreset(p));
    presetBox.append(b);
  });
  const MSG_KEYS = ["wkC", "weC", "limit", "title", "name", "whenT", "tbT", "pbT", "cbT", "review"];
  const msgEls = {};
  MSG_KEYS.forEach((k) => {
    const p = document.createElement("p");
    p.className = "error soft";
    p.setAttribute("role", "status");
    p.hidden = true;
    $(`[data-k="${k}"]`).closest(".field").append(p);
    msgEls[k] = p;
  });

  // ── 값 읽기·넣기 ─────────────────────────
  function normalize(raw) {
    const v = { ...DEF, ...(raw && typeof raw === "object" ? raw : {}) };
    for (const k of Object.keys(OPT)) if (!OPT[k].some((o) => o[0] === v[k])) v[k] = DEF[k];
    for (const k of TEXTS) v[k] = typeof v[k] === "string" ? v[k].slice(0, 80) : "";
    for (const k of NUMS) v[k] = typeof v[k] === "number" && Number.isFinite(v[k]) ? v[k] : NaN;
    for (const k of BOOLS) v[k] = !!v[k];
    for (const k of ["date", "review"]) if (!parseDate(v[k])) v[k] = "";
    return v;
  }
  function fill(v) {
    $$("[data-k]").forEach((el) => {
      const k = el.dataset.k;
      if (el.type === "radio") el.checked = el.value === v[k];
      else if (el.type === "checkbox") el.checked = !!v[k];
      else if (el.dataset.num !== undefined) el.value = Number.isFinite(v[k]) ? num(v[k]) : "";
      else el.value = v[k] ?? "";
    });
  }
  function read() {
    const v = { ...DEF };
    $$("[data-k]").forEach((el) => {
      const k = el.dataset.k;
      if (el.type === "radio") {
        if (el.checked) v[k] = el.value;
      } else if (el.type === "checkbox") v[k] = el.checked;
      else if (el.dataset.num !== undefined) v[k] = parseNum(el.value);
      else v[k] = el.value;
    });
    return v;
  }

  // ── 입력 검사 (부드러운 안내, 카드는 계속 만들어요) ─────────────────────────
  function validate(v) {
    const o = {};
    const bad = (k, msg) => (o[k] = { msg, invalid: true });
    const note = (k, msg) => (o[k] = { msg, invalid: false });
    [["wk", "wkC"], ["we", "weC"]].forEach(([m, c]) => {
      if (v[m] !== "custom") return;
      const n = v[c];
      if (!Number.isFinite(n)) bad(c, "시간을 분 단위 숫자로 적어 주세요. 예: 45");
      else if (n < 0) bad(c, "시간은 0분 이상으로 적어 볼까요?");
      else if (n > 1440) bad(c, "하루 시간이 너무 길어요. 다시 확인해 볼까요? (하루는 1,440분이에요)");
      else if (n > 240) note(c, "4시간이 넘어요. 아이와 충분히 이야기해 보고 정해도 좋아요.");
    });
    if (v.pay === "limit") {
      if (!Number.isFinite(v.limit)) bad("limit", "월 한도 금액을 숫자로 적어 주세요. 예: 10,000");
      else if (v.limit < 0) bad("limit", "한도는 0원 이상으로 적어 볼까요?");
      else if (v.limit > 1e7) bad("limit", "금액이 너무 커요. 1,000만 원 아래로 적어 볼까요?");
      else if (v.limit === 0) note("limit", "한도가 0원이면 결제를 하지 않는다는 뜻이에요. ‘하지 않아요’를 고르면 더 분명해요.");
    }
    if (v.title.trim().length > 30) note("title", "제목이 조금 길어요. 30자 안이면 카드에 더 깔끔하게 들어가요.");
    if (v.name.trim().length > 10) note("name", "이름이 조금 길어요. 별명으로 줄이면 카드에 더 잘 들어가요.");
    [["when", "whenT"], ["tb", "tbT"], ["pb", "pbT"], ["cb", "cbT"]].forEach(([s, t]) => {
      if (v[s] === "custom" && !v[t].trim()) note(t, "직접 쓰는 칸이 비어 있어요. 적으면 카드에 들어가요.");
    });
    if (v.date && v.review && v.review < v.date) note("review", "다시 보는 날이 약속한 날보다 빨라요. 날짜를 확인해 볼까요?");
    return o;
  }

  // ── 카드 내용 만들기 ─────────────────────────
  const dur = (m) => (m < 60 ? `${m}분` : m % 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${Math.floor(m / 60)}시간`);
  const minutes = (mode, custom) => (mode !== "custom" ? Number(mode) : Number.isFinite(custom) ? Math.min(1440, Math.max(0, Math.round(custom))) : null);

  function build(v) {
    const P = (a, b) => (v.tone === "casual" ? b : a);
    const wk = minutes(v.wk, v.wkC);
    const we = minutes(v.we, v.weC);
    const lim = Number.isFinite(v.limit) ? Math.min(1e7, Math.max(0, Math.round(v.limit))) : null;
    const clean = (s) => s.trim();

    const dayCore = (label, m) => (m === null ? `${label} 시간을 정해 주세요` : m === 0 ? `${label}은 쉬어요` : `${label} ${dur(m)}`);
    const daySent = (label, m) =>
      m === null ? null : m === 0 ? P(`${label}에는 로블록스를 쉬어요.`, `${label}에는 로블록스를 쉬어.`) : P(`${label}에는 하루 ${dur(m)}까지 해요.`, `${label}에는 하루 ${dur(m)}까지 해.`);
    const whenS = {
      after: P("숙제와 할 일을 끝낸 뒤에 시작해요.", "숙제와 할 일을 끝낸 뒤에 시작해."),
      dinner: P("저녁 식사 전에는 끝내요.", "저녁 식사 전에는 끝내."),
      family: P("가족이 집에 있을 때 해요.", "가족이 집에 있을 때 해."),
      custom: clean(v.whenT) ? P(`${clean(v.whenT)}에 해요.`, `${clean(v.whenT)}에 해.`) : null,
    }[v.when];
    const timeItems = [
      daySent("평일", wk),
      daySent("주말", we),
      whenS,
      v.end ? P("타이머가 울리면 하던 것을 바로 저장하고 끝내요.", "타이머가 울리면 하던 걸 바로 저장하고 끝내.") : null,
    ].filter(Boolean);
    const timeBreak = {
      reduce: P("약속한 시간을 넘기면 다음 날 그만큼 시간을 줄여요.", "약속한 시간을 넘기면 다음 날 그만큼 시간을 줄여."),
      talk: P("시간을 넘기면 왜 어려웠는지 함께 이야기하고 다시 정해요.", "시간을 넘기면 왜 어려웠는지 같이 이야기하고 다시 정해."),
      custom: clean(v.tbT) || P("시간을 넘기면 어떻게 할지 함께 정해요.", "시간을 넘기면 어떻게 할지 같이 정해."),
    }[v.tb];

    const payMain = {
      never: P("게임 속 물건은 사지 않아요.", "게임 속 물건은 사지 않아."),
      ask: P("사고 싶은 것이 생기면 먼저 부모님께 말해요. 허락받은 뒤에만 사요.", "사고 싶은 게 생기면 먼저 부모님께 말해. 허락받은 뒤에만 사."),
      limit: lim === null ? P("한 달에 쓸 수 있는 금액은 부모님과 함께 정해요.", "한 달에 쓸 수 있는 금액은 부모님과 같이 정해.") : P(`한 달에 ${won(lim)}까지만 쓸 수 있어요.`, `한 달에 ${won(lim)}까지만 쓸 수 있어.`),
    }[v.pay];
    const payItems = [
      payMain,
      v.gift ? P("선물카드나 친구의 부탁으로 하는 결제도 하지 않아요.", "선물카드나 친구가 부탁해서 하는 결제도 하지 않아.") : null,
      v.showP ? P("결제하기 전에 꼭 부모님께 화면을 보여줘요.", "결제하기 전에 꼭 부모님께 화면을 보여줘.") : null,
    ].filter(Boolean);
    const payBreak = {
      talk: P("약속 없이 결제하면 부모님과 이야기하고, 그 달 결제는 쉬어요.", "약속 없이 결제하면 부모님과 이야기하고, 그 달 결제는 쉬어."),
      check: P("약속 없이 결제하면 무슨 일이었는지 이야기하고 규칙을 다시 정해요.", "약속 없이 결제하면 무슨 일이었는지 이야기하고 규칙을 다시 정해."),
      custom: clean(v.pbT) || P("약속 없이 결제하면 어떻게 할지 함께 정해요.", "약속 없이 결제하면 어떻게 할지 같이 정해."),
    }[v.pb];

    const chatMain = {
      off: P("채팅은 쓰지 않아요.", "채팅은 쓰지 않아."),
      friends: P("채팅은 아는 친구와만 해요.", "채팅은 아는 친구와만 해."),
      together: P("채팅은 부모님과 함께 있을 때만 해요.", "채팅은 부모님과 같이 있을 때만 해."),
    }[v.chat];
    const strangerS = {
      reject: P("모르는 사람의 친구 요청은 받지 않아요.", "모르는 사람의 친구 요청은 받지 않아."),
      ask: P("모르는 사람의 친구 요청은 먼저 부모님께 보여줘요.", "모르는 사람의 친구 요청은 먼저 부모님께 보여줘."),
    }[v.stranger];
    const chatItems = [
      chatMain,
      strangerS,
      v.personal ? P("이름·학교·주소·사진은 말하거나 올리지 않아요.", "이름·학교·주소·사진은 말하거나 올리지 않아.") : null,
      v.tell ? P("불편한 말이나 이상한 일이 생기면 바로 말해요. 말해도 혼나지 않아요.", "불편한 말이나 이상한 일이 생기면 바로 말해. 말해도 혼나지 않아.") : null,
    ].filter(Boolean);
    const chatBreak =
      {
        pause: P("약속을 어기면 그 주는 채팅을 쉬고 부모님과 이야기해요.", "약속을 어기면 그 주는 채팅을 쉬고 부모님과 이야기해."),
        talk: P("약속을 어기면 무슨 일이었는지 함께 이야기하고 다시 정해요.", "약속을 어기면 무슨 일이었는지 같이 이야기하고 다시 정해."),
        custom: clean(v.cbT) || P("약속을 어기면 어떻게 할지 함께 정해요.", "약속을 어기면 어떻게 할지 같이 정해."),
      }[v.cb] + (v.tell ? " " + P("불편한 일을 말해 준 것은 약속을 어긴 게 아니에요.", "불편한 일을 말해 준 건 약속을 어긴 게 아니야.") : "");

    const core = [
      `${dayCore("평일", wk)} · ${dayCore("주말", we)}`,
      { never: "결제는 하지 않아요", ask: "결제는 부모와 상의 후", limit: lim === null ? "결제는 월 한도 정하기" : `결제는 월 한도 ${won(lim)}` }[v.pay],
      { off: "채팅은 쓰지 않아요", friends: "채팅은 아는 친구만", together: "채팅은 부모와 함께 있을 때만" }[v.chat],
    ];
    const rows = [
      { label: "시간", items: timeItems, brk: timeBreak, why: P("눈과 몸이 쉬고, 숙제와 잠, 가족과 노는 시간도 지킬 수 있어요.", "눈과 몸이 쉬고, 숙제랑 잠, 가족이랑 노는 시간도 지킬 수 있어.") },
      { label: "결제", items: payItems, brk: payBreak, why: P("게임 속 결제는 한번 하면 되돌리기 어려울 수 있어서, 함께 확인하려는 약속이에요.", "게임 속 결제는 한번 하면 되돌리기 어려울 수 있어서, 같이 확인하려는 약속이야.") },
      { label: "채팅·친구", items: chatItems, brk: chatBreak, why: P("온라인에서는 상대가 누구인지 알기 어려워서, 내 정보를 지키고 어른과 함께 확인하려는 약속이에요.", "온라인에서는 상대가 누구인지 알기 어려워서, 내 정보를 지키고 어른이랑 같이 확인하려는 약속이야.") },
    ];
    const review = {
      date: longDate(v.review),
      lead: v.review ? P(`${longDate(v.review)}에 함께 이야기해요.`, `${longDate(v.review)}에 같이 이야기해 보자.`) : P("정한 날에 함께 이야기해요.", "정한 날에 같이 이야기해 보자."),
      questions: [
        P("시간 약속은 잘 지켰나요?", "시간 약속은 잘 지켰어?"),
        P("결제 약속은 잘 지켰나요? 사고 싶었던 것이 있었나요?", "결제 약속은 잘 지켰어? 사고 싶었던 게 있었어?"),
        P("채팅·친구 약속은 잘 지켰나요? 불편한 일은 없었나요?", "채팅·친구 약속은 잘 지켰어? 불편한 일은 없었어?"),
      ],
    };
    const sub = [clean(v.name), longDate(v.date) ? `${longDate(v.date)} 약속` : ""].filter(Boolean).join(" · ");
    return { title: clean(v.title) || DEF.title, sub, core, rows, review, sign: v.sign, kid: v.kid, reviewTitle: P("한 달 뒤 다시 보기", "한 달 뒤 다시 보기") };
  }

  // ── 카드 그리기 (화면) ─────────────────────────
  const sheet = $("#sheet");
  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }
  function renderSheet(m) {
    sheet.className = `sheet${m.kid ? " is-read" : ""}`;
    sheet.replaceChildren();
    const head = el("div");
    head.append(el("h2", "sheet-title", m.title));
    if (m.sub) head.append(el("p", "sheet-sub", m.sub));
    sheet.append(head);

    const core = el("div", "core");
    m.core.forEach((line, i) => {
      const r = el("div", "core-line");
      r.append(el("span", "n", String(i + 1)), el("span", "", line));
      core.append(r);
    });
    sheet.append(core);

    const wrap = el("div", "table-wrap");
    const table = el("table", "table ptable");
    const hr = el("tr");
    ["항목", "우리 집 약속", "어겼을 때"].forEach((t) => hr.append(el("th", "", t)));
    const thead = el("thead");
    thead.append(hr);
    const tbody = el("tbody");
    m.rows.forEach((row) => {
      const tr = el("tr");
      const th = el("th", "", row.label);
      th.scope = "row";
      const td1 = el("td");
      td1.dataset.label = "우리 집 약속";
      const ul = el("ul");
      row.items.forEach((t) => ul.append(el("li", "", t)));
      td1.append(ul);
      const why = el("p", "why");
      why.append(el("b", "", "왜 이런 약속을 할까요? "), document.createTextNode(row.why));
      td1.append(why);
      const td2 = el("td", "", row.brk);
      td2.dataset.label = "어겼을 때";
      tr.append(th, td1, td2);
      tbody.append(tr);
    });
    table.append(thead, tbody);
    wrap.append(table);
    sheet.append(wrap);

    const back = el("div", "back");
    back.append(el("h3", "", m.reviewTitle), el("p", "", m.review.lead));
    const ul = el("ul");
    m.review.questions.forEach((q) => {
      const li = el("li");
      li.append(el("span", "sq"), el("span", "", q));
      ul.append(li);
    });
    back.append(ul);
    sheet.append(back);

    if (m.sign) {
      const s = el("div", "sign");
      s.append(el("div", "", "부모 서명"), el("div", "", "아이 서명"));
      sheet.append(s);
    }
    sheet.append(el("p", "sheet-foot", DISCLAIMER));
  }

  // ── 텍스트 복사 ─────────────────────────
  function toText(m) {
    const out = [`[${m.title}]`];
    if (m.sub) out.push(m.sub);
    out.push("", ...m.core.map((c) => `• ${c}`), "");
    m.rows.forEach((r) => {
      out.push(`■ ${r.label}`, ...r.items.map((t) => `- ${t}`), `  (어겼을 때) ${r.brk}`, "");
    });
    out.push(`[${m.reviewTitle}]`, m.review.lead, ...m.review.questions.map((q) => `□ ${q}`), "", DISCLAIMER);
    return out.join("\n");
  }

  // ── 이미지(PNG) 저장: 캔버스에 직접 그려요 ─────────────────────────
  function wrapText(ctx, t, maxW) {
    const lines = [];
    let cur = "";
    for (const ch of t) {
      if (ctx.measureText(cur + ch).width > maxW && cur) {
        const sp = cur.lastIndexOf(" ");
        if (sp > 0 && ch !== " ") {
          lines.push(cur.slice(0, sp));
          cur = cur.slice(sp + 1) + ch;
        } else {
          lines.push(cur);
          cur = ch === " " ? "" : ch;
        }
      } else cur += ch;
    }
    lines.push(cur);
    return lines;
  }
  function paint(ctx, W, m, draw, C, FONT) {
    const pad = 64;
    const inner = W - pad * 2;
    const k = m.kid ? 1.12 : 1;
    let y = pad;
    const lines = (t, size, weight, w) => {
      ctx.font = `${weight} ${size * k}px ${FONT}`;
      return wrapText(ctx, t, w);
    };
    const put = (t, { size = 26, weight = 500, color = C.text, x = pad, w = inner, lh = 1.5, gap = 0 } = {}) => {
      const ls = lines(t, size, weight, w);
      if (draw) {
        ctx.fillStyle = color;
        ctx.textBaseline = "top";
        ls.forEach((l, i) => ctx.fillText(l, x, y + i * size * k * lh));
      }
      y += ls.length * size * k * lh + gap;
    };
    put(m.title, { size: 46, weight: 800, lh: 1.3, gap: m.sub ? 6 : 24 });
    if (m.sub) put(m.sub, { size: 24, color: C.sub, gap: 26 });

    const bp = 28;
    const coreW = inner - bp * 2 - 44;
    let h = bp * 2;
    m.core.forEach((c) => (h += lines(c, 32, 800, coreW).length * 32 * k * 1.4 + 14));
    h -= 14;
    if (draw) {
      ctx.fillStyle = C.tint;
      ctx.fillRect(pad, y, inner, h);
    }
    const y0 = y;
    y += bp;
    m.core.forEach((c, i) => {
      if (draw) {
        ctx.fillStyle = C.accent;
        ctx.beginPath();
        ctx.arc(pad + bp + 16, y + 16 * k + 4, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = `800 20px ${FONT}`;
        ctx.textBaseline = "middle";
        ctx.textAlign = "center";
        ctx.fillText(String(i + 1), pad + bp + 16, y + 16 * k + 5);
        ctx.textAlign = "left";
      }
      put(c, { size: 32, weight: 800, x: pad + bp + 44, w: coreW, lh: 1.4, gap: 14 });
    });
    y = y0 + h + 36;

    m.rows.forEach((r) => {
      put(r.label, { size: 30, weight: 800, color: C.accent, gap: 8 });
      r.items.forEach((t) => put(`• ${t}`, { size: 25, x: pad + 8, w: inner - 8, gap: 6 }));
      put(`어겼을 때 ▸ ${r.brk}`, { size: 23, color: C.sub, x: pad + 8, w: inner - 8, gap: m.kid ? 6 : 18 });
      if (m.kid) put(`왜 이런 약속을 할까요? ${r.why}`, { size: 23, color: C.accent, x: pad + 8, w: inner - 8, gap: 18 });
      if (draw) {
        ctx.fillStyle = C.border;
        ctx.fillRect(pad, y, inner, 2);
      }
      y += 22;
    });

    put(m.reviewTitle, { size: 28, weight: 800, gap: 4 });
    put(m.review.lead, { size: 23, color: C.sub, gap: 12 });
    m.review.questions.forEach((q) => {
      if (draw) {
        ctx.strokeStyle = C.sub;
        ctx.lineWidth = 2;
        ctx.strokeRect(pad + 2, y + 6, 22, 22);
      }
      put(q, { size: 24, x: pad + 40, w: inner - 40, gap: 10 });
    });
    y += 10;

    if (m.sign) {
      y += 50;
      const half = (inner - 60) / 2;
      if (draw) {
        ctx.fillStyle = C.sub;
        ctx.fillRect(pad, y, half, 2);
        ctx.fillRect(pad + half + 60, y, half, 2);
        ctx.font = `500 20px ${FONT}`;
        ctx.textBaseline = "top";
        ctx.fillText("부모 서명", pad, y + 8);
        ctx.fillText("아이 서명", pad + half + 60, y + 8);
      }
      y += 56;
    }
    y += 10;
    put(DISCLAIMER, { size: 19, color: C.sub, lh: 1.5 });
    return y + pad;
  }
  function savePng() {
    const m = current;
    const W = 1080;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = 100;
    let ctx = c.getContext("2d");
    if (!ctx || !c.toBlob) return toast("이 화면에서는 이미지 저장이 어려워요. 인쇄에서 PDF로 저장해 주세요");
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#0d8a67";
    const C = { text: "#191f28", sub: "#4e5968", border: "#e5e8eb", accent, tint: `${accent}1a` };
    const FONT = getComputedStyle(document.body).fontFamily || "sans-serif";
    const h = Math.ceil(paint(ctx, W, m, false, C, FONT));
    c.height = Math.max(h, 1400);
    ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, W, c.height);
    paint(ctx, W, m, true, C, FONT);
    c.toBlob((blob) => {
      if (!blob) return toast("이미지를 만들지 못했어요. 인쇄에서 PDF로 저장해 주세요");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "로블록스-약속카드.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast("이미지를 저장했어요");
    }, "image/png");
  }

  // ── 화면 갱신 ─────────────────────────
  let current = build(DEF);
  let cur = DEF;
  const linkObj = (v) => {
    const o = { ...v };
    if (!v.withName) delete o.name;
    return o;
  };

  function render() {
    const v = read();
    cur = v;
    const msgs = validate(v);
    MSG_KEYS.forEach((k) => {
      msgEls[k].hidden = !msgs[k];
      msgEls[k].textContent = msgs[k] ? msgs[k].msg : "";
      const input = $(`[data-k="${k}"]`);
      if (msgs[k] && msgs[k].invalid) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    });
    $$("[data-when]").forEach((e) => {
      const [k, vals] = e.dataset.when.split("=");
      e.hidden = !vals.split("|").includes(String(v[k]));
    });
    const pr = PRESETS.find((p) => Object.keys(p.v).every((k) => same(p.v[k], v[k])));
    $$("[data-preset]").forEach((b) => b.setAttribute("aria-pressed", String(!!pr && pr.id === b.dataset.preset)));
    current = build(v);
    renderSheet(current);
    autosave.save();
    state.write(linkObj(v));
  }

  function applyPreset(p) {
    const v = read();
    const next = { ...v, ...p.v };
    if (TITLES.has(v.title.trim())) next.title = p.title || DEF.title;
    next.review = iso(addDays(parseDate(v.date) || new Date(), p.days));
    fill(normalize(next));
    render();
    toast(`‘${p.label}’ 예시를 넣었어요`);
  }

  function reset() {
    fill(normalize(DEF));
    autosave.clear();
    try {
      history.replaceState(null, "", location.pathname);
    } catch {
      /* 무시 */
    }
    render();
    toast("처음 상태로 되돌렸어요");
  }

  // ── 기록 ─────────────────────────
  const hist = $("#history");
  function renderHistory(items) {
    hist.replaceChildren();
    if (!items.length) {
      const li = el("li", "empty");
      li.append(el("b", "", "🗂️"), document.createTextNode("아직 저장한 카드가 없어요. ‘이 기기에 저장’을 눌러 보세요."));
      hist.append(li);
      return;
    }
    items.forEach((it) => {
      let data;
      let m;
      try {
        data = normalize(it.data);
        m = build(data);
      } catch {
        return;
      }
      const li = el("li", "list-item");
      const grow = el("div", "grow");
      grow.append(el("div", "title", m.title), el("div", "meta", `${m.core[0]} · ${timeAgo(it.createdAt)}`));
      const load = el("button", "btn btn-sm", "불러오기");
      load.type = "button";
      load.onclick = () => {
        fill(data);
        render();
        $("#out").scrollIntoView({ behavior: "smooth", block: "start" });
      };
      const del = el("button", "btn btn-sm btn-ghost", "삭제");
      del.type = "button";
      del.setAttribute("aria-label", "이 카드 기록 삭제");
      del.onclick = () => box.remove(it.id);
      li.append(grow, load, del);
      hist.append(li);
    });
  }

  // ── 시작 ─────────────────────────
  const qs = new URLSearchParams(location.search);
  const hasLink = Object.keys(DEF).some((k) => qs.has(k));
  fill(normalize(DEF));
  if (hasLink) fill(normalize(state.read(DEF)));
  const autosave = draft(NAME, { read, apply: (v) => fill(normalize(v)), restore: !hasLink });

  $$("[data-k]").forEach((e) => {
    e.addEventListener("input", render);
    e.addEventListener("change", render);
  });
  $$("[data-rd],[data-rm]").forEach((b) =>
    b.addEventListener("click", () => {
      const base = parseDate($("#date").value) || new Date();
      $("#review").value = iso(b.dataset.rd ? addDays(base, Number(b.dataset.rd)) : addMonths(base, Number(b.dataset.rm)));
      render();
    }),
  );
  $("#reset").addEventListener("click", reset);
  $("#example").addEventListener("click", () => {
    fill(normalize({ ...DEF, name: "하늘" }));
    render();
    toast("초3 예시를 불러왔어요 (이름은 예시예요)");
  });
  $("#copy").addEventListener("click", () => copy(toText(current), "약속 카드 글을 복사했어요"));
  $("#link").addEventListener("click", () => copy(state.link(linkObj(cur)), cur.withName && cur.name.trim() ? "링크를 복사했어요 (아이 이름 포함)" : "링크를 복사했어요 (아이 이름은 빠져 있어요)"));
  $("#png").addEventListener("click", savePng);
  $("#print").addEventListener("click", () => window.print());
  $("#save").addEventListener("click", () => {
    box.add({ title: current.title, data: cur });
    toast("이 기기에 저장했어요");
  });
  $("#export").addEventListener("click", () => box.exportFile());
  $("#import").addEventListener("click", () => box.importFile());
  $("#clear").addEventListener("click", () => {
    if (window.confirm("저장한 카드를 모두 지울까요?")) box.clear();
  });

  box.subscribe(renderHistory);
  renderHistory(box.list());
  render();
})();
