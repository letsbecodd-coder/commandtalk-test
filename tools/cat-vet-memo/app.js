// 고양이 병원 방문 증상 메모: 체크한 내용을 정리해 보여 주기만 해요 (진단·조언 없음)
(function () {
  "use strict";
  const { $, $$, num, toast, copy, share, store, draft, text, pop } = window.Kit;

  const SYMPTOMS = ["구토", "설사", "식욕 저하", "기력 저하", "기침/재채기", "침 흘림", "입 냄새", "입 만지면 아파함", "한쪽으로만 씹음", "체중 감소", "눈곱/눈물", "과도한 그루밍·긁기", "숨소리 이상", "소변 이상"];
  const URINE = ["색이 진해요", "색이 연해요", "양이 많아요", "양이 적어요", "피가 섞인 것 같아요", "자주 가는데 조금씩 봐요", "힘들어 보여요"];
  const same = (arr) => arr.map((v) => [v, v]);
  const OPTS = {
    onset: [["today", "오늘"], ["yesterday", "어제"], ["d3", "2~3일 전"], ["w1", "1주 전"], ["w2", "2주 이상"], ["date", "날짜 고르기"]],
    trend: same(["점점 심해짐", "비슷함", "나아지는 중", "왔다 갔다 함"]),
    meal: [["100", "100%"], ["75", "75%"], ["50", "50%"], ["25", "25%"], ["0", "0%"]],
    food: same(["건식", "습식", "둘 다"]),
    water: same(["평소와 비슷", "늘어남", "줄어듦"]),
    treat: same(["먹음", "안 먹음"]),
    stool: same(["정상", "무름", "설사", "단단함", "피 섞임"]),
    sex: same(["수컷", "암컷"]),
    neuter: same(["중성화 함", "중성화 안 함"]),
  };
  const ONSET_TEXT = { today: "오늘", yesterday: "어제", d3: "2~3일 전", w1: "1주 전", w2: "2주 이상 전" };
  const PRESETS = [
    { label: "구내염 의심 증상", sym: ["입 냄새", "침 흘림", "식욕 저하"] },
    { label: "구토/설사", sym: ["구토", "설사"] },
    { label: "소변 이상", sym: ["소변 이상"] },
    { label: "식욕 부진", sym: ["식욕 저하", "기력 저하"] },
  ];
  const TEXT_KEYS = ["name", "age", "weight", "hist", "other", "date", "pee", "peeU", "poo", "pooU", "ask"];
  const LIMITS = { name: 20, age: 20, weight: 10, hist: 300, other: 100, date: 10, pee: 10, peeU: 10, poo: 10, pooU: 10, ask: 400 };
  const BLANK = { name: "", age: "", sex: "", neuter: "", weight: "", hist: "", sym: [], other: "", onset: "", date: "", trend: "", meal: "", food: "", water: "", treat: "", pee: "", peeU: "", poo: "", pooU: "", stool: "", urine: [], ask: "" };
  const PROFILE_KEYS = ["name", "age", "sex", "neuter", "weight", "hist", "peeU", "pooU", "food"];
  const FOOT = "진단이 아닌 보호자 기록용 메모입니다.";

  const box = store("cat-vet-memo", { max: 10 });
  const profileBox = store("cat-vet-memo-profile", { max: 1 });

  // ── 입력값 정리 (링크·저장 데이터가 이상해도 안전하게) ─────────────────────────
  function normalize(raw) {
    const o = raw && typeof raw === "object" ? raw : {};
    const v = { ...BLANK, sym: [], urine: [] };
    for (const k of TEXT_KEYS) if (typeof o[k] === "string") v[k] = o[k].slice(0, LIMITS[k]);
    for (const k of Object.keys(OPTS)) if (typeof o[k] === "string" && OPTS[k].some((p) => p[0] === o[k])) v[k] = o[k];
    if (Array.isArray(o.sym)) v.sym = SYMPTOMS.filter((s) => o.sym.includes(s));
    if (Array.isArray(o.urine)) v.urine = URINE.filter((s) => o.urine.includes(s));
    return v;
  }
  let S = normalize(null);
  let compareId = "";

  // ── 계산 도우미 ─────────────────────────
  function toNum(s) {
    const t = String(s ?? "").replace(/[,\s]/g, "").replace(/(회|kg|KG|㎏|%)$/, "");
    return /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
  }
  const filled = (s) => String(s ?? "").trim() !== "";
  const cnt = (s) => {
    const n = toNum(s);
    return Number.isInteger(n) && n <= 20 ? n : NaN;
  };
  const wt = (s) => {
    const n = toNum(s);
    return n >= 0.3 && n <= 15 ? n : NaN;
  };
  const DAY = 864e5;
  const sod = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
  const ymd = (d) => `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
  function parseDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || "");
    if (!m) return null;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const daysAgo = (d) => Math.round((sod(new Date()) - d) / DAY);
  function onsetInfo(v) {
    if (!v.onset) return null;
    if (v.onset !== "date") return { label: ONSET_TEXT[v.onset] };
    const d = parseDate(v.date);
    if (!d) return { missing: true };
    const n = daysAgo(d);
    if (n < 0) return { label: md(d), future: true };
    return { label: n === 0 ? "오늘" : `${md(d)}(${n}일 전)` };
  }
  const sign = (n, unit, digits = 0) => {
    const r = Number(n.toFixed(digits));
    return r === 0 ? "같음" : `${r > 0 ? "+" : "−"}${num(Math.abs(r), digits)}${unit}`;
  };
  const words = (n, unit, digits = 0) => {
    const r = Number(n.toFixed(digits));
    return r === 0 ? "같음" : `${num(Math.abs(r), digits)}${unit} ${r > 0 ? "증가" : "감소"}`;
  };
  const ageText = (a) => (/^\d+$/.test(a.trim()) ? `${a.trim()}살` : a.trim());
  const mealText = (m) => `평소의 ${m}%${m === 0 ? "(거의 안 먹음)" : ""}`;

  // ── 메모 내용 만들기 ─────────────────────────
  function derive(v) {
    return { meal: v.meal === "" ? NaN : Number(v.meal), pee: cnt(v.pee), peeU: cnt(v.peeU), poo: cnt(v.poo), pooU: cnt(v.pooU), weight: wt(v.weight) };
  }

  function build(v, prevRec) {
    const x = derive(v);
    const on = onsetInfo(v);
    const syms = [...v.sym, ...(v.other.trim() ? [v.other.trim()] : [])];
    const parts = [];
    if (syms.length) parts.push(`${on && on.label ? `${on.label}부터 ` : ""}${syms.slice(0, 3).join(", ")}${syms.length > 3 ? ` 외 ${syms.length - 3}개` : ""}`);
    else if (on && on.label) parts.push(`${on.label}부터 증상`);
    if (!Number.isNaN(x.meal)) parts.push(`식사량 ${mealText(x.meal)}`);
    if (!Number.isNaN(x.pee)) parts.push(`소변 ${x.pee}회${!Number.isNaN(x.peeU) ? `(평소 ${x.peeU}회)` : ""}`);
    if (!Number.isNaN(x.poo)) parts.push(`대변 ${x.poo}회${!Number.isNaN(x.pooU) ? `(평소 ${x.pooU}회)` : ""}`);

    const info = [v.name.trim() || "고양이", v.age.trim() && ageText(v.age), v.sex && `${v.sex}${v.neuter ? `(${v.neuter})` : ""}`, !v.sex && v.neuter, !Number.isNaN(x.weight) && `${num(x.weight, 1)}kg`].filter(Boolean);

    const timeline = [];
    if (on && on.label) timeline.push([on.label, `증상 시작${syms.length ? `: ${syms.join(", ")}` : ""}`]);
    if (v.trend) timeline.push(["지금까지", `증상 변화: ${v.trend}`]);

    const pd = prevRec ? normalize(prevRec.data) : null;
    const px = pd ? derive(pd) : null;
    const rows = [];
    if (!Number.isNaN(x.meal)) rows.push(["식사량", "100%", `${x.meal}%`, sign(x.meal - 100, "%p")]);
    const pair = (label, a, b) => {
      if (Number.isNaN(a) && Number.isNaN(b)) return;
      rows.push([label, Number.isNaN(b) ? "–" : `${b}회`, Number.isNaN(a) ? "–" : `${a}회`, !Number.isNaN(a) && !Number.isNaN(b) ? sign(a - b, "회") : "–"]);
    };
    pair("소변 횟수(하루)", x.pee, x.peeU);
    pair("대변 횟수(하루)", x.poo, x.pooU);
    if (v.water) rows.push(["물 마시는 양", "–", v.water, "–"]);
    if (v.stool) rows.push(["대변 상태", "–", v.stool, "–"]);
    if (v.urine.length) rows.push(["소변 상태", "–", v.urine.join(", "), "–"]);
    if (!Number.isNaN(x.weight)) rows.push(["체중", "–", `${num(x.weight, 1)}kg`, px && !Number.isNaN(px.weight) ? `${sign(x.weight - px.weight, "kg", 1)} (지난 메모 대비)` : "–"]);

    const others = [];
    if (v.food) others.push(`사료: ${v.food}`);
    if (v.treat) others.push(`간식: ${v.treat}`);

    let compare = null;
    if (pd) {
      const label = md(new Date(prevRec.createdAt));
      const crow = [];
      const sent = [];
      if (!Number.isNaN(x.meal) && !Number.isNaN(px.meal)) {
        crow.push(["식사량", `${px.meal}%`, `${x.meal}%`, sign(x.meal - px.meal, "%p")]);
        sent.push(`식사량 ${words(x.meal - px.meal, "%p")}`);
      }
      [["소변 횟수", "pee"], ["대변 횟수", "poo"]].forEach(([l, k]) => {
        if (Number.isNaN(x[k]) || Number.isNaN(px[k])) return;
        crow.push([l, `${px[k]}회`, `${x[k]}회`, sign(x[k] - px[k], "회")]);
        sent.push(`${l} ${words(x[k] - px[k], "회")}`);
      });
      if (!Number.isNaN(x.weight) && !Number.isNaN(px.weight)) {
        crow.push(["체중", `${num(px.weight, 1)}kg`, `${num(x.weight, 1)}kg`, sign(x.weight - px.weight, "kg", 1)]);
        sent.push(`체중 ${words(x.weight - px.weight, "kg", 1)}`);
      }
      const before = [...pd.sym, ...(pd.other.trim() ? [pd.other.trim()] : [])];
      if (before.length || syms.length) {
        const add = syms.filter((s) => !before.includes(s));
        const gone = before.filter((s) => !syms.includes(s));
        const chg = [add.length && `추가: ${add.join(", ")}`, gone.length && `없어짐: ${gone.join(", ")}`].filter(Boolean).join(" / ");
        crow.push(["증상", before.join(", ") || "–", syms.join(", ") || "–", chg || "같음"]);
      }
      compare = { label, rows: crow, sentence: sent.length ? `지난번(${label})보다 ${sent.join(", ")}` : `지난번(${label})과 숫자로 비교할 항목이 아직 없어요` };
    }

    const ask = v.ask.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
    return {
      date: ymd(new Date()),
      summary: parts.join(" · "),
      info: info.join(" · "),
      hist: v.hist.trim(),
      syms,
      timeline,
      rows,
      others,
      compare,
      ask,
      x,
      empty: !parts.length && !rows.length && !timeline.length,
    };
  }

  // ── 메모 그리기·글자로 바꾸기 ─────────────────────────
  function h(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function table(head, rows) {
    const wrap = h("div", "table-wrap");
    const t = h("table", "table");
    const tr = h("tr");
    head.forEach((c) => tr.append(h("th", "", c)));
    t.append(tr);
    for (const r of rows) {
      const row = h("tr");
      r.forEach((c) => row.append(h("td", "", c)));
      t.append(row);
    }
    wrap.append(t);
    return wrap;
  }
  function renderMemo(el, m) {
    el.textContent = "";
    if (m.empty) {
      const e = h("div", "empty");
      e.append(h("b", "", "📝"), "증상을 체크하면 메모가 여기에 나타나요");
      el.append(e, h("p", "memo-foot", FOOT));
      return;
    }
    const sec = (title, node) => {
      el.append(h("h3", "", title), node);
    };
    el.append(h("h2", "", "고양이 병원 방문 증상 메모"), h("p", "memo-meta", `${m.date} 작성 · ${m.info}`));
    if (m.hist) el.append(h("p", "memo-meta", `기존 질환·복용약: ${m.hist}`));
    el.append(h("p", "memo-sum", m.summary || "체크한 내용이 아직 없어요"));
    if (m.syms.length) {
      const ul = h("ul");
      m.syms.forEach((s) => ul.append(h("li", "", s)));
      sec("증상", ul);
    }
    if (m.timeline.length) {
      const ul = h("ul");
      m.timeline.forEach(([w, t]) => {
        const li = h("li");
        li.append(h("b", "", `${w} `), t);
        ul.append(li);
      });
      sec("경과", ul);
    }
    if (m.rows.length) sec("평소와 비교", table(["항목", "평소", "요즘", "변화"], m.rows));
    if (m.others.length) sec("그 밖의 상태", h("p", "", m.others.join(" · ")));
    if (m.compare) {
      const d = h("div");
      d.append(h("p", "", m.compare.sentence));
      if (m.compare.rows.length) d.append(table(["항목", "지난번", "이번", "변화"], m.compare.rows));
      sec(`지난 메모와 비교 (${m.compare.label})`, d);
    }
    const ol = h("ol");
    if (m.ask.length) m.ask.forEach((q) => ol.append(h("li", "", q)));
    else for (let i = 0; i < 3; i++) ol.append(h("li", "blank"));
    sec("병원에 물어볼 것", ol);
    el.append(h("p", "memo-foot", FOOT));
  }
  function toText(m) {
    const L = [`[고양이 병원 방문 증상 메모] ${m.date}`, m.info];
    if (m.hist) L.push(`기존 질환·복용약: ${m.hist}`);
    L.push("", "■ 요약", m.summary);
    if (m.syms.length) L.push("", "■ 증상", ...m.syms.map((s) => `- ${s}`));
    if (m.timeline.length) L.push("", "■ 경과", ...m.timeline.map(([w, t]) => `- ${w}: ${t}`));
    if (m.rows.length) L.push("", "■ 평소와 비교 (항목 / 평소 / 요즘 / 변화)", ...m.rows.map((r) => `- ${r.join(" / ")}`));
    if (m.others.length) L.push("", "■ 그 밖의 상태", m.others.join(" · "));
    if (m.compare) L.push("", `■ 지난 메모와 비교 (${m.compare.label})`, m.compare.sentence, ...m.compare.rows.map((r) => `- ${r.join(" / ")}`));
    L.push("", "■ 병원에 물어볼 것", ...(m.ask.length ? m.ask.map((q, i) => `${i + 1}. ${q}`) : ["1.", "2.", "3."]));
    L.push("", `※ ${FOOT}`);
    return L.join("\n");
  }

  // ── 입력 검사 (막지 않고 부드럽게 안내만) ─────────────────────────
  function validate(v) {
    const out = [];
    if (!v.sym.length && !v.other.trim()) out.push({ msg: "증상을 하나 이상 골라 주세요. 고르지 않아도 메모는 만들어져요." });
    if (v.onset === "date") {
      const d = parseDate(v.date);
      if (!d) out.push({ msg: "시작한 날을 골라 주세요.", ids: ["f-date"] });
      else if (daysAgo(d) < 0) out.push({ msg: "시작한 날이 오늘보다 뒤예요. 날짜를 다시 확인해 주세요.", ids: ["f-date"] });
    }
    [["pee", "요즘 소변"], ["peeU", "평소 소변"], ["poo", "요즘 대변"], ["pooU", "평소 대변"]].forEach(([k, l]) => {
      if (filled(v[k]) && Number.isNaN(cnt(v[k]))) out.push({ msg: `${l} 횟수를 다시 확인해 주세요. 0~20 사이의 정수로 넣어 주세요.`, ids: [`f-${k}`] });
    });
    if (filled(v.weight) && Number.isNaN(wt(v.weight))) out.push({ msg: "체중을 다시 확인해 주세요. kg 단위 숫자로 넣어 주세요 (예: 4.2).", ids: ["f-weight"] });
    return out;
  }

  // ── 화면 갱신 ─────────────────────────
  const el = {
    sum: $("#sum"),
    sub: $("#sum-sub"),
    memo: $("#memo"),
    notes: $("#notes"),
    btns: ["#copy", "#room", "#print", "#share", "#save"].map((s) => $(s)),
  };
  let current = null;
  const autosave = draft("cat-vet-memo", { read: () => S, apply: (v) => (S = normalize(v)), restore: false });
  let draftReady = false;

  function setVal(node, val) {
    if (node && node.value !== val) node.value = val;
  }
  function sync() {
    TEXT_KEYS.forEach((k) => setVal($(`#f-${k}`), S[k]));
    $$("[data-opt]").forEach((g) => {
      const k = g.dataset.opt;
      $$(".opt", g).forEach((b) => b.setAttribute("aria-pressed", String(S[k] === b.dataset.v)));
    });
    $$("[data-multi]").forEach((g) => $$("input", g).forEach((i) => (i.checked = S[g.dataset.multi].includes(i.value))));
    $("#date-wrap").hidden = S.onset !== "date";
    if (PROFILE_KEYS.some((k) => filled(S[k]))) $("#info-box").open = true;
  }
  function statLabel(l, u) {
    return Number.isNaN(u) ? l : `${l} (평소 ${u}회)`;
  }
  function render() {
    const issues = validate(S);
    $$("[aria-invalid]").forEach((n) => n.removeAttribute("aria-invalid"));
    el.notes.textContent = "";
    issues.forEach((i) => {
      el.notes.append(h("div", "notice warn", i.msg));
      (i.ids || []).forEach((id) => $(`#${id}`).setAttribute("aria-invalid", "true"));
    });

    const prev = box.list().find((r) => r.id === compareId) || null;
    const m = build(S, prev);
    current = m;
    const had = el.sum.textContent;
    text(el.sum, m.summary || "증상을 체크해 보세요");
    if (had !== el.sum.textContent) pop(el.sum);
    text(el.sub, m.empty ? "체크하는 즉시 아래 메모가 바뀌어요" : `${m.date} 작성 · ${m.info}`);
    text($("#st-meal"), Number.isNaN(m.x.meal) ? "–" : `${m.x.meal}%`);
    text($("#st-pee"), Number.isNaN(m.x.pee) ? "–" : `${m.x.pee}회`);
    text($("#st-poo"), Number.isNaN(m.x.poo) ? "–" : `${m.x.poo}회`);
    text($("#st-pee-l"), statLabel("소변", m.x.peeU));
    text($("#st-poo-l"), statLabel("대변", m.x.pooU));
    renderMemo(el.memo, m);
    el.btns.forEach((b) => (b.disabled = m.empty));
    if (draftReady) autosave.save();
  }
  function update() {
    sync();
    render();
  }

  // ── 입력칸 만들기·연결 ─────────────────────────
  function toggleKey(k, v) {
    S[k] = S[k] === v ? "" : v;
    if (k === "onset" && S.onset === "date" && !S.date) {
      const t = new Date();
      S.date = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    }
    update();
  }
  $$("[data-opt]").forEach((g) => {
    const k = g.dataset.opt;
    OPTS[k].forEach(([v, label]) => {
      const b = h("button", "opt", label);
      b.type = "button";
      b.dataset.v = v;
      b.addEventListener("click", () => toggleKey(k, v));
      g.append(b);
    });
  });
  $$("[data-multi]").forEach((g) => {
    const k = g.dataset.multi;
    (k === "sym" ? SYMPTOMS : URINE).forEach((label) => {
      const l = h("label", "check");
      const i = document.createElement("input");
      i.type = "checkbox";
      i.value = label;
      i.addEventListener("change", () => {
        S[k] = (k === "sym" ? SYMPTOMS : URINE).filter((s) => (s === label ? i.checked : S[k].includes(s)));
        render();
      });
      l.append(i, h("span", "", label));
      g.append(l);
    });
  });
  TEXT_KEYS.forEach((k) =>
    $(`#f-${k}`).addEventListener("input", (e) => {
      S[k] = e.target.value;
      if (k === "date") sync();
      render();
    }),
  );
  $$("[data-step]").forEach((b) =>
    b.addEventListener("click", () => {
      const k = b.dataset.step;
      const n = toNum(S[k]);
      const next = Math.max(0, Math.min(99, (Number.isNaN(n) ? (Number(b.dataset.dir) > 0 ? 0 : 1) : Math.round(n)) + Number(b.dataset.dir)));
      S[k] = String(next);
      update();
    }),
  );
  PRESETS.forEach((p) => {
    const b = h("button", "chip", p.label);
    b.type = "button";
    b.addEventListener("click", () => {
      S.sym = SYMPTOMS.filter((s) => S.sym.includes(s) || p.sym.includes(s));
      update();
      toast("증상을 체크했어요. 아래에서 고칠 수 있어요");
    });
    $("#presets").append(b);
  });

  // ── 예시·지우기 ─────────────────────────
  function fill(v) {
    S = normalize(v);
    update();
  }
  $("#example").addEventListener("click", () => {
    fill({
      name: "나비", age: "7살", sex: "암컷", neuter: "중성화 함", weight: "4.1", hist: "특이 질환 없음, 복용 중인 약 없음",
      sym: ["입 냄새", "침 흘림", "식욕 저하", "입 만지면 아파함", "한쪽으로만 씹음"], onset: "d3", trend: "점점 심해짐",
      meal: "50", food: "둘 다", water: "평소와 비슷", treat: "안 먹음", pee: "3", peeU: "4", poo: "1", pooU: "1", stool: "정상",
      ask: "입 안을 살펴봐 주실 수 있을까요?\n집에서 기록해 올 것이 더 있을까요?",
    });
    toast("예시로 채웠어요");
  });
  $("#reset").addEventListener("click", () => {
    S = normalize(null);
    compareId = "";
    autosave.clear();
    update();
    renderCompare(box.list());
    toast("지웠어요");
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // ── 복사·인쇄·공유·진료실 ─────────────────────────
  $("#copy").addEventListener("click", () => current && !current.empty && copy(toText(current), "메모를 복사했어요. 메시지에 붙여 넣어 보세요"));
  $("#print").addEventListener("click", () => current && !current.empty && window.print());
  function encode(v) {
    const c = {};
    for (const [k, val] of Object.entries(v)) if (Array.isArray(val) ? val.length : val !== "") c[k] = val;
    let bin = "";
    new TextEncoder().encode(JSON.stringify(c)).forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decode(s) {
    try {
      const b = s.replace(/-/g, "+").replace(/_/g, "/");
      const bin = atob(b + "=".repeat((4 - (b.length % 4)) % 4));
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    } catch {
      return null;
    }
  }
  $("#share").addEventListener("click", () => {
    if (!current || current.empty) return;
    share({ title: "고양이 병원 방문 증상 메모", text: "고양이 병원 방문 증상 메모예요 (링크를 받은 사람은 내용을 볼 수 있어요)", url: `${location.origin}${location.pathname}#d=${encode(S)}` });
  });
  const layer = $("#room-layer");
  function closeRoom() {
    layer.hidden = true;
    document.body.classList.remove("lock");
  }
  $("#room").addEventListener("click", () => {
    if (!current || current.empty) return;
    renderMemo($("#room-memo"), current);
    layer.hidden = false;
    document.body.classList.add("lock");
    layer.scrollTop = 0;
    $("#room-close").focus();
  });
  $("#room-close").addEventListener("click", closeRoom);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !layer.hidden) closeRoom();
  });

  // ── 이 기기 기록·프로필 ─────────────────────────
  function profileOf(v) {
    const p = {};
    PROFILE_KEYS.forEach((k) => (p[k] = v[k]));
    return p;
  }
  function saveProfile() {
    const p = profileBox.list()[0];
    if (p) profileBox.update(p.id, { data: profileOf(S) });
    else profileBox.add({ data: profileOf(S) });
  }
  $("#profile-save").addEventListener("click", () => {
    if (!PROFILE_KEYS.some((k) => filled(S[k]))) return toast("저장할 정보를 먼저 넣어 주세요");
    saveProfile();
    toast("고양이 프로필을 저장했어요");
  });
  $("#profile-load").addEventListener("click", () => {
    const p = profileBox.list()[0];
    if (!p) return;
    const saved = normalize(p.data);
    PROFILE_KEYS.forEach((k) => (S[k] = saved[k]));
    update();
    toast("프로필을 불러왔어요");
  });
  profileBox.subscribe((items) => ($("#profile-load").disabled = !items.length));
  $("#profile-load").disabled = !profileBox.list().length;

  $("#save").addEventListener("click", () => {
    if (!current || current.empty) return;
    box.add({ title: current.summary, data: S });
    if (PROFILE_KEYS.some((k) => filled(S[k]))) saveProfile();
    toast("이 기기에 저장했어요 (최근 10개까지)");
  });
  $("#export").addEventListener("click", () => box.exportFile());
  $("#import").addEventListener("click", () => box.importFile());
  $("#clear").addEventListener("click", () => {
    if (!window.confirm("저장한 방문 메모와 고양이 프로필, 쓰던 입력을 모두 지울까요?")) return;
    box.clear();
    profileBox.clear();
    autosave.clear();
    compareId = "";
    toast("전체 삭제했어요");
  });

  function renderHistory(items) {
    const ul = $("#history");
    ul.textContent = "";
    if (!items.length) {
      const li = h("li", "empty");
      li.append(h("b", "", "🐈"), "아직 저장한 방문 메모가 없어요");
      ul.append(li);
      return;
    }
    for (const it of items) {
      const li = h("li", "list-item");
      const grow = h("div", "grow");
      grow.append(h("div", "title", it.title || "방문 메모"), h("div", "meta", `${md(new Date(it.createdAt))} 저장`));
      const load = h("button", "btn btn-sm", "불러오기");
      load.type = "button";
      load.addEventListener("click", () => {
        fill(it.data);
        window.scrollTo({ top: 0, behavior: "smooth" });
        toast("불러왔어요");
      });
      const cmp = h("button", "btn btn-sm", "비교");
      cmp.type = "button";
      cmp.setAttribute("aria-label", "이 메모와 비교하기");
      cmp.addEventListener("click", () => {
        compareId = it.id;
        renderCompare(box.list());
        render();
        $("#memo").scrollIntoView({ behavior: "smooth", block: "start" });
      });
      const del = h("button", "btn btn-sm btn-ghost", "삭제");
      del.type = "button";
      del.setAttribute("aria-label", "이 기록 삭제");
      del.addEventListener("click", () => box.remove(it.id));
      li.append(grow, load, cmp, del);
      ul.append(li);
    }
  }
  function renderCompare(items) {
    if (compareId && !items.some((r) => r.id === compareId)) compareId = "";
    const sel = $("#compare");
    sel.textContent = "";
    const none = h("option", "", items.length ? "비교 안 함" : "저장한 메모가 없어요");
    none.value = "";
    sel.append(none);
    items.forEach((r) => {
      const o = h("option", "", `${md(new Date(r.createdAt))} · ${(r.title || "방문 메모").slice(0, 30)}`);
      o.value = r.id;
      sel.append(o);
    });
    sel.value = compareId;
    sel.disabled = !items.length;
  }
  $("#compare").addEventListener("change", (e) => {
    compareId = e.target.value;
    render();
  });
  box.subscribe((items) => {
    renderHistory(items);
    renderCompare(items);
    render();
  });

  // ── 시작: 링크 > 쓰다 만 입력 > 저장한 프로필 ─────────────────────────
  const hashMatch = /[#&]d=([^&]{1,8000})/.exec(location.hash);
  const fromLink = hashMatch ? decode(hashMatch[1]) : null;
  if (fromLink) {
    S = normalize(fromLink);
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch {
      /* 무시 */
    }
    toast("공유 링크로 열었어요");
  } else {
    const p = profileBox.list()[0];
    if (p) S = normalize({ ...BLANK, ...p.data });
    try {
      const saved = JSON.parse(localStorage.getItem("tool:cat-vet-memo:draft") || "null");
      if (saved && saved.schemaVersion === 1 && saved.value && typeof saved.value === "object") S = normalize(saved.value);
    } catch {
      /* 무시 */
    }
  }
  renderHistory(box.list());
  renderCompare(box.list());
  update();
  draftReady = true;
})();
