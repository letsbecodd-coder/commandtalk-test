(function () {
  var ids = ["material", "hours", "wage", "fee", "ship"];
  var names = { material: "재료비", hours: "작업시간", wage: "시급", fee: "수수료", ship: "배송비" };
  var MARGINS = [10, 20, 30, 50];
  var $ = function (id) { return document.getElementById(id); };
  function won(n) { return Math.round(n).toLocaleString("ko-KR") + "원"; }

  function calc() {
    var msg = $("msg"), result = $("result");
    var v = {};
    var anyFilled = ids.some(function (id) { return $(id).value !== ""; });
    result.hidden = true;
    if (!anyFilled) { msg.textContent = "값을 입력하면 결과가 나와요."; return; }
    for (var i = 0; i < ids.length; i++) {
      var el = $(ids[i]);
      if (el.value.trim() === "" || el.validity.badInput) {
        msg.textContent = names[ids[i]] + "을(를) 숫자로 입력해 주세요. (없으면 0)";
        return;
      }
      var n = Number(el.value);
      if (!isFinite(n)) { msg.textContent = names[ids[i]] + "을(를) 숫자로 입력해 주세요."; return; }
      if (n < 0) { msg.textContent = names[ids[i]] + "은(는) 0 이상으로 입력해 주세요."; return; }
      v[ids[i]] = n;
    }
    var fee = v.fee / 100;
    var cost = v.material + v.hours * v.wage + v.ship;
    var rows = [];
    if (fee >= 1) { msg.textContent = "계산할 수 없어요. 수수료나 마진을 낮춰 보세요."; return; }
    var be = cost / (1 - fee);
    rows.push({ label: "손익분기 (이익 0)", price: be, profit: be - be * fee - cost, cls: "be" });
    var blocked = [];
    MARGINS.forEach(function (m) {
      var d = 1 - fee - m / 100;
      if (d <= 0) { blocked.push(m); return; }
      var p = cost / d;
      rows.push({ label: "마진 " + m + "%", price: p, profit: p * m / 100 });
    });
    msg.textContent = blocked.length
      ? "마진 " + blocked.join("·") + "%는 계산할 수 없어요. 수수료나 마진을 낮춰 보세요."
      : "";
    $("cost").textContent = won(cost);
    var tb = $("rows");
    tb.innerHTML = "";
    rows.forEach(function (r) {
      var tr = document.createElement("tr");
      if (r.cls) tr.className = r.cls;
      [r.label, won(r.price), won(r.profit)].forEach(function (t) {
        var td = document.createElement("td");
        td.textContent = t;
        tr.appendChild(td);
      });
      tb.appendChild(tr);
    });
    result.hidden = false;
  }

  ids.forEach(function (id) { $(id).addEventListener("input", calc); });
  $("f").addEventListener("submit", function (e) { e.preventDefault(); calc(); });
})();
