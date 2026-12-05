/* 영동에덴원 v2 — AI 상담 글자 칸(대표 11-30 안 (나): voice.js 에서 떼어 음성 없이도 보임)
   켜짐 조건: <html data-assist>(ASSIST=1 빌드 — 12-01 국외 이전 시행일부터만) · 한국어 쪽만(data-aroot 있으면 끔) · 상품을 보는 쪽만(결제·계정·법정 쪽은 단추 없음).
   단추·칸은 화면 아래 고정(position:fixed) — 문서 흐름에 끼지 않아 화면 밀림(CLS) 0.
   보내는 것: 질문 글(300자) + 장바구니 줄(상품 키·옵션·수량 — 우리 서버까지만. Anthropic 에는 서버가 상품명·수량만 넘김).
   저장: 첫 사용 안내를 봤는지(edenwon_assist_seen = "1")만. 질문·답은 어디에도 남기지 않음(화면에서 닫으면 사라짐).
   미리보기(data-api 없음)는 모의 응답 — 아무것도 보내지 않음. */
(function () {
  "use strict";
  var doc = document, H = doc.documentElement;
  if (!H.hasAttribute("data-assist") || H.hasAttribute("data-aroot") || !/^ko/i.test(H.getAttribute("lang") || "")) return;
  var PAGES = /\b(page-home|page-products|page-detail|page-gift|page-cart|page-story|page-gallery|page-magazine)\b/;
  var SEEN = "edenwon_assist_seen", MAXQ = 300, PHONE = "010-5126-7578";
  var API = H.getAttribute("data-api") || "";
  function E() { return window.Eden || {}; }
  function T(s) { return E().T ? E().T(s) : s; }
  function Tf(s) { var a = arguments, t = T(s); return t.replace(/\{(\d)\}/g, function (m, k) { return a[+k + 1]; }); }
  function root() { return H.getAttribute("data-root") || ""; }
  function el(tag, cls, text) { var e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function won(n) { return Math.round(n).toLocaleString("ko-KR") + "원"; }
  function seen() { try { return localStorage.getItem(SEEN) === "1"; } catch (e) { return false; } }
  function mark() { try { localStorage.setItem(SEEN, "1"); } catch (e) {} }

  var fab, panel, body, form, input, sendBtn, busy = false;

  function header() {
    var h = el("div", "as__hd");
    h.appendChild(el("span", "as__tag", T("AI 상담")));
    h.appendChild(el("span", "as__sub", T("AI가 상품 정보를 바탕으로 답해요")));
    return h;
  }
  function build() {
    panel = el("div", "as"); panel.id = "assist-panel"; panel.hidden = true;
    panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", T("AI 상담"));
    var x = el("button", "as__close", "×"); x.type = "button"; x.setAttribute("aria-label", T("닫기"));
    x.addEventListener("click", close);
    panel.appendChild(x); panel.appendChild(header());
    body = el("div", "as__body"); body.setAttribute("aria-live", "polite");
    panel.appendChild(body);
    form = el("form", "as__form"); form.setAttribute("novalidate", "");
    var lab = el("label", "as__sr", T("상담 질문")); lab.setAttribute("for", "as-q");
    input = el("input"); input.id = "as-q"; input.type = "text"; input.maxLength = MAXQ; input.autocomplete = "off";
    input.setAttribute("enterkeyhint", "send"); input.placeholder = T("예: 3만 원 안쪽 선물 추천");
    sendBtn = el("button", "btn btn--dark as__send", T("묻기")); sendBtn.type = "submit";
    form.appendChild(lab); form.appendChild(input); form.appendChild(sendBtn);
    form.addEventListener("submit", function (e) { e.preventDefault(); ask(input.value); });
    panel.appendChild(form);
    panel.appendChild(el("p", "as__pii", T("이름·연락처·주소는 적지 마세요.")));
    doc.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel && !panel.hidden) close(); });
    doc.body.appendChild(panel);
  }
  function notice() {   // 첫 사용 안내 1회(체크박스 없음 — 처리방침 제5조의2 와 같은 항목)
    body.textContent = "";
    body.appendChild(el("p", "as__note", T("질문 내용과 장바구니의 상품명·수량은 답변을 만들기 위해 Anthropic(미국)으로 전송돼요.")));
    var p = el("p", "as__note"), a = el("a", "", T("개인정보처리방침"));
    a.href = root() + "privacy.html"; p.appendChild(a); p.appendChild(doc.createTextNode(T("에서 자세히 볼 수 있어요.")));
    body.appendChild(p);
    var b = el("button", "btn btn--dark as__start", T("시작하기")); b.type = "button";
    b.addEventListener("click", function () { mark(); form.hidden = false; intro(); input.focus(); });
    body.appendChild(b);
    form.hidden = true;
    b.focus();
  }
  function intro() {
    body.textContent = "";
    body.appendChild(el("p", "as__say", T("된장·고추장·식초 같은 상품의 원재료·보관·가격을 물어보세요.")));
  }
  function open() {
    if (!panel) build();
    panel.hidden = false; fab.setAttribute("aria-expanded", "true"); fab.hidden = true;
    if (!seen()) notice(); else { form.hidden = false; if (!body.firstChild) intro(); input.focus(); }
  }
  function close() {
    if (!panel) return;
    panel.hidden = true; body.textContent = ""; input.value = "";   // 질문·답은 닫으면 사라짐(저장 0)
    fab.hidden = false; fab.setAttribute("aria-expanded", "false"); fab.focus();
  }
  function cartLines() {   // 우리 서버로만: 낱개 상품 줄(키·옵션·수량). 선물세트 묶음 줄은 보내지 않음
    var c = (window.EdenCart && window.EdenCart.read) ? window.EdenCart.read() : [], out = [];
    for (var i = 0; i < c.length && out.length < 20; i++) {
      var it = c[i];
      if (it && it.key && it.option && !it.gift && it.checked !== false) out.push({ key: String(it.key), option: String(it.option), qty: +it.qty || 1 });
    }
    return out;
  }
  function ask(q) {
    q = String(q || "").trim().slice(0, MAXQ);
    if (!q || busy) return;
    busy = true; sendBtn.disabled = true;
    body.textContent = "";
    body.appendChild(el("p", "as__q", q));
    body.appendChild(el("p", "as__wait", T("상담 중이에요…")));
    input.value = "";
    var done = function (res) { busy = false; sendBtn.disabled = false; render(q, res || {}); if (!panel.hidden) input.focus(); };   // 단추가 잠긴 동안 빠진 초점을 칸으로(ESC 닫기 유지)
    var fail = function () { done({ say: Tf("지금은 상담을 도와드리기 어려워요. {0}로 문의해 주세요.", PHONE), cards: [] }); };
    if (API && E().acall) E().acall("POST", "/api/v2/assist", { q: q, cart: cartLines() }).then(done, fail);
    else setTimeout(function () { done(mock(q)); }, 200);   // 미리보기: 모의(전송 0)
  }
  function render(q, res) {
    body.textContent = "";
    body.appendChild(el("p", "as__q", q));
    if (!API) body.appendChild(el("p", "as__note", T("(미리보기 모의 응답)")));
    body.appendChild(el("p", "as__say", res.say || ""));
    var qt = res.quote;
    if (qt && typeof qt.amount === "number") {
      body.appendChild(el("p", "as__quote", Tf("장바구니 합계(서버 계산): 상품 {0} · 배송비 {1} · 모두 {2}", won(qt.goods), qt.shipping ? won(qt.shipping) : T("무료"), won(qt.amount))));
    }
    (res.cards || []).slice(0, 4).forEach(function (c) {
      if (!c || !c.key || !/^[a-z0-9-]{1,60}$/.test(c.key)) return;
      var card = el("div", "as__card");
      card.appendChild(el("span", "as__name", c.name || c.key));
      if (typeof c.price === "number") card.appendChild(el("span", "as__price", won(c.price)));
      var a = el("a", "as__more", T("자세히 보기")); a.href = root() + "products/" + c.key + ".html";
      card.appendChild(a);
      body.appendChild(card);
    });
  }
  function mock(q) {   // 미리보기 전용 결정적 모의(저장·전송 0)
    if (/혈압|면역|다이어트|당뇨|암|효능|장\s?건강|몸에\s?좋/.test(q))
      return { say: T("식품이라 효능·효과는 안내해 드릴 수 없어요. 원재료와 만드는 과정은 상품 화면에서 보실 수 있어요."), cards: [] };
    if (/날씨|비트코인|기차|누구|농담|대통령|번역/.test(q))
      return { say: Tf("영동에덴원 상품에 대해서만 도와드릴 수 있어요. 다른 문의는 {0}로 해 주세요.", PHONE), cards: [] };
    if (/장바구니|합계/.test(q))
      return { say: T("장바구니에 담긴 상품 합계는 아래에 서버 계산 값으로 보여 드려요."), cards: [], quote: { goods: 40000, shipping: 0, amount: 40000 } };
    return { say: T("된장, 고추장, 식초 같은 발효식품을 안내해 드려요. 상품 화면에서 담기 단추를 눌러 담으시면 돼요."),
             cards: [{ key: "doenjang", name: T("옹기숙성 된장"), price: 20000 }] };
  }
  function init() {
    if (!PAGES.test(doc.body.className)) return;
    fab = el("button", "as-fab"); fab.type = "button";
    fab.setAttribute("aria-controls", "assist-panel"); fab.setAttribute("aria-expanded", "false");
    fab.appendChild(el("span", "as-fab__dot")); fab.appendChild(doc.createTextNode(T("AI 상담")));
    fab.addEventListener("click", open);
    doc.body.appendChild(fab);
  }
  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", init); else init();
})();
