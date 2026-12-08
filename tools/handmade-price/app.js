// 핸드메이드 판매가 계산기 — 원가·손익분기 가격·마진별 추천 판매가 (참고용)
(function () {
  "use strict";
  const { $, $$, parseNum, num, won, pct, toast, copy, share, state, store, draft, text, pop, timeAgo } = window.Kit;

  const TOOL = "handmade-price";
  const MARGINS = [10, 20, 30, 50];
  const DEFAULT_TARGET = 20;
  const MAX_MONEY = 1e9;

  const box = store(TOOL, { max: 30 });
  const fees = store(`${TOOL}-fees`, { max: 12 });

  const els = {
    name: $("#name"),
    material: $("#material"),
    shipping: $("#shipping"),
    hours: $("#hours"),
    wage: $("#wage"),
    fee: $("#fee"),
    target: $("#target"),
    price: $("#price"),
    err: $("#err"),
    shipHint: $("#ship-hint"),
    mainLabel: $("#main-label"),
    main: $("#main"),
    mainSub: $("#main-sub"),
    be: $("#be"),
    cost: $("#cost"),
    profit: $("#profit"),
    feeAmt: $("#fee-amt"),
    rows: $("#rows"),
    breakdownWrap: $("#breakdown-wrap"),
    breakdown: $("#breakdown"),
    legend: $("#legend"),
    copy: $("#copy"),
    share: $("#share"),
    save: $("#save"),
    history: $("#history"),
    feeChips: $("#fee-chips"),
    feeName: $("#fee-name"),
    feeList: $("#fee-list"),
    checkEmpty: $("#check-empty"),
    checkOut: $("#check-out"),
    cProfit: $("#c-profit"),
    cMargin: $("#c-margin"),
    cWage: $("#c-wage"),
    cGap: $("#c-gap"),
    cNote: $("#c-note"),
  };

  const NUM_FIELDS = ["material", "shipping", "hours", "wage", "fee", "target", "price"];
  const LABELS = { material: "재료비", shipping: "배송비", hours: "작업시간", wage: "시급", fee: "판매 수수료", target: "원하는 마진", price: "생각 중인 판매가" };

  // ── 입력 읽기·채우기 ─────────────────────────
  function raw(el) {
    return String(el.value || "").trim();
  }
  function read() {
    const v = {
      name: raw(els.name).slice(0, 40),
      ship: ($('input[name="ship"]:checked') || {}).value === "buyer" ? "buyer" : "me",
      round: Number(($('input[name="round"]:checked') || {}).value || 1),
    };
    for (const k of NUM_FIELDS) v[k] = parseNum(els[k].value);
    return v;
  }
  function setNum(el, n) {
    el.value = Number.isFinite(n) ? num(n, 2) : "";
  }
  function fill(v) {
    els.name.value = typeof v.name === "string" ? v.name.slice(0, 40) : "";
    for (const k of NUM_FIELDS) setNum(els[k], v[k]);
    ($(`input[name="ship"][value="${v.ship === "buyer" ? "buyer" : "me"}"]`) || $("#ship-me")).checked = true;
    ($(`input[name="round"][value="${v.round}"]`) || $("#r1")).checked = true;
  }
  const EMPTY = { name: "", material: NaN, shipping: NaN, hours: NaN, wage: NaN, fee: NaN, target: NaN, price: NaN, ship: "me", round: 1 };

  // 링크로 들어왔으면 그 값으로 시작, 아니면 쓰다 만 입력을 복원
  const fromLink = state.read({ n: "", m: NaN, s: NaN, h: NaN, w: NaN, f: NaN, t: NaN, p: NaN, sh: "me", r: 1 });
  const hasLink = ["m", "s", "h", "w", "f"].some((k) => Number.isFinite(fromLink[k]));
  if (hasLink) {
    fill({ name: fromLink.n, material: fromLink.m, shipping: fromLink.s, hours: fromLink.h, wage: fromLink.w, fee: fromLink.f, target: fromLink.t, price: fromLink.p, ship: fromLink.sh, round: fromLink.r });
  }
  const autosave = draft(TOOL, { read: () => read(), apply: fill, restore: !hasLink });

  // ── 계산 ─────────────────────────
  function roundPrice(x, unit) {
    if (!Number.isFinite(x)) return NaN;
    if (unit === 900) return Math.max(900, Math.ceil((x - 900) / 1000) * 1000 + 900);
    if (unit > 1) return Math.ceil(x / unit) * unit;
    return Math.round(x);
  }

  /** 마진 m(%)일 때 판매가·수수료·이익. 수수료+마진이 100% 이상이면 null */
  function priceAt(c, m) {
    const rest = 1 - c.f - m / 100;
    if (rest <= 0) return null;
    const exact = c.cost / rest;
    const price = m === 0 && c.round === 1 ? Math.round(exact) : roundPrice(exact, c.round);
    const feeAmt = price * c.f;
    const profit = price - feeAmt - c.cost;
    return { m, price, feeAmt, profit, realMargin: price > 0 ? profit / price : 0 };
  }

  function compute(v) {
    const z = (n) => (Number.isFinite(n) ? n : 0);
    const material = z(v.material);
    const shipping = z(v.shipping);
    const hours = z(v.hours);
    const wage = z(v.wage);
    const shipCost = v.ship === "me" ? shipping : 0;
    const labor = hours * wage;
    const cost = material + labor + shipCost;
    const f = z(v.fee) / 100;
    const target = Number.isFinite(v.target) ? v.target : DEFAULT_TARGET;
    const c = { material, shipping, shipCost, hours, wage, labor, cost, f, feePct: z(v.fee), target, round: v.round, ship: v.ship, name: v.name };
    c.breakEven = c.f < 1 ? Math.round(cost / (1 - c.f)) : NaN;
    c.main = priceAt(c, target);
    const list = Array.from(new Set([0, ...MARGINS, target])).sort((a, b) => a - b);
    c.rows = list.map((m) => ({ m, r: priceAt(c, m) }));
    c.blanks = ["shipping", "hours", "wage", "fee"].filter((k) => !(k === "shipping" && v.ship === "buyer") && !Number.isFinite(v[k]));
    return c;
  }

  // ── 입력 검사 ─────────────────────────
  /** 문제 없으면 null, 아무것도 안 넣었으면 "", 문제가 있으면 { msg, field } */
  function validate(v) {
    const main = ["material", "shipping", "hours", "wage", "fee"];
    if (main.every((k) => raw(els[k]) === "")) return "";
    for (const k of NUM_FIELDS) {
      if (raw(els[k]) !== "" && !Number.isFinite(v[k])) return { field: k, msg: `${LABELS[k]}에 숫자만 넣어 주세요. (예: 12,000)` };
      if (Number.isFinite(v[k]) && v[k] < 0) return { field: k, msg: `${LABELS[k]}은(는) 0 이상으로 넣어 주세요.` };
    }
    if (!Number.isFinite(v.material)) return { field: "material", msg: "재료비를 넣어 주세요. 재료비가 없으면 0을 넣어요." };
    for (const k of ["material", "shipping", "wage", "price"]) {
      if (Number.isFinite(v[k]) && v[k] > MAX_MONEY) return { field: k, msg: `${LABELS[k]}이(가) 너무 커요. 10억 원 아래로 넣어 주세요.` };
    }
    if (Number.isFinite(v.hours) && v.hours > 1000) return { field: "hours", msg: "작업시간은 1,000시간 아래로 넣어 주세요. 30분은 0.5로 넣어요." };
    if (Number.isFinite(v.fee) && v.fee >= 100) return { field: "fee", msg: "수수료가 100% 이상이면 계산할 수 없어요. 0~99 사이로 넣어 주세요." };
    if (Number.isFinite(v.target) && v.target >= 100) return { field: "target", msg: "마진은 100%보다 작게 넣어 주세요." };
    const c = compute(v);
    if (c.cost <= 0) return { field: "material", msg: "원가가 0원이에요. 재료비나 작업시간·시급을 넣어 주세요." };
    if (!c.main) return { field: "target", msg: "계산할 수 없어요. 수수료나 마진을 낮춰 보세요. (수수료 + 마진이 100%보다 작아야 해요)", soft: true };
    return null;
  }

  // ── 화면 그리기 ─────────────────────────
  let current = null;

  function setBig(el, n) {
    el.textContent = "";
    el.append(num(n));
    const unit = document.createElement("small");
    unit.textContent = "원";
    el.append(unit);
    pop(el);
  }

  function cell(tr, value, cls) {
    const td = document.createElement("td");
    if (cls) td.className = cls;
    td.textContent = value;
    tr.append(td);
    return td;
  }

  function renderRows(c) {
    els.rows.textContent = "";
    if (!c) {
      const tr = document.createElement("tr");
      const td = cell(tr, "비용을 넣으면 마진별 가격이 여기에 나와요", "muted");
      td.colSpan = 4;
      els.rows.append(tr);
      return;
    }
    for (const { m, r } of c.rows) {
      const tr = document.createElement("tr");
      if (m === c.target) tr.className = "is-hi";
      const th = cell(tr, m === 0 ? "손익분기" : `${num(m, 1)}%`);
      if (m === c.target && m !== 0) {
        const s = document.createElement("span");
        s.className = "sub";
        s.textContent = "원하는 마진";
        th.append(s);
      }
      if (!r) {
        const td = cell(tr, "계산 불가 (수수료+마진 100% 이상)", "na");
        td.colSpan = 3;
      } else {
        cell(tr, won(r.price), "num");
        cell(tr, won(r.feeAmt), "num");
        cell(tr, won(r.profit), `num ${r.profit < -0.5 ? "down" : ""}`);
      }
      els.rows.append(tr);
    }
  }

  function renderBreakdown(c) {
    if (!c || !c.main || c.main.price <= 0) {
      els.breakdownWrap.hidden = true;
      return;
    }
    const p = c.main.price;
    const parts = [
      ["재료비", c.material],
      ["내 작업비", c.labor],
      ["배송비", c.shipCost],
      ["수수료", c.main.feeAmt],
      ["이익", Math.max(0, c.main.profit)],
    ];
    els.breakdown.textContent = "";
    els.legend.textContent = "";
    parts.forEach(([label, val], i) => {
      if (val <= 0) return;
      const seg = document.createElement("i");
      seg.className = `c${i}`;
      seg.style.width = `${Math.min(100, (val / p) * 100)}%`;
      els.breakdown.append(seg);
      const li = document.createElement("li");
      const dot = document.createElement("span");
      dot.className = `dot c${i}`;
      li.append(dot, `${label} ${won(val)} (${pct(val / p, 0)})`);
      els.legend.append(li);
    });
    els.breakdownWrap.hidden = false;
  }

  function renderCheck(c, v) {
    const ok = c && Number.isFinite(v.price) && v.price > 0;
    els.checkEmpty.hidden = ok;
    els.checkOut.hidden = !ok;
    if (!ok) {
      text(els.checkEmpty.lastChild, c ? "생각 중인 판매가를 넣어 보세요" : "위 비용을 채우고 가격을 넣어 보세요");
      return;
    }
    const p = v.price;
    const feeAmt = p * c.f;
    const net = p - feeAmt - c.material - c.shipCost; // 내 손에 남는 돈 (작업비 포함)
    const profit = net - c.labor;
    text(els.cProfit, won(profit));
    els.cProfit.className = `stat-value ${profit < -0.5 ? "down" : profit > 0.5 ? "up" : ""}`;
    text(els.cMargin, pct(profit / p));
    text(els.cWage, c.hours > 0 ? won(net / c.hours) : "–");
    const gap = p - c.breakEven;
    text(els.cGap, `${gap > 0 ? "+" : ""}${won(gap)}`);
    els.cGap.className = `stat-value ${gap < -0.5 ? "down" : gap > 0.5 ? "up" : ""}`;
    let note;
    if (profit < -0.5) note = `이 가격이면 1개 팔 때마다 ${won(-profit)}씩 정한 시급보다 덜 받아요. 손익분기 가격은 ${won(c.breakEven)}이에요.`;
    else if (profit <= 0.5) note = "손익분기 가격과 거의 같아요. 정한 시급만큼만 남아요.";
    else note = `정한 시급을 빼고도 1개에 ${won(profit)}이 남아요.`;
    if (c.hours > 0) note += ` 작업시간 기준 실제 시급은 ${won(net / c.hours)}이에요.`;
    text(els.cNote, note);
  }

  function renderFeeChips() {
    const items = fees.list();
    const cur = parseNum(els.fee.value);
    els.feeChips.textContent = "";
    els.feeChips.hidden = !items.length;
    for (const it of items) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = `${it.data.name} ${num(it.data.fee, 2)}%`;
      b.setAttribute("aria-pressed", String(Number.isFinite(cur) && Math.abs(cur - it.data.fee) < 1e-9));
      b.onclick = () => {
        setNum(els.fee, it.data.fee);
        render();
      };
      els.feeChips.append(b);
    }
    els.feeList.textContent = "";
    for (const it of items) {
      const li = document.createElement("li");
      li.className = "list-item";
      const grow = document.createElement("div");
      grow.className = "grow";
      const t = document.createElement("div");
      t.className = "title";
      t.textContent = `${it.data.name} · ${num(it.data.fee, 2)}%`;
      grow.append(t);
      const del = document.createElement("button");
      del.className = "btn btn-sm btn-ghost";
      del.type = "button";
      del.textContent = "삭제";
      del.setAttribute("aria-label", `${it.data.name} 수수료 삭제`);
      del.onclick = () => fees.remove(it.id);
      li.append(grow, del);
      els.feeList.append(li);
    }
  }

  function render() {
    const v = read();
    const problem = validate(v);
    const hasProblem = problem && typeof problem === "object";

    els.err.hidden = !hasProblem;
    text(els.err, hasProblem ? problem.msg : "");
    NUM_FIELDS.forEach((k) => els[k].removeAttribute("aria-invalid"));
    if (hasProblem) els[problem.field].setAttribute("aria-invalid", "true");
    text(els.shipHint, v.ship === "me" ? "배송비를 원가에 넣어 판매가 안에서 회수해요." : "배송비는 구매자에게 따로 받는다고 보고 원가에서 빼요.");
    $$("[data-target]").forEach((b) => b.setAttribute("aria-pressed", String((Number.isFinite(v.target) ? v.target : DEFAULT_TARGET) === Number(b.dataset.target))));
    $$("[data-hours]").forEach((b) => b.setAttribute("aria-pressed", String(v.hours === Number(b.dataset.hours))));
    renderFeeChips();
    autosave.save();

    const c = problem === null || (hasProblem && problem.soft) ? compute(v) : null;
    current = problem === null ? c : null;

    if (!c) {
      text(els.mainLabel, "추천 판매가");
      text(els.main, "–");
      text(els.mainSub, problem === "" ? "재료비·시간·시급·수수료·배송비를 넣어 주세요" : "위 안내대로 고치면 바로 계산해요");
      [els.be, els.cost, els.profit, els.feeAmt].forEach((el) => text(el, "–"));
      renderRows(null);
      renderBreakdown(null);
      renderCheck(null, v);
      [els.copy, els.share, els.save].forEach((b) => (b.disabled = true));
      return;
    }

    text(els.mainLabel, `마진 ${num(c.target, 1)}% 추천 판매가`);
    text(els.be, won(c.breakEven));
    text(els.cost, won(c.cost));
    if (c.main) {
      setBig(els.main, c.main.price);
      text(els.profit, won(c.main.profit));
      text(els.feeAmt, won(c.main.feeAmt));
      const sub = [`손익분기 ${won(c.breakEven)}보다 ${won(c.main.price - c.breakEven)} 높아요`];
      if (c.blanks.length) sub.push(`비어 있는 ${c.blanks.map((k) => LABELS[k]).join("·")}은(는) 0으로 계산했어요`);
      text(els.mainSub, sub.join(" · "));
    } else {
      text(els.main, "계산 불가");
      text(els.mainSub, "수수료 + 마진이 100%보다 작아야 해요");
      text(els.profit, "–");
      text(els.feeAmt, "–");
    }
    renderRows(c);
    renderBreakdown(c);
    renderCheck(c, v);
    [els.copy, els.share, els.save].forEach((b) => (b.disabled = !current));
    if (current) state.write(linkState(v));
  }

  function linkState(v) {
    return { n: v.name, m: v.material, s: v.shipping, sh: v.ship, h: v.hours, w: v.wage, f: v.fee, t: v.target, r: v.round, p: v.price };
  }

  // ── 복사 문구 ─────────────────────────
  function message(c) {
    const lines = ["[핸드메이드 판매가 계산]"];
    if (c.name) lines.push(`작품: ${c.name}`);
    const parts = [`재료비 ${won(c.material)}`, `작업 ${num(c.hours, 2)}시간 × ${won(c.wage)}`];
    if (c.ship === "me") parts.push(`배송비 ${won(c.shipping)}`);
    lines.push(`원가 ${won(c.cost)} (${parts.join(" + ")})`);
    lines.push(`판매 수수료 ${num(c.feePct, 2)}%${c.ship === "buyer" ? ` · 배송비 ${won(c.shipping)}은 구매자 부담` : ""}`);
    lines.push("");
    lines.push(`손익분기 가격: ${won(c.breakEven)}`);
    for (const { m, r } of c.rows) {
      if (m === 0) continue;
      lines.push(`마진 ${num(m, 1)}%: ${r ? `${won(r.price)} (이익 ${won(r.profit)})` : "계산 불가"}${m === c.target ? " ← 원하는 마진" : ""}`);
    }
    lines.push("");
    lines.push("※ 참고용 계산이며 실제 판매 결과를 보장하지 않아요. 부가세·세금 등은 포함되지 않았어요.");
    return lines.join("\n");
  }

  // ── 기록 ─────────────────────────
  function renderHistory(items) {
    els.history.textContent = "";
    if (!items.length) {
      const li = document.createElement("li");
      li.className = "empty";
      const b = document.createElement("b");
      b.textContent = "🧶";
      li.append(b, "아직 저장한 계산이 없어요. 작품마다 저장해 두면 가격표처럼 쓸 수 있어요.");
      els.history.append(li);
      return;
    }
    for (const it of items) {
      const d = it.data || {};
      const li = document.createElement("li");
      li.className = "list-item";
      const grow = document.createElement("div");
      grow.className = "grow";
      const t = document.createElement("div");
      t.className = "title";
      t.textContent = `${d.name || "이름 없는 작품"} · ${won(d.price)}`;
      const m = document.createElement("div");
      m.className = "meta";
      m.textContent = `마진 ${num(d.target, 1)}% · 원가 ${won(d.cost)} · 손익분기 ${won(d.breakEven)} · ${timeAgo(it.createdAt)}`;
      grow.append(t, m);
      const load = document.createElement("button");
      load.className = "btn btn-sm";
      load.type = "button";
      load.textContent = "불러오기";
      load.onclick = () => {
        fill({ ...EMPTY, ...(d.input || {}) });
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
        toast("저장한 계산을 불러왔어요");
      };
      const del = document.createElement("button");
      del.className = "btn btn-sm btn-ghost";
      del.type = "button";
      del.textContent = "삭제";
      del.setAttribute("aria-label", "이 기록 삭제");
      del.onclick = () => box.remove(it.id);
      li.append(grow, load, del);
      els.history.append(li);
    }
  }

  function reset() {
    fill(EMPTY);
    autosave.clear();
    try {
      history.replaceState(null, "", location.pathname);
    } catch {
      /* 주소를 못 바꿔도 계산에는 문제없어요 */
    }
    render();
    els.material.focus();
  }

  // ── 이벤트 ─────────────────────────
  [els.name, ...NUM_FIELDS.map((k) => els[k])].forEach((el) => el.addEventListener("input", render));
  $$('input[name="ship"], input[name="round"]').forEach((el) => el.addEventListener("change", render));
  $$("[data-target]").forEach((b) =>
    b.addEventListener("click", () => {
      setNum(els.target, Number(b.dataset.target));
      render();
    }),
  );
  $$("[data-hours]").forEach((b) =>
    b.addEventListener("click", () => {
      setNum(els.hours, Number(b.dataset.hours));
      render();
    }),
  );
  $("#reset").addEventListener("click", reset);
  $("#example").addEventListener("click", () => {
    fill({ name: "라탄 컵받침 2개 세트", material: 3000, shipping: 3000, hours: 1, wage: 10000, fee: 10, target: 20, price: 20000, ship: "me", round: 1 });
    render();
    toast("예시 값을 넣었어요 (수수료 10%는 예시값이에요)");
  });
  els.copy.addEventListener("click", () => current && copy(message(current), "계산 결과를 복사했어요"));
  els.share.addEventListener("click", () => {
    if (!current) return;
    share({ title: "핸드메이드 판매가 계산기", text: `${current.name ? `${current.name} ` : ""}추천 판매가 ${won(current.main.price)} (참고용)`, url: state.link(linkState(read())) });
  });
  els.save.addEventListener("click", () => {
    if (!current) return;
    const v = read();
    box.add({
      data: {
        name: current.name,
        price: current.main.price,
        target: current.target,
        cost: current.cost,
        breakEven: current.breakEven,
        input: { name: v.name, material: v.material, shipping: v.shipping, hours: v.hours, wage: v.wage, fee: v.fee, target: v.target, price: v.price, ship: v.ship, round: v.round },
      },
    });
    toast("저장했어요");
  });
  $("#export").addEventListener("click", () => box.exportFile());
  $("#import").addEventListener("click", () => box.importFile());
  $("#clear").addEventListener("click", () => {
    if (window.confirm("저장한 계산을 모두 지울까요?")) box.clear();
  });

  $("#fee-add").addEventListener("click", () => {
    const fee = parseNum(els.fee.value);
    const name = raw(els.feeName).slice(0, 20);
    if (!Number.isFinite(fee) || fee < 0 || fee >= 100) {
      toast("먼저 위 칸에 수수료(0~99%)를 넣어 주세요");
      els.fee.focus();
      return;
    }
    if (!name) {
      toast("수수료 이름을 넣어 주세요 (예: 내 스토어)");
      els.feeName.focus();
      return;
    }
    const same = fees.list().find((it) => it.data.name === name);
    if (same) fees.update(same.id, { data: { name, fee } });
    else fees.add({ data: { name, fee } });
    els.feeName.value = "";
    toast(`'${name}' 수수료를 저장했어요`);
  });
  els.feeName.addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("#fee-add").click();
  });

  fees.subscribe(renderFeeChips);
  box.subscribe(renderHistory);
  renderHistory(box.list());
  render();
})();
