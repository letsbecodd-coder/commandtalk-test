// 문구 템플릿은 아래 DATA에서 고쳐요.
// {고객} {상품} {날짜} 자리에 입력값이 들어가요. 비우면 자연스럽게 빠져요.
var DATA = {
  "배송": {
    "배송 지연": { info: "주문하신 {상품}의 배송이 예상보다 늦어지고 있어 불편을 드려 죄송합니다.", action: "택배사와 확인하여 {날짜}까지 발송·도착 상황을 다시 안내드리겠습니다." },
    "오배송": { info: "다른 상품이 발송된 점 진심으로 사과드립니다.", action: "받으신 상품 사진을 보내주시면 확인 후 올바른 상품으로 다시 보내드릴 수 있도록 처리하겠습니다." },
    "파손·분실": { info: "상품이 파손되었거나 배송 중 분실된 점 정말 죄송합니다.", action: "상태를 확인할 수 있는 사진이나 내용을 보내주시면 확인 후 가능한 방법을 안내드리겠습니다." },
    "송장 조회 문의": { info: "송장 조회와 관련해 문의 주셔서 감사합니다.", action: "발송된 송장번호와 택배사를 확인하여 조회 방법을 안내드리겠습니다." }
  },
  "교환": {
    "사이즈·옵션 변경": { info: "사이즈 또는 옵션 변경을 원하시는 내용 확인했습니다.", action: "재고를 확인한 뒤 교환 가능 여부와 접수 방법을 안내드리겠습니다." },
    "불량 교환": { info: "{상품}에 불편을 드려 죄송합니다.", action: "불량 부분이 보이는 사진을 보내주시면 확인 후 교환 절차를 안내드리겠습니다." },
    "단순 변심": { info: "단순 변심으로 교환을 원하시는 내용 확인했습니다.", action: "판매처 정책에 따라 교환 가능 여부와 배송비 등 조건을 확인하여 안내드리겠습니다." }
  },
  "환불": {
    "단순 변심": { info: "단순 변심으로 환불을 요청하신 내용 확인했습니다.", action: "판매처 정책에 따라 가능 여부와 반품 배송비 등 조건을 확인하여 안내드리겠습니다." },
    "불량·하자": { info: "상품에 하자가 있어 불편을 드려 죄송합니다.", action: "하자 부분 사진을 보내주시면 확인 후 환불 절차를 안내드리겠습니다." },
    "반품 접수 완료": { info: "반품 접수가 완료되었습니다.", action: "상품이 도착하면 상태를 확인한 뒤 환불 절차를 진행하겠습니다." },
    "환불 처리 일정 안내": { info: "환불 처리 일정에 대해 문의 주셔서 감사합니다.", action: "{날짜}까지 처리를 진행할 예정이며, 결제 수단에 따라 실제 반영까지 시간이 더 걸릴 수 있습니다." }
  }
};

var $ = function (id) { return document.getElementById(id); };
var current = "배송";

function fill(text, v) {
  return text.replace(/\{고객\}/g, v.customer).replace(/\{상품\}/g, v.product || "상품").replace(/\{날짜\}/g, v.date || "확인되는 대로");
}

function build() {
  var v = { customer: $("customer").value.trim(), product: $("product").value.trim(), date: $("date").value.trim() };
  var checked = Array.prototype.slice.call(document.querySelectorAll("#situations input:checked")).map(function (i) { return i.value; });
  if (!checked.length) { $("output").value = ""; return; }
  var items = checked.map(function (k) { return DATA[current][k]; });
  var parts = [];
  parts.push("안녕하세요, " + (v.customer ? v.customer + " 고객님, " : "고객님, ") + "문의 주셔서 감사합니다.");
  parts.push(items.map(function (i) { return fill(i.info, v); }).join(" "));
  parts.push(items.map(function (i) { return fill(i.action, v); }).join(" "));
  parts.push("추가로 궁금하신 점이 있으시면 편하게 말씀해 주세요. 감사합니다.");
  $("output").value = parts.join("\n\n");
}

function renderSituations() {
  var box = $("situations");
  box.innerHTML = "";
  Object.keys(DATA[current]).forEach(function (name) {
    var label = document.createElement("label");
    var cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = name;
    cb.addEventListener("change", build);
    label.appendChild(cb);
    label.appendChild(document.createTextNode(name));
    box.appendChild(label);
  });
  build();
}

function renderTypes() {
  var box = $("types");
  Object.keys(DATA).forEach(function (t) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = t;
    b.setAttribute("role", "radio");
    b.setAttribute("aria-checked", String(t === current));
    b.addEventListener("click", function () {
      current = t;
      Array.prototype.forEach.call(box.children, function (c) { c.setAttribute("aria-checked", String(c === b)); });
      renderSituations();
    });
    box.appendChild(b);
  });
}

["customer", "product", "date"].forEach(function (id) { $(id).addEventListener("input", build); });

$("copy").addEventListener("click", function () {
  var out = $("output");
  var done = function () { $("status").textContent = "복사했어요!"; setTimeout(function () { $("status").textContent = ""; }, 2000); };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(out.value).then(done, function () { out.select(); document.execCommand("copy"); done(); });
  } else { out.select(); document.execCommand("copy"); done(); }
});

renderTypes();
renderSituations();
