// 예시 도구: 모임비 나누기 — 디자인·기능 키트(Kit) 쓰는 법을 보여 줘요
(function () {
  "use strict";
  const { $, $$, parseNum, num, won, toast, copy, share, state, store, draft, text, pop, timeAgo } = window.Kit;

  const box = store("example-split", { max: 20 });
  const els = {
    total: $("#total"),
    people: $("#people"),
    err: $("#err"),
    each: $("#each"),
    eachSub: $("#each-sub"),
    collected: $("#collected"),
    left: $("#left"),
    copy: $("#copy"),
    share: $("#share"),
    save: $("#save"),
    history: $("#history"),
  };

  function fill(v) {
    els.total.value = Number.isFinite(v.total) ? num(v.total) : "";
    els.people.value = Number.isFinite(v.people) ? num(v.people) : "";
    const r = $(`input[name="round"][value="${v.round}"]`) || $("#r1");
    r.checked = true;
  }

  // 링크로 들어왔으면 그 값으로 시작, 아니면 쓰다 만 입력을 복원
  const fromLink = state.read({ total: NaN, people: NaN, round: 1 });
  const hasLink = Number.isFinite(fromLink.total) || Number.isFinite(fromLink.people);
  if (hasLink) fill(fromLink);
  const autosave = draft("example-split", { read: () => read(), apply: fill, restore: !hasLink });

  let current = null;

  function read() {
    return {
      total: parseNum(els.total.value),
      people: parseNum(els.people.value),
      round: Number(($('input[name="round"]:checked') || {}).value || 1),
    };
  }

  function validate(v) {
    if (!Number.isFinite(v.total) && !Number.isFinite(v.people)) return "";
    if (!Number.isFinite(v.total) || v.total <= 0) return "총 금액을 0보다 크게 넣어 주세요.";
    if (v.total > 1e10) return "금액이 너무 커요. 100억 원 아래로 넣어 주세요.";
    if (!Number.isFinite(v.people) || v.people < 2) return "인원은 2명 이상으로 넣어 주세요.";
    if (!Number.isInteger(v.people) || v.people > 1000) return "인원은 1,000명 이하의 정수로 넣어 주세요.";
    return null;
  }

  function render() {
    const v = read();
    const problem = validate(v);
    els.err.hidden = !problem;
    text(els.err, problem || "");
    [els.total, els.people].forEach((el) => el.removeAttribute("aria-invalid"));
    if (problem) (Number.isFinite(v.total) && v.total > 0 ? els.people : els.total).setAttribute("aria-invalid", "true");

    autosave.save();
    if (problem !== null) {
      current = null;
      text(els.each, "–");
      text(els.eachSub, "총액과 인원을 넣어 주세요");
      text(els.collected, "–");
      text(els.left, "–");
      [els.copy, els.share, els.save].forEach((b) => (b.disabled = true));
      return;
    }
    const each = Math.ceil(v.total / v.people / v.round) * v.round;
    const collected = each * v.people;
    current = { ...v, each, collected, left: collected - v.total };
    els.each.innerHTML = "";
    els.each.append(num(each));
    const unit = document.createElement("small");
    unit.textContent = "원";
    els.each.append(unit);
    pop(els.each);
    text(els.eachSub, `${won(v.total)} ÷ ${num(v.people)}명${v.round > 1 ? ` · ${num(v.round)}원 단위 올림` : ""}`);
    text(els.collected, won(collected));
    text(els.left, won(collected - v.total));
    [els.copy, els.share, els.save].forEach((b) => (b.disabled = false));
    state.write({ total: v.total, people: v.people, round: v.round });
  }

  function reset() {
    fill({ total: NaN, people: NaN, round: 1 });
    autosave.clear();
    try {
      history.replaceState(null, "", location.pathname);
    } catch {
      /* 무시 */
    }
    render();
    els.total.focus();
  }

  function message(c) {
    return [`[모임비 안내]`, `총 ${won(c.total)} / ${num(c.people)}명`, `👉 1인당 ${won(c.each)}`, c.left > 0 ? `(남는 ${won(c.left)}은 다음 모임비로 둘게요)` : ""]
      .filter(Boolean)
      .join("\n");
  }

  function renderHistory(items) {
    els.history.innerHTML = "";
    if (!items.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.innerHTML = "<b>🧾</b>";
      li.append("아직 저장한 계산이 없어요");
      els.history.append(li);
      return;
    }
    for (const it of items) {
      const li = document.createElement("li");
      li.className = "list-item";
      const grow = document.createElement("div");
      grow.className = "grow";
      const t = document.createElement("div");
      t.className = "title";
      t.textContent = `1인당 ${won(it.data.each)} · ${num(it.data.people)}명`;
      const m = document.createElement("div");
      m.className = "meta";
      m.textContent = `총 ${won(it.data.total)} · ${timeAgo(it.createdAt)}`;
      grow.append(t, m);
      const load = document.createElement("button");
      load.className = "btn btn-sm";
      load.type = "button";
      load.textContent = "불러오기";
      load.onclick = () => {
        els.total.value = num(it.data.total);
        els.people.value = num(it.data.people);
        const rr = $(`input[name="round"][value="${it.data.round}"]`);
        if (rr) rr.checked = true;
        render();
        window.scrollTo({ top: 0, behavior: "smooth" });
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

  // 이벤트
  [els.total, els.people].forEach((el) => el.addEventListener("input", render));
  $$('input[name="round"]').forEach((el) => el.addEventListener("change", render));
  $$("[data-add]").forEach((b) =>
    b.addEventListener("click", () => {
      const cur = parseNum(els.total.value);
      els.total.value = num((Number.isFinite(cur) ? cur : 0) + Number(b.dataset.add));
      render();
    }),
  );
  $("#reset").addEventListener("click", reset);
  $("#example").addEventListener("click", () => {
    fill({ total: 187000, people: 6, round: 1000 });
    render();
    toast("예시 값을 넣었어요");
  });
  els.copy.addEventListener("click", () => current && copy(message(current), "안내 문구를 복사했어요"));
  els.share.addEventListener("click", () => current && share({ title: "모임비 나누기", text: message(current), url: state.link({ total: current.total, people: current.people, round: current.round }) }));
  els.save.addEventListener("click", () => {
    if (!current) return;
    box.add({ data: current });
    toast("저장했어요");
  });
  $("#export").addEventListener("click", () => box.exportFile());
  $("#import").addEventListener("click", () => box.importFile());
  $("#clear").addEventListener("click", () => {
    if (window.confirm("저장한 계산을 모두 지울까요?")) box.clear();
  });

  box.subscribe(renderHistory);
  renderHistory(box.list());
  render();
})();
