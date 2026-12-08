// 셀러 CS 답변 문구 생성기 — 문의 유형 + 상황 체크 → 정중한 답변 문구
(function () {
  "use strict";
  const { $, $$, parseNum, num, won, toast, copy, share, state, store, draft, text, pop, timeAgo } = window.Kit;
  const TOOL = "cs-reply";

  // ── 한국어 조사 (받침에 따라 이/가, 을/를 …) ─────────────────────────
  // 숫자 끝 글자의 받침: 0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔 → 받침 있음 (1·7·8은 ㄹ)
  const DIGIT_TAIL = { 0: "x", 1: "l", 2: "", 3: "x", 4: "", 5: "", 6: "x", 7: "l", 8: "l", 9: "" };
  function tail(word) {
    const ch = String(word).trim().slice(-1);
    if (!ch) return null;
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const jong = (code - 0xac00) % 28;
      return jong === 0 ? "" : jong === 8 ? "l" : "x";
    }
    if (/[0-9]/.test(ch)) return DIGIT_TAIL[ch];
    return null;
  }
  /** josa("상품", "이", "가") → "이" */
  function josa(word, withB, without) {
    const t = tail(word);
    if (withB === "으로") {
      if (t === null) return "(으)로";
      return t === "x" ? "으로" : "로";
    }
    if (t === null) return withB === "이에요" ? "이에요" : `${withB}(${without})`;
    return t === "" ? without : withB;
  }

  // ── 문구 데이터 ─────────────────────────
  // 문장마다 f = 정중하게(~습니다), s = 부드럽게(~해요)
  // key: 여러 상황에 같은 안내가 있으면 한 번만 / more: '자세히'에서만 / unless: 그 상황을 함께 고르면 빼요
  const L = (f, s, o = {}) => ({ f, s, ...o });

  // 상품 이름이 있으면 "주문하신 '린넨 셔츠'가", 없으면 "주문하신 상품이"
  const P = (c, a, b) => (c.product ? `주문하신 '${c.product}'${josa(c.product, a, b)}` : `주문하신 상품${a}`);
  const by = (c) => (c.date ? `${c.date}까지 ` : "");

  const PHOTO = L(
    "확인을 위해 받으신 상품과 포장 상태가 보이는 사진을 보내 주시면 바로 살펴보겠습니다.",
    "확인을 위해 받으신 상품과 포장 상태가 보이는 사진을 보내 주시면 바로 살펴볼게요.",
    { key: "photo" },
  );
  const PICKUP = (stage) =>
    L(
      "회수는 저희가 접수해 드리며, 택배 기사님이 방문하시면 받으셨던 포장 상태 그대로 전달해 주시면 됩니다.",
      "회수는 저희가 접수해 드릴게요. 기사님이 오시면 받으신 포장 그대로 건네 주시면 돼요.",
      { key: "pickup", unless: stage },
    );
  const FEE = (c, what) =>
    c.fee > 0
      ? L(
          `${what}은 왕복 배송비 ${won(c.fee)}이 고객님 부담인 점 양해 부탁드립니다.`,
          `${what}은 왕복 배송비 ${won(c.fee)}이 들어요. 이 점 양해 부탁드려요.`,
          { key: "fee" },
        )
      : c.fee === 0
        ? L(`${what}이지만 이번에는 배송비 없이 도와드리겠습니다.`, `${what}이지만 이번에는 배송비 없이 도와드릴게요.`, { key: "fee" })
        : L(`${what}은 왕복 배송비가 고객님 부담인 점 양해 부탁드립니다.`, `${what}은 왕복 배송비가 고객님 부담인 점 양해 부탁드려요.`, { key: "fee", more: true });

  const TYPES = {
    ship: {
      label: "배송",
      sits: [
        {
          id: "delay",
          label: "배송 지연",
          neg: true,
          lines: (c) => [
            L(`확인해 보니 ${P(c, "이", "가")} 아직 출고 준비 중입니다.`, `확인해 보니 ${P(c, "이", "가")} 아직 출고 준비 중이에요.`),
            c.date
              ? L(`${c.date}까지 출고될 수 있도록 서두르겠습니다.`, `${c.date}까지 출고될 수 있게 서두를게요.`)
              : L("최대한 빠르게 출고될 수 있도록 서두르겠습니다.", "최대한 빨리 보내 드릴 수 있게 서두를게요."),
            L("출고되면 송장번호를 바로 안내해 드리겠습니다.", "출고되면 송장번호를 바로 알려 드릴게요.", { key: "notify" }),
            L("기다리시기 어려우시면 주문 취소도 도와드릴 수 있으니 편하게 말씀해 주세요.", "기다리기 어려우시면 주문 취소도 도와드릴 수 있으니 편하게 말씀해 주세요.", { more: true }),
          ],
        },
        {
          id: "wrong",
          label: "오배송",
          neg: true,
          lines: (c) => [
            c.product
              ? L(`'${c.product}' 대신 다른 상품이 배송된 점 확인했습니다.`, `'${c.product}' 대신 다른 상품이 간 점 확인했어요.`)
              : L("주문하신 것과 다른 상품이 배송된 점 확인했습니다.", "주문하신 것과 다른 상품이 간 점 확인했어요."),
            PHOTO,
            L(
              `잘못 보내 드린 상품은 저희가 회수하고, 주문하신 상품은 ${c.date ? `${c.date}까지` : "확인되는 대로 바로"} 다시 보내 드리겠습니다.`,
              `잘못 간 상품은 저희가 회수하고, 주문하신 상품은 ${c.date ? `${c.date}까지` : "확인되는 대로 바로"} 다시 보내 드릴게요.`,
              { key: "resend" },
            ),
            L("이 과정에서 드는 배송비는 저희가 부담합니다.", "이때 드는 배송비는 저희가 부담할게요.", { key: "ourfee" }),
          ],
        },
        {
          id: "damaged",
          label: "파손",
          neg: true,
          lines: (c) => [
            L(`${P(c, "이", "가")} 파손된 상태로 도착했다는 말씀 확인했습니다.`, `${P(c, "이", "가")} 파손된 채로 도착했다는 말씀 확인했어요.`),
            PHOTO,
            L(
              `사진을 확인한 뒤 ${by(c)}새 상품으로 다시 보내 드리거나, 원하시면 환불로 진행해 드리겠습니다.`,
              `사진을 확인한 뒤 ${by(c)}새 상품으로 다시 보내 드리거나, 원하시면 환불로 도와드릴게요.`,
              { key: "resend" },
            ),
            L("파손된 상품과 포장 상자는 회수 전까지 보관해 주시면 감사하겠습니다.", "파손된 상품과 상자는 회수 전까지 버리지 말고 보관해 주세요.", { more: true }),
          ],
        },
        {
          id: "lost",
          label: "배송 완료인데 못 받음",
          neg: true,
          lines: (c) => [
            L("배송 완료로 표시되었는데 상품을 받지 못하셨다는 말씀 확인했습니다.", "배송 완료로 나오는데 상품을 못 받으셨다는 말씀 확인했어요."),
            L(
              "번거로우시겠지만 경비실, 무인택배함, 문 앞을 한 번 더 확인해 주시겠어요?",
              "번거로우시겠지만 경비실, 무인택배함, 문 앞을 한 번 더 확인해 주시겠어요?",
            ),
            L(
              `저희도 ${c.courier ? `${c.courier}에` : "택배사에"} 배송 위치를 바로 확인 요청하고, ${by(c)}결과를 안내해 드리겠습니다.`,
              `저희도 ${c.courier ? `${c.courier}에` : "택배사에"} 배송 위치를 바로 확인해 보고, ${by(c)}결과를 알려 드릴게요.`,
            ),
            L("분실로 확인되면 다시 보내 드리거나 환불로 처리해 드리겠습니다.", "분실로 확인되면 다시 보내 드리거나 환불로 도와드릴게요.", { more: true }),
          ],
        },
        {
          id: "tracking",
          label: "송장 조회 문의",
          lines: (c) => {
            const via = c.courier ? `${c.courier}${josa(c.courier, "으로", "로")} ` : "";
            return [
              c.invoice
                ? L(`${P(c, "은", "는")} ${via}발송되었으며, 송장번호는 ${c.invoice}입니다.`, `${P(c, "은", "는")} ${via}발송됐고, 송장번호는 ${c.invoice}이에요.`)
                : L(
                    `${P(c, "은", "는")} ${via}발송되었으며, 송장번호는 주문 내역의 배송 조회에서 확인하실 수 있습니다.`,
                    `${P(c, "은", "는")} ${via}발송됐고, 송장번호는 주문 내역의 배송 조회에서 보실 수 있어요.`,
                  ),
              L(
                "택배사 사정에 따라 조회 정보가 반영되기까지 시간이 조금 걸릴 수 있는 점 양해 부탁드립니다.",
                "택배사에 따라 조회 정보가 뜨기까지 시간이 조금 걸릴 수 있어요.",
                { more: true },
              ),
              c.date ? L(`${c.date}쯤 받아 보실 수 있을 것으로 예상합니다.`, `${c.date}쯤 받아 보실 수 있을 것 같아요.`, { key: "eta" }) : null,
            ];
          },
        },
      ],
    },
    exch: {
      label: "교환",
      sits: [
        {
          id: "size",
          label: "사이즈·옵션 변경",
          excl: ["defect"],
          lines: (c) => [
            L(`${P(c, "을", "를")} 다른 사이즈·옵션으로 교환하고 싶으시다는 말씀 확인했습니다.`, `${P(c, "을", "를")} 다른 사이즈나 옵션으로 바꾸고 싶으시다는 말씀 확인했어요.`),
            L("원하시는 사이즈·색상을 답글로 알려 주시면 재고를 확인해 바로 안내해 드리겠습니다.", "원하시는 사이즈나 색상을 답글로 알려 주시면 재고를 확인해서 바로 알려 드릴게요."),
            FEE(c, "단순 변경에 따른 교환"),
            PICKUP("pickupdone"),
          ],
        },
        {
          id: "defect",
          label: "불량·하자",
          neg: true,
          excl: ["size"],
          lines: (c) => [
            L(`${P(c, "에", "에")} 불량·하자가 있다는 말씀 확인했습니다.`, `${P(c, "에", "에")} 불량이나 하자가 있다는 말씀 확인했어요.`),
            PHOTO,
            L("확인되는 대로 같은 상품의 새 제품으로 교환해 드리며, 왕복 배송비는 저희가 부담합니다.", "확인되면 새 제품으로 교환해 드리고, 왕복 배송비는 저희가 부담할게요.", { key: "ourfee" }),
            PICKUP("pickupdone"),
          ],
        },
        {
          id: "outofstock",
          label: "교환할 옵션 품절",
          neg: true,
          lines: (c) => [
            L("안타깝게도 원하시는 옵션이 현재 품절입니다.", "아쉽게도 원하시는 옵션이 지금 품절이에요."),
            c.date
              ? L(`${c.date}쯤 다시 들어올 예정이라, 기다려 주시면 입고되는 대로 바로 교환해 드리겠습니다.`, `${c.date}쯤 다시 들어올 예정이라, 기다려 주시면 들어오는 대로 바로 바꿔 드릴게요.`)
              : null,
            L("다른 옵션으로 교환하시거나 환불로 진행하실 수도 있으니 편하신 방법을 알려 주세요.", "다른 옵션으로 바꾸시거나 환불로 진행하실 수도 있으니 편하신 방법을 알려 주세요."),
          ],
        },
        {
          id: "pickupdone",
          label: "회수 접수 완료",
          excl: ["shipped"],
          lines: (c) => [
            L("교환 상품 회수 접수를 마쳤습니다.", "교환할 상품 회수 접수를 마쳤어요."),
            L(
              `${c.date ? `${c.date}까지` : "곧"} ${c.courier ? `${c.courier} ` : "택배 "}기사님이 방문하실 예정이니, 받으셨던 포장 상태로 준비해 주시면 감사하겠습니다.`,
              `${c.date ? `${c.date}까지` : "곧"} ${c.courier ? `${c.courier} ` : "택배 "}기사님이 방문하실 예정이니, 받으신 포장 그대로 준비해 주세요.`,
            ),
            L("회수된 상품이 도착해 확인되면 바로 교환 상품을 보내 드리겠습니다.", "회수된 상품이 도착해서 확인되면 바로 교환 상품을 보내 드릴게요."),
          ],
        },
        {
          id: "shipped",
          label: "교환품 발송 완료",
          excl: ["pickupdone"],
          lines: (c) => {
            const via = c.courier ? `${c.courier}${josa(c.courier, "으로", "로")} ` : "";
            const inv = c.invoice ? ` (송장번호 ${c.invoice})` : "";
            return [
              L(`교환 상품을 ${via}발송했습니다.${inv}`, `교환 상품을 ${via}보내 드렸어요.${inv}`),
              c.invoice ? null : L("송장번호는 주문 내역의 배송 조회에서 확인하실 수 있습니다.", "송장번호는 주문 내역의 배송 조회에서 보실 수 있어요.", { more: true }),
              c.date ? L(`${c.date}쯤 받아 보실 수 있을 것으로 예상합니다.`, `${c.date}쯤 받아 보실 수 있을 것 같아요.`, { key: "eta" }) : null,
            ];
          },
        },
      ],
    },
    refund: {
      label: "환불",
      sits: [
        {
          id: "change",
          label: "단순 변심",
          excl: ["defect"],
          lines: (c) => [
            L(`${P(c, "을", "를")} 반품하고 환불받고 싶으시다는 말씀 확인했습니다.`, `${P(c, "을", "를")} 반품하고 환불받고 싶으시다는 말씀 확인했어요.`),
            L(
              "상품을 사용하지 않은 상태로 받으셨던 구성품과 함께 보내 주시면, 확인 후 환불해 드리겠습니다.",
              "상품을 쓰지 않은 상태로 받으신 구성품과 함께 보내 주시면, 확인 후 환불해 드릴게요.",
            ),
            FEE(c, "단순 변심에 따른 반품"),
            PICKUP("returndone"),
          ],
        },
        {
          id: "defect",
          label: "불량·하자",
          neg: true,
          excl: ["change"],
          lines: (c) => [
            L(`${P(c, "에", "에")} 불량·하자가 있다는 말씀 확인했습니다.`, `${P(c, "에", "에")} 불량이나 하자가 있다는 말씀 확인했어요.`),
            PHOTO,
            L("확인되는 대로 배송비 부담 없이 환불해 드리겠습니다.", "확인되면 배송비 부담 없이 환불해 드릴게요.", { key: "ourfee" }),
            PICKUP("returndone"),
          ],
        },
        {
          id: "returndone",
          label: "반품 접수 완료",
          excl: ["received"],
          lines: (c) => [
            L("반품 접수를 마쳤습니다.", "반품 접수를 마쳤어요."),
            L(
              `${c.date ? `${c.date}까지` : "곧"} ${c.courier ? `${c.courier} ` : "택배 "}기사님이 회수하러 방문하실 예정입니다.`,
              `${c.date ? `${c.date}까지` : "곧"} ${c.courier ? `${c.courier} ` : "택배 "}기사님이 회수하러 가실 거예요.`,
            ),
            L("상품이 도착해 확인이 끝나면 바로 환불을 진행해 드리겠습니다.", "상품이 도착해서 확인이 끝나면 바로 환불해 드릴게요.", { key: "after" }),
          ],
        },
        {
          id: "received",
          label: "반품 도착·확인 중",
          excl: ["returndone"],
          lines: () => [
            L("보내 주신 반품 상품이 잘 도착해 지금 상태를 확인하고 있습니다.", "보내 주신 반품 상품이 잘 도착해서 지금 상태를 확인하고 있어요."),
            L("확인이 끝나는 대로 환불을 진행하고 다시 안내해 드리겠습니다.", "확인이 끝나는 대로 환불하고 다시 알려 드릴게요.", { key: "after" }),
          ],
        },
        {
          id: "schedule",
          label: "환불 처리 일정 안내",
          lines: (c) => [
            c.date
              ? L(`환불은 ${c.date}까지 진행될 예정입니다.`, `환불은 ${c.date}까지 진행될 예정이에요.`)
              : L("환불은 상품 확인이 끝나는 대로 진행됩니다.", "환불은 상품 확인이 끝나는 대로 진행돼요.", { key: "after" }),
            L(
              "결제 수단에 따라 실제 입금이나 카드 취소가 반영되기까지 며칠이 더 걸릴 수 있으며, 카드 결제는 카드사 사정에 따라 달라질 수 있습니다.",
              "결제 수단에 따라 실제 입금이나 카드 취소가 보이기까지 며칠 더 걸릴 수 있어요. 카드 결제는 카드사마다 조금씩 달라요.",
            ),
          ],
        },
      ],
    },
  };
  const TYPE_IDS = Object.keys(TYPES);
  const findSit = (type, id) => TYPES[type].sits.find((s) => s.id === id);

  // 지키기 어려운 약속으로 읽힐 수 있는 표현 (직접 고친 문구도 살펴요)
  const RISKY = ["무조건", "100%", "반드시", "절대", "보장", "전액 환불", "즉시 환불", "책임지고", "책임지겠"];

  // ── 화면 요소 ─────────────────────────
  const els = {
    sits: $("#sits"),
    name: $("#name"),
    product: $("#product"),
    date: $("#date"),
    shop: $("#shop"),
    courier: $("#courier"),
    invoice: $("#invoice"),
    fee: $("#fee"),
    more: $("#more"),
    unused: $("#unused"),
    err: $("#err"),
    out: $("#out"),
    outEmpty: $("#out-empty"),
    outSub: $("#out-sub"),
    outBadge: $("#out-badge"),
    stale: $("#stale"),
    risk: $("#risk"),
    sChars: $("#s-chars"),
    sSits: $("#s-sits"),
    copy: $("#copy"),
    copyFlat: $("#copy-flat"),
    share: $("#share"),
    save: $("#save"),
    history: $("#history"),
  };
  const textInputs = [els.name, els.product, els.date, els.shop, els.courier, els.invoice, els.fee];

  // 유형별로 고른 상황을 따로 기억해요 (유형을 바꿨다 돌아와도 그대로)
  let selected = { ship: [], exch: [], refund: [] };
  let edited = false; // 사용자가 문구를 직접 고쳤는지
  let lastGen = "";
  let current = null;

  const radio = (name) => ($(`input[name="${name}"]:checked`) || {}).value;
  const setRadio = (name, value, fallback) => {
    const el = $(`input[name="${name}"][value="${value}"]`) || $(`input[name="${name}"][value="${fallback}"]`);
    if (el) el.checked = true;
  };
  const clean = (s, max) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);
  const cleanName = (s) => clean(s, 20).replace(/\s*(고객님|고객|님)$/, "").trim();

  function cleanSits(type, list) {
    const ids = new Set(TYPES[type].sits.map((s) => s.id));
    const out = [];
    for (const id of Array.isArray(list) ? list : []) {
      if (!ids.has(id) || out.includes(id)) continue;
      const sit = findSit(type, id);
      if ((sit.excl || []).some((x) => out.includes(x))) continue;
      out.push(id);
    }
    return out;
  }

  // ── 입력 읽기·채우기 ─────────────────────────
  function readRaw() {
    return {
      type: radio("type") || "ship",
      sel: { ...selected },
      tone: radio("tone") || "formal",
      len: radio("len") || "long",
      name: els.name.value,
      product: els.product.value,
      date: els.date.value,
      shop: els.shop.value,
      courier: els.courier.value,
      invoice: els.invoice.value,
      fee: els.fee.value,
    };
  }

  /** 문구에 쓰는 깨끗한 값 + 잘못된 입력 안내 */
  function readClean() {
    const r = readRaw();
    const problems = [];
    const feeRaw = String(r.fee || "").trim();
    let fee = NaN;
    if (feeRaw) {
      const n = parseNum(feeRaw);
      if (!Number.isFinite(n)) problems.push([els.fee, "배송비는 숫자로만 넣어 주세요. (예: 6,000)"]);
      else if (n < 0) problems.push([els.fee, "배송비는 0원 이상으로 넣어 주세요."]);
      else if (n > 1000000) problems.push([els.fee, "배송비가 너무 커요. 100만 원 아래로 넣어 주세요."]);
      else if (!Number.isInteger(n)) problems.push([els.fee, "배송비는 원 단위 정수로 넣어 주세요."]);
      else fee = n;
    }
    let invoice = String(r.invoice || "").replace(/\s+/g, "");
    if (invoice && !/^[0-9-]+$/.test(invoice)) {
      problems.push([els.invoice, "송장번호는 숫자와 하이픈(-)만 넣어 주세요."]);
      invoice = "";
    } else if (invoice && invoice.replace(/-/g, "").length < 6) {
      problems.push([els.invoice, "송장번호가 너무 짧아요. 택배사에서 받은 번호를 그대로 넣어 주세요."]);
      invoice = "";
    }
    const name = cleanName(r.name);
    if (r.name.trim() && !name) problems.push([els.name, "고객명에 이름을 넣어 주세요. ('고객님'은 자동으로 붙어요)"]);
    return {
      type: TYPES[r.type] ? r.type : "ship",
      sits: cleanSits(r.type, r.sel[r.type]),
      tone: r.tone === "soft" ? "soft" : "formal",
      len: r.len === "short" ? "short" : "long",
      name,
      product: clean(r.product, 40).replace(/^'+|'+$/g, ""),
      date: clean(r.date, 20),
      shop: clean(r.shop, 20),
      courier: clean(r.courier, 15),
      invoice,
      fee,
      problems,
    };
  }

  function fill(v) {
    const type = TYPES[v.type] ? v.type : "ship";
    setRadio("type", type, "ship");
    const sel = v.sel || {};
    selected = {
      ship: cleanSits("ship", sel.ship),
      exch: cleanSits("exch", sel.exch),
      refund: cleanSits("refund", sel.refund),
    };
    setRadio("tone", v.tone, "formal");
    setRadio("len", v.len, "long");
    if ("name" in v) els.name.value = v.name || "";
    els.product.value = v.product || "";
    els.date.value = v.date || "";
    els.shop.value = v.shop || "";
    els.courier.value = v.courier || "";
    if ("invoice" in v) els.invoice.value = v.invoice || "";
    const fee = typeof v.fee === "number" ? v.fee : parseNum(v.fee);
    els.fee.value = Number.isFinite(fee) ? num(fee) : "";
    if (els.shop.value || els.courier.value || els.invoice.value || els.fee.value) els.more.open = true;
    renderChips();
  }

  // ── 문구 만들기 ─────────────────────────
  function build(v) {
    const type = TYPES[v.type];
    const picked = type.sits.filter((s) => v.sits.includes(s.id));
    if (!picked.length) return "";
    const soft = v.tone === "soft";
    const short = v.len === "short";
    const seen = new Set();
    const paras = [];

    const who = v.name ? `${v.name} 고객님` : "고객님";
    const hello = [soft ? `안녕하세요, ${who}!` : `안녕하세요, ${who}.`];
    if (v.shop) hello.push(soft ? `${v.shop}${josa(v.shop, "이에요", "예요")}.` : `${v.shop}입니다.`);
    if (!short) hello.push(soft ? "문의 남겨 주셔서 감사해요." : "문의 남겨 주셔서 감사합니다.");
    paras.push(hello.join(" "));

    const blocks = [];
    for (const sit of picked) {
      const lines = sit
        .lines(v)
        .filter(Boolean)
        .filter((l) => !(short && l.more))
        .filter((l) => !(l.unless && v.sits.includes(l.unless)))
        .filter((l) => {
          if (!l.key) return true;
          if (seen.has(l.key)) return false;
          seen.add(l.key);
          return true;
        })
        .map((l) => (soft ? l.s : l.f));
      if (!lines.length) continue;
      // 상황이 여러 개면 이음말을 바꿔 가며 붙여서 같은 말이 겹치지 않게 해요
      const joins = soft ? ["그리고 ", "또 ", "덧붙여 "] : ["또한 ", "아울러 ", "그리고 "];
      if (blocks.length) lines[0] = joins[(blocks.length - 1) % joins.length] + lines[0];
      blocks.push(lines.join(" "));
    }
    const neg = picked.some((s) => s.neg);
    if (neg && blocks.length) blocks[0] = (soft ? "불편을 드려 정말 죄송해요. " : "이용에 불편을 드려 진심으로 죄송합니다. ") + blocks[0];
    paras.push(...blocks);

    const bye = [];
    if (!short && neg) bye.push(soft ? "다시 한번 불편을 드려 죄송해요." : "다시 한번 불편을 드려 죄송합니다.");
    if (short) bye.push(soft ? "감사합니다!" : "감사합니다.");
    else bye.push(soft ? "더 궁금한 점이 있으시면 언제든 편하게 문의 주세요. 감사합니다!" : "더 궁금하신 점이 있으시면 언제든 편하게 문의해 주세요. 감사합니다.");
    paras.push(bye.join(" "));
    if (v.shop) paras.push(`${v.shop} 드림`);
    return paras.join("\n\n");
  }

  // ── 화면 그리기 ─────────────────────────
  function renderChips() {
    const type = radio("type") || "ship";
    els.sits.innerHTML = "";
    for (const sit of TYPES[type].sits) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.textContent = sit.label;
      b.setAttribute("aria-pressed", String(selected[type].includes(sit.id)));
      b.addEventListener("click", () => toggleSit(type, sit));
      els.sits.append(b);
    }
  }

  function toggleSit(type, sit) {
    const list = selected[type];
    if (list.includes(sit.id)) {
      selected[type] = list.filter((x) => x !== sit.id);
    } else {
      const dropped = list.filter((x) => (sit.excl || []).includes(x));
      selected[type] = [...list.filter((x) => !dropped.includes(x)), sit.id];
      if (dropped.length) toast(`'${findSit(type, dropped[0]).label}'과 함께 고를 수 없어서 바꿨어요`);
    }
    renderChips();
    render();
  }

  function linkData(v) {
    return {
      type: v.type,
      s: v.sits.join(","),
      tone: v.tone,
      len: v.len,
      product: v.product,
      date: v.date,
      shop: v.shop,
      courier: v.courier,
      fee: v.fee,
    };
  }

  function updateMeta() {
    const value = els.out.value;
    const has = value.trim().length > 0;
    text(els.sChars, has ? `${num([...value].length)}자` : "–");
    [els.copy, els.copyFlat].forEach((b) => (b.disabled = !has));
    const found = RISKY.filter((w) => value.includes(w));
    els.risk.hidden = !found.length;
    text(
      els.risk,
      found.length
        ? `'${found.join("', '")}' 같은 표현은 지키기 어려운 약속으로 읽힐 수 있어요. 판매처 정책과 맞는지 한 번 더 확인해 보세요.`
        : "",
    );
  }

  function render() {
    const v = readClean();
    current = v;

    // 입력 검사
    textInputs.forEach((el) => el.removeAttribute("aria-invalid"));
    v.problems.forEach(([el]) => el.setAttribute("aria-invalid", "true"));
    els.err.hidden = !v.problems.length;
    text(els.err, v.problems.map((p) => p[1]).join(" "));

    const gen = build(v);
    const picked = v.sits.length;
    text(els.sSits, picked ? `${num(picked)}개` : "–");
    els.outBadge.hidden = !picked;
    text(els.outBadge, `${TYPES[v.type].label} · ${v.tone === "soft" ? "부드럽게" : "정중하게"}`);
    text(
      els.outSub,
      picked ? TYPES[v.type].sits.filter((s) => v.sits.includes(s.id)).map((s) => s.label).join(" + ") : "상황을 고르면 여기에 문구가 나와요. 직접 고쳐 써도 돼요.",
    );

    if (edited) {
      els.stale.hidden = gen === els.out.value;
    } else {
      els.stale.hidden = true;
      if (els.out.value !== gen) {
        els.out.value = gen;
        if (gen) pop(els.out);
      }
    }
    lastGen = gen;
    const showText = Boolean(gen) || edited;
    els.out.hidden = !showText;
    els.outEmpty.hidden = showText;
    els.share.disabled = !picked;
    els.save.disabled = !picked;

    // 넣었지만 지금 문구에 쓰이지 않는 정보 알려 주기
    const notUsed = [];
    const body = gen;
    if (gen) {
      if (v.product && !body.includes(v.product)) notUsed.push("상품명");
      if (v.date && !body.includes(v.date)) notUsed.push("처리 예정일");
      if (v.courier && !body.includes(v.courier)) notUsed.push("택배사");
      if (v.invoice && !body.includes(v.invoice)) notUsed.push("송장번호");
      if (Number.isFinite(v.fee) && !body.includes(won(v.fee)) && !body.includes("배송비 없이")) notUsed.push("배송비");
    }
    els.unused.hidden = !notUsed.length;
    text(els.unused, notUsed.length ? `지금 고른 상황에는 ${notUsed.join("·")} 정보가 들어가지 않아요.` : "");

    updateMeta();
    autosave.save();
    if (picked) state.write(linkData(v));
    else clearLink();
  }

  function clearLink() {
    try {
      history.replaceState(null, "", location.pathname);
    } catch {
      /* 무시 */
    }
  }

  function regenerate() {
    edited = false;
    els.out.value = lastGen;
    render();
  }

  function reset() {
    edited = false;
    fill({ type: "ship", sel: {}, tone: "formal", len: "long", name: "", product: "", date: "", shop: "", courier: "", invoice: "", fee: "" });
    els.more.open = false;
    els.out.value = "";
    autosave.clear();
    clearLink();
    render();
    toast("처음 상태로 돌렸어요");
  }

  function dateAfter(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    const w = "일월화수목금토"[d.getDay()];
    return `${d.getMonth() + 1}월 ${d.getDate()}일(${w})`;
  }

  // ── 기록 (자주 쓰는 설정) ─────────────────────────
  const box = store(TOOL, { max: 30 });

  function renderHistory(items) {
    els.history.innerHTML = "";
    const valid = items.filter((it) => it && it.data && TYPES[it.data.type]);
    if (!valid.length) {
      const li = document.createElement("li");
      li.className = "empty";
      const b = document.createElement("b");
      b.textContent = "🗂️";
      li.append(b, "자주 받는 문의 조합을 저장해 두면 다음엔 한 번에 불러와요");
      els.history.append(li);
      return;
    }
    for (const it of valid) {
      const d = it.data;
      const sits = cleanSits(d.type, d.sits);
      const li = document.createElement("li");
      li.className = "list-item";
      const grow = document.createElement("div");
      grow.className = "grow";
      const t = document.createElement("div");
      t.className = "title";
      t.textContent = `${TYPES[d.type].label} · ${sits.map((id) => findSit(d.type, id).label).join(" + ") || "상황 없음"}`;
      const m = document.createElement("div");
      m.className = "meta";
      m.textContent = [d.tone === "soft" ? "부드럽게" : "정중하게", d.len === "short" ? "짧게" : "자세히", d.product ? `'${d.product}'` : "", timeAgo(it.createdAt)]
        .filter(Boolean)
        .join(" · ");
      grow.append(t, m);
      const load = document.createElement("button");
      load.className = "btn btn-sm";
      load.type = "button";
      load.textContent = "불러오기";
      load.addEventListener("click", () => {
        edited = false;
        fill({
          type: d.type,
          sel: { ...selected, [d.type]: sits },
          tone: d.tone,
          len: d.len,
          product: d.product,
          date: els.date.value,
          shop: d.shop,
          courier: d.courier,
          fee: d.fee,
        });
        render();
        toast("설정을 불러왔어요. 고객명만 넣으면 돼요");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      const del = document.createElement("button");
      del.className = "btn btn-sm btn-ghost";
      del.type = "button";
      del.textContent = "삭제";
      del.setAttribute("aria-label", "이 설정 삭제");
      del.addEventListener("click", () => {
        box.remove(it.id);
        toast("삭제했어요");
      });
      li.append(grow, load, del);
      els.history.append(li);
    }
  }

  // ── 시작: 링크 값 → 없으면 쓰다 만 입력 복원 ─────────────────────────
  const fromLink = state.read({ type: "", s: "", tone: "", len: "", product: "", date: "", shop: "", courier: "", fee: NaN });
  const hasLink = Boolean(TYPES[fromLink.type]);
  if (hasLink) {
    fill({
      type: fromLink.type,
      sel: { [fromLink.type]: fromLink.s.split(",") },
      tone: fromLink.tone,
      len: fromLink.len,
      product: fromLink.product,
      date: fromLink.date,
      shop: fromLink.shop,
      courier: fromLink.courier,
      fee: fromLink.fee,
    });
  } else {
    renderChips();
  }
  // 고객명·송장번호는 쓰다 만 입력에도 저장하지 않아요
  const autosave = draft(TOOL, {
    read: () => {
      const r = readRaw();
      return { type: r.type, sel: r.sel, tone: r.tone, len: r.len, product: r.product, date: r.date, shop: r.shop, courier: r.courier, fee: r.fee };
    },
    apply: (v) => fill(v),
    restore: !hasLink,
  });

  // ── 이벤트 ─────────────────────────
  $$('input[name="type"]').forEach((el) =>
    el.addEventListener("change", () => {
      renderChips();
      render();
    }),
  );
  $$('input[name="tone"], input[name="len"]').forEach((el) => el.addEventListener("change", render));
  textInputs.forEach((el) => el.addEventListener("input", render));
  $$("[data-days]").forEach((b) =>
    b.addEventListener("click", () => {
      els.date.value = dateAfter(Number(b.dataset.days));
      render();
    }),
  );
  $$("[data-courier]").forEach((b) =>
    b.addEventListener("click", () => {
      els.courier.value = b.dataset.courier;
      render();
    }),
  );
  els.out.addEventListener("input", () => {
    edited = els.out.value !== lastGen;
    els.stale.hidden = true;
    updateMeta();
  });
  $("#regen").addEventListener("click", regenerate);
  $("#reset").addEventListener("click", reset);
  $("#example").addEventListener("click", () => {
    edited = false;
    fill({
      type: "ship",
      sel: { ship: ["delay", "damaged"] },
      tone: "formal",
      len: "long",
      name: "김하늘",
      product: "린넨 셔츠",
      date: dateAfter(2),
      shop: "하루상점",
      courier: "CJ대한통운",
      invoice: "",
      fee: "",
    });
    render();
    toast("예시를 넣었어요. 상황을 바꿔 보세요");
  });

  els.copy.addEventListener("click", () => {
    const value = els.out.value.trim();
    if (!value) return toast("복사할 문구가 없어요");
    copy(value, "답변 문구를 복사했어요");
  });
  els.copyFlat.addEventListener("click", () => {
    const value = els.out.value.replace(/\s*\n+\s*/g, " ").trim();
    if (!value) return toast("복사할 문구가 없어요");
    copy(value, "한 줄로 복사했어요");
  });
  els.share.addEventListener("click", () => {
    if (!current || !current.sits.length) return;
    share({
      title: "CS 답변 문구 생성기",
      text: "이 설정으로 답변 문구를 만들어 보세요 (고객명은 담기지 않아요)",
      url: state.link(linkData(current)),
    });
  });
  els.save.addEventListener("click", () => {
    if (!current || !current.sits.length) return;
    const v = current;
    box.add({
      title: `${TYPES[v.type].label} · ${v.sits.map((id) => findSit(v.type, id).label).join(" + ")}`,
      data: { type: v.type, sits: v.sits, tone: v.tone, len: v.len, product: v.product, shop: v.shop, courier: v.courier, fee: Number.isFinite(v.fee) ? v.fee : null },
    });
    toast("자주 쓰는 설정에 저장했어요");
  });
  $("#export").addEventListener("click", () => box.exportFile());
  $("#import").addEventListener("click", () => box.importFile());
  $("#clear").addEventListener("click", () => {
    if (!box.list().length) return toast("지울 기록이 없어요");
    if (window.confirm("저장한 설정을 모두 지울까요?")) {
      box.clear();
      toast("모두 지웠어요");
    }
  });

  box.subscribe(renderHistory);
  renderHistory(box.list());
  render();
})();
