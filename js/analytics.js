/* 멍다방 7단계: 방문 통계(GA4) — 이용자가 "허용"을 누르기 전에는 구글 스크립트를 불러오지도, 아무것도 보내지도 않음.
   보내는 것: 화면 이름, 메뉴 카테고리, 콘텐츠 번호, 다시 추천 횟수.
   보내지 않는 것: 고른 마음, 시간, 기록 내용, 기록 번호, 음악 장르, 배움 언어, 주소의 # 뒤 내용. */
(function () {
  "use strict";
  var GA_ID = "G-P8QMXEWFTG";
  // 방문 통계 사용 여부. GA4 개인정보 보호 설정과 실제 수신 검증을 마치기 전까지 false (PO 결정 2026-12-11).
  // false이면 동의 안내·환경 설정 항목이 나타나지 않고, Google 스크립트를 절대 불러오지 않음.
  var ENABLED = false;
  var LIVE_HOST = "dabangmeong.github.io"; // 정식 주소. 이 밖의 주소(시험 주소 등)에서 온 통계는 시험 데이터로 표시
  var KEY = "meongdabang.consent.v1"; // 기록(meongdabang.notes.v1)과 따로 저장 → 전체 기록 삭제와 무관
  // 보낼 수 있는 이벤트와 항목(허용 목록). 목록에 없는 이벤트·항목은 버림
  var ALLOW = {
    page_view: ["screen"],
    category_select: ["category"],
    activity_start: ["category", "content_id"],
    activity_end: ["category", "content_id"],
    recommendation_refresh: []
  };
  var loaded = false;
  var screen = "home"; // 마지막으로 보낸 화면 이름 (모든 이벤트의 제목으로 사용, 문서 제목은 보내지 않음)

  function storage() { try { return window.localStorage; } catch (e) { return null; } }
  function read() {
    var s = storage(); if (!s) return null;
    try { var v = JSON.parse(s.getItem(KEY)); return v && (v.choice === "granted" || v.choice === "denied") ? v : null; }
    catch (e) { return null; }
  }
  function write(choice) {
    var s = storage(); if (!s) return;
    var d = new Date();
    try { s.setItem(KEY, JSON.stringify({ v: 1, choice: choice, at: d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") })); } catch (e) {}
  }
  function choice() { var v = read(); return v ? v.choice : null; }
  // 주소에서 # 뒤(화면·콘텐츠 경로)와 ? 뒤를 뺀 기본 주소
  function baseUrl() { return location.origin + location.pathname; }
  function webOk() { return location.protocol === "https:" || location.protocol === "http:"; }

  function gtag() { window.dataLayer.push(arguments); }

  function load() {
    if (!ENABLED || loaded || !webOk()) return;
    loaded = true;
    window["ga-disable-" + GA_ID] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = gtag;
    gtag("js", new Date());
    var cfg = {
      send_page_view: false,              // 화면 이동은 아래 page_view로 직접, 화면 이름만
      allow_google_signals: false,        // 구글 신호(광고·교차기기) 끔
      allow_ad_personalization_signals: false, // 광고 맞춤 끔
      cookie_expires: 60 * 60 * 24 * 60,  // 쿠키 최대 약 2개월(보관 기간과 맞춤)
      page_location: baseUrl(),
      page_referrer: ""
    };
    // 시험 데이터 구분: 정식 주소가 아니면 traffic_type=internal 표시 → GA4 "내부 트래픽" 필터로 운영 데이터와 분리
    if (location.hostname !== LIVE_HOST) cfg.traffic_type = "internal";
    gtag("config", GA_ID, cfg);
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.appendChild(s);
  }

  function clearCookies() {
    var names = document.cookie.split(";").map(function (c) { return c.split("=")[0].trim(); })
      .filter(function (n) { return n === "_ga" || n.indexOf("_ga_") === 0; });
    var host = location.hostname, parts = host.split("."), domains = ["", host, "." + host];
    for (var i = 1; i < parts.length - 1; i++) domains.push("." + parts.slice(i).join("."));
    names.forEach(function (n) {
      domains.forEach(function (d) {
        document.cookie = n + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/" + (d ? "; domain=" + d : "");
      });
    });
  }

  function grant() { if (!ENABLED) return; write("granted"); load(); }
  function deny() {
    write("denied");
    window["ga-disable-" + GA_ID] = true; // 이미 불러온 경우에도 즉시 전송 중단
    clearCookies();
  }

  function track(name, params) {
    if (!ENABLED || choice() !== "granted" || !loaded || window["ga-disable-" + GA_ID]) return false;
    var keys = ALLOW[name]; if (!keys) return false;
    var out = {};
    keys.forEach(function (k) {
      if (params && params[k] != null) out[k] = String(params[k]).slice(0, 40);
    });
    if (name === "page_view") {
      // 화면 이름만. 실제 주소의 # 뒤, 화면 제목(h1)은 보내지 않음
      screen = out.screen || "home";
      var pv = { page_title: screen, page_location: baseUrl(), page_referrer: "" };
      if (location.hostname !== LIVE_HOST) pv.traffic_type = "internal";
      gtag("event", "page_view", pv);
      return true;
    }
    out.page_title = screen;
    out.page_location = baseUrl();
    if (location.hostname !== LIVE_HOST) out.traffic_type = "internal";
    gtag("event", name, out);
    return true;
  }

  // 이전에 허용한 이용자는 다음 방문 때 바로 불러옴
  if (choice() === "granted") load();

  window.MDB_ANALYTICS = { enabled: function () { return ENABLED; }, choice: choice, grant: grant, deny: deny, track: track, GA_ID: GA_ID, KEY: KEY, isTest: function () { return location.hostname !== LIVE_HOST; }, ALLOW: ALLOW };
})();
