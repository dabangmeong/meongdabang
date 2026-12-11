/*
 * 멍다방 — 1단계: 화면 뼈대·디자인·화면 이동 / 2단계: 추천·재추천·오늘의 메뉴·타이머·자유 종료
 * 기록 저장(3단계), 활동별 실제 콘텐츠(4단계)는 이후 단계에서 연결한다.
 */
(function () {
  "use strict";

  var R = window.MDB_RESOURCES;
  var ICONS = window.MDB_ICONS;
  var RECO = window.MDB_RECOMMEND;
  var Timer = window.MDB_Timer;
  var ALL = window.MDB_CONTENT || [];
  var CONTENT = RECO.eligible(ALL);

  // 1단계 승인: 캐릭터 크롭 적용. 브랜드 원본은 assets/brand/brand-original.png 에 그대로 보존
  var CHARACTER_MODE = "crop";

  var MOOD_ICONS = ["battery-low", "cloud", "sun", "leaf"];

  // ---------- 도우미 ----------
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function icon(name, cls) {
    return '<svg class="icon ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      (ICONS[name] || "") + "</svg>";
  }
  function category(name) {
    for (var i = 0; i < R.categories.length; i++) if (R.categories[i].name === name) return R.categories[i];
    return null;
  }
  function contentById(id) {
    for (var i = 0; i < CONTENT.length; i++) if (CONTENT[i].id === id) return CONTENT[i];
    return null;
  }
  function say(msg) { var l = document.getElementById("live"); l.textContent = ""; setTimeout(function () { l.textContent = msg; }, 30); }
  function toast(msg) {
    var old = document.querySelector(".toast"); if (old) old.remove();
    var t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2400);
  }

  function heroHTML(opts) {
    opts = opts || {};
    var crop = CHARACTER_MODE === "crop";
    var cls = "hero" + (opts.compact ? " compact" : "") + (crop ? " is-crop" : "");
    var img = crop
      ? '<img class="hero-img" src="assets/img/character.webp" alt="김이 나는 노란 커피잔 캐릭터 멍다방" width="528" height="456">'
      : '<img class="hero-img" src="assets/img/brand-original-web.webp" alt="김이 나는 노란 커피잔 캐릭터와 멍다방, 잠시, 나를 위한 시간." width="960" height="640">';
    // 원본 이미지에는 슬로건이 포함되어 있으므로 크롭 시안일 때만 슬로건을 글자로 표시
    var slogan = crop && opts.slogan ? '<p class="hero-slogan">' + esc(R.slogan) + "</p>" : "";
    return '<div class="' + cls + '">' + img + slogan + "</div>";
  }

  // ---------- 화면 ----------
  var screens = {};

  // S01 홈
  screens.home = function () {
    var moods = R.moods.map(function (m, i) {
      return '<li><button class="mood-btn" type="button" data-action="mood" data-mood="' + i + '" style="background:' + R.moodColors[i] + '">' +
        '<span class="bubble">' + icon(MOOD_ICONS[i]) + '</span><span class="label">' + esc(m) + "</span>" +
        icon("chevron-right", "icon-sm chev") + "</button></li>";
    }).join("");
    var t = RECO.todaysMenu(ALL);
    var today = t
      ? '<button class="today" type="button" data-go="/activity/' + esc(t.id) + '">' +
        '<span class="cat-icon" style="background:' + category(t.category).color + '">' + icon(category(t.category).icon) + "</span>" +
        '<span class="txt"><span class="k">오늘의 메뉴 둘러보기</span><span class="v">' + esc(t.title) + "</span></span>" +
        icon("chevron-right", "icon-sm") + "</button>"
      : "";
    return {
      tab: "home",
      html:
        '<div class="stack">' +
          heroHTML({ slogan: true }) +
          '<div><h1 class="title" tabindex="-1">' + esc(R.greeting) + '</h1><p class="sub">지금 당신의 마음은 어떤가요?</p></div>' +
          '<ul class="mood-list" aria-label="지금의 마음">' + moods + "</ul>" +
          today +
        "</div>"
    };
  };

  // 지금 고른 감정·시간: 메모리에만 보관 (주소·저장소·분석에 남기지 않음. 2단계 검토 3번)
  var sel = { mood: null, min: null };
  function validMood(m) { return m !== null && m >= 0 && m < R.moods.length; }

  // S02 시간 선택
  screens.time = function () {
    var mood = sel.mood;
    if (!validMood(mood)) return redirect("/");
    var cards = R.minutes.map(function (m) {
      return '<li><button class="time-card" type="button" data-action="minutes" data-min="' + m + '" aria-label="' + m + '분">' +
        icon("clock") + '<span><span class="num">' + m + '</span><span class="unit">분</span></span></button></li>';
    }).join("");
    return {
      tab: "home", back: "/",
      html:
        '<div class="stack">' +
          heroHTML({ compact: true }) +
          '<div><h1 class="title" tabindex="-1">얼마나 여유가 있나요?</h1><p class="sub">잠깐의 시간도 충분해요.</p></div>' +
          '<ul class="time-grid" aria-label="여유 시간">' + cards + "</ul>" +
        "</div>"
    };
  };

  // S03 추천: 현재 감정·시간만으로 서로 다른 카테고리 3개 (명세 5장)
  // 같은 조건의 추천 결과는 메모리에만 잠시 보관 (활동에서 뒤로 왔을 때 같은 카드 유지). 저장소에는 남기지 않음.
  var recCache = { key: null, ids: [] };
  function recCards(picks) {
    return picks.map(function (c) {
      var cat = category(c.category);
      return '<li><button class="rec-card" type="button" data-go="/activity/' + esc(c.id) + '" data-from="rec">' +
        '<span class="cat-icon" style="background:' + cat.color + '">' + icon(cat.icon) + "</span>" +
        '<span class="txt"><span class="name">' + esc(c.title) + '</span><span class="meta">' + esc(c.category) + " · " + c.durationMinutes + "분</span></span>" +
        icon("chevron-right", "icon-sm chev") + "</button></li>";
    }).join("");
  }
  function recNotice(n) {
    // 후보 부족 안내 (명세: 가능한 수만 표시하고 안내). 문구는 PO 확인 필요
    if (n === 0) return '<p class="notice" role="status">지금 시간에 맞는 메뉴가 아직 없어요. 다른 시간을 골라보세요.</p>';
    if (n < 3) return '<p class="notice" role="status">지금 시간에 맞는 메뉴를 모두 보여드렸어요.</p>';
    return "";
  }
  function computeRec(mood, min, excludeIds) {
    var picks = RECO.recommend({ resources: R, content: ALL, mood: mood, minutes: min, excludeIds: excludeIds });
    recCache = { key: mood + "/" + min, ids: picks.map(function (c) { return c.id; }) };
    return picks;
  }
  screens.recommend = function () {
    var mood = sel.mood, min = sel.min;
    if (!validMood(mood) || R.minutes.indexOf(min) < 0) return redirect("/");
    var picks;
    if (recCache.key === mood + "/" + min) picks = recCache.ids.map(contentById).filter(Boolean);
    if (!picks || !picks.length) picks = computeRec(mood, min, []);
    return {
      tab: "home", back: "/time",
      html:
        '<div class="stack">' +
          '<div class="chips" aria-label="선택한 조건"><span class="chip">' + icon(MOOD_ICONS[mood], "icon-sm") + esc(R.moods[mood]) +
            '</span><span class="chip">' + icon("clock", "icon-sm") + min + "분</span></div>" +
          '<div><h1 class="title" tabindex="-1">오늘은 뭐 하고 놀까요?</h1><p class="sub">지금 즐기기 좋은 메뉴예요.</p></div>' +
          '<ul class="rec-list" id="recList">' + recCards(picks) + "</ul>" +
          '<div id="recNotice">' + recNotice(picks.length) + "</div>" +
          '<button class="btn btn-ghost" type="button" data-action="reroll">' + icon("refresh-cw", "icon-sm") + "다른 메뉴 볼래요</button>" +
        "</div>"
    };
  };
  function reroll(btn) {
    if (btn.disabled) return;
    btn.disabled = true; // 중복 클릭 방지
    var mood = sel.mood, min = sel.min;
    var picks = computeRec(mood, min, recCache.key === mood + "/" + min ? recCache.ids : []);
    var list = document.getElementById("recList");
    list.innerHTML = recCards(picks);
    document.getElementById("recNotice").innerHTML = recNotice(picks.length);
    list.classList.remove("swap"); void list.offsetWidth; list.classList.add("swap");
    say("새로운 메뉴를 가져왔어요.");
    setTimeout(function () { btn.disabled = false; }, 250);
  }

  // S10 전체 메뉴: 카드 → 해당 카테고리의 활동 하나 (이전 감정·시간을 적용하지 않음)
  screens.menu = function () {
    var cards = R.categories.map(function (c) {
      return '<li><button class="menu-card" type="button" data-action="cat" data-cat="' + esc(c.name) + '">' +
        '<span class="cat-icon" style="background:' + c.color + '">' + icon(c.icon) + "</span>" +
        '<span class="name">' + esc(c.name) + '</span><span class="copy">' + esc(c.copy) + "</span></button></li>";
    }).join("");
    return {
      tab: "menu",
      html:
        '<div class="stack">' +
          '<div><h1 class="title" tabindex="-1">멍다방 메뉴판</h1><p class="sub">마음이 가는 메뉴를 골라보세요.</p></div>' +
          '<ul class="menu-grid">' + cards + "</ul>" +
          '<button class="btn btn-soft" type="button" data-action="random">' + icon("shuffle", "icon-sm") + "아무거나 좋아요</button>" +
        "</div>"
    };
  };

  // S04 활동: 콘텐츠 기본 시간으로 시작, 시간 변경 가능, 타이머 없이도 이용 가능
  var timer = null;
  var muted = false; // 이번 화면에서만 쓰는 음소거 (저장하지 않음)
  var RING_R = 88, RING_C = 2 * Math.PI * RING_R;
  // ---------- 활동별 콘텐츠 (4단계) ----------
  var activityCtx = null;   // 추천 카드로 들어왔을 때 고른 시간 (메모리에만)
  var activityCleanup = null;
  function byCat(name) { return CONTENT.filter(function (x) { return x.category === name; }); }
  function nextIn(list, cur) { var i = list.indexOf(cur); return list[(i + 1) % list.length]; }

  function learnHTML(c) {
    var d = c.detail;
    var langs = ["영어", "일본어", "한국어"].filter(function (l) { return byCat("배움").some(function (x) { return x.detail.lang === l; }); });
    var tabs = '<div class="seg lang-seg" role="group" aria-label="언어 선택">' + langs.map(function (l) {
      return '<button type="button" data-action="learn-lang" data-lang="' + l + '" aria-pressed="' + (l === d.lang) + '">' + l + "</button>";
    }).join("") + "</div>";
    var sets = byCat("배움").filter(function (x) { return x.detail.lang === d.lang; });
    var cards = '<ol class="learn-list">' + d.items.map(function (it) {
      return '<li class="learn-item"><p class="term" lang="' + (d.lang === "영어" ? "en" : d.lang === "일본어" ? "ja" : "ko") + '">' + esc(it.term) + "</p>" +
        (it.reading ? '<p class="reading">' + esc(it.reading) + "</p>" : "") +
        '<p class="meaning">' + esc(it.meaning) + "</p>" +
        (it.example ? '<p class="example" lang="' + (d.lang === "영어" ? "en" : "ko") + '">' + esc(it.example) + "</p>" : "") + "</li>";
    }).join("") + "</ol>";
    return tabs + '<h2 class="content-title" id="learnTitle">' + esc(c.title) + '</h2>' + cards +
      '<button class="btn btn-ghost" type="button" data-action="learn-next" data-id="' + esc(c.id) + '">' + icon("chevron-right", "icon-sm") +
      "다음 (" + (sets.indexOf(c) + 1) + "/" + sets.length + ")</button>";
  }

  function artHTML(c) {
    var d = c.detail, list = byCat("미술");
    return '<figure class="art">' +
      '<button class="art-zoom" type="button" data-action="art-zoom" aria-label="그림 크게 보기: ' + esc(c.title) + '">' +
        '<img src="' + esc(c.mediaPath) + '" alt="' + esc(d.artist + "의 " + c.title) + '" loading="lazy"></button>' +
      '<figcaption><p class="art-title">' + esc(c.title) + '</p><p class="art-meta">' + esc(d.artist) + " · " + esc(d.date) + " · " + esc(d.medium) + "</p>" +
        '<p class="art-about">' + esc(d.about) + "</p>" +
        '<p class="credit">출처: <a href="' + esc(d.sourceUrl) + '" target="_blank" rel="noopener noreferrer">메트로폴리탄 미술관</a> · ' + esc(d.originalTitle) + " · CC0</p></figcaption></figure>" +
      '<button class="btn btn-ghost" type="button" data-action="art-next" data-id="' + esc(c.id) + '">' + icon("chevron-right", "icon-sm") +
      "다음 그림 (" + (list.indexOf(c) + 1) + "/" + list.length + ")</button>";
  }

  function stepsHTML(c) {
    var d = c.detail || {};
    return (d.steps ? '<ol class="steps">' + d.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>" : "") +
      (d.note ? '<p class="caption">' + esc(d.note) + "</p>" : "") +
      '<p class="safety">' + icon("info", "icon-sm") + "통증이나 불편함이 느껴지면 바로 멈추세요.</p>";
  }

  function tipHTML(c) {
    var d = c.detail || {};
    return (d.tip ? '<p class="tip">' + esc(d.tip) + "</p>" : "") +
      (d.skippable ? '<button class="btn btn-ghost" type="button" data-action="daily-skip" data-id="' + esc(c.id) + '">' + icon("shuffle", "icon-sm") + "다른 걸로 할래요</button>" : "");
  }

  // 음악: 장르 복수 선택, 무작위 재생, 건너뛰기, 세션 시간이 끝나면 부드럽게 정지
  var GENRES = R.musicGenres;
  function availableGenres() { var s = {}; byCat("음악").forEach(function (t) { s[t.detail.genre] = 1; }); return GENRES.filter(function (g) { return s[g]; }); }
  function musicHTML(c) {
    var avail = availableGenres();
    var chips = GENRES.map(function (g) {
      var on = avail.indexOf(g) >= 0;
      return '<button type="button" class="genre" data-action="genre" data-genre="' + g + '" aria-pressed="' + on + '"' + (on ? "" : " disabled") + ">" +
        esc(g) + (on ? "" : ' <span class="soon">준비 중</span>') + "</button>";
    }).join("");
    return '<div class="genres" role="group" aria-label="장르 선택 (여러 개 고를 수 있어요)">' + chips +
        '<button type="button" class="genre" data-action="genre-all">아무거나 좋아요</button></div>' +
      '<div class="player" aria-live="polite"><p class="now-label">지금 들려드릴 곡</p><p class="now-title" id="nowTitle"></p><p class="credit" id="nowCredit"></p></div>' +
      '<div class="timer-ctrl"><button class="btn btn-soft" type="button" id="playBtn" data-action="music-play"></button>' +
        '<button class="btn btn-ghost" type="button" data-action="music-skip">' + icon("chevron-right", "icon-sm") + "건너뛰기</button></div>" +
      '<p class="form-status" id="musicStatus" role="status"></p>';
  }

  function soundHTML(c) {
    if (!c.mediaPath) return '<p class="tip">소리도 화면도 잠시 내려놓고, 숨 쉬는 것만 느껴보세요.</p>';
    return '<div class="timer-ctrl"><button class="btn btn-soft" type="button" id="playBtn" data-action="sound-play"></button></div>' +
      '<label class="volume" for="vol">' + icon("volume-2", "icon-sm") + '<span>소리 크기</span><input id="vol" type="range" min="0" max="100" value="70" data-action="volume"></label>' +
      '<p class="credit">' + esc(c.detail.credit) + ' · <a href="' + esc(c.detail.sourceUrl) + '" target="_blank" rel="noopener noreferrer">출처</a> · ' + esc(c.license) + "</p>" +
      '<p class="form-status" id="musicStatus" role="status"></p>';
  }

  function activityBody(c, noteType) {
    switch (c.category) {
      case "배움": return learnHTML(c);
      case "미술": return artHTML(c);
      case "음악": return musicHTML(c);
      case "휴식": return soundHTML(c);
      case "신체 활동": return stepsHTML(c);
      case "기록": return activityFormHTML("mood");
      case "발견": return (c.detail && c.detail.prompt ? '<p class="tip">' + esc(c.detail.prompt) + "</p>" : "") + activityFormHTML("discovery");
      default: return tipHTML(c);
    }
  }

  // 오디오 공통
  var player = null; // { audio, kind, queue, genres, current }
  function stopAudio(fade) {
    if (!player) return;
    var a = player.audio, p = player;
    if (fade && !a.paused) {
      var start = a.volume, t0 = Date.now();
      var iv = setInterval(function () {
        var k = Math.min(1, (Date.now() - t0) / 3000);
        a.volume = Math.max(0, start * (1 - k));
        if (k >= 1) { clearInterval(iv); a.pause(); a.volume = start; drawPlay(); }
      }, 100);
    } else { a.pause(); }
    p.playing = false;
    drawPlay();
  }
  function drawPlay() {
    var b = document.getElementById("playBtn");
    if (!b || !player) return;
    var on = player.playing;
    b.innerHTML = icon(on ? "pause" : "play", "icon-sm") + (on ? "정지" : "재생");
    b.setAttribute("aria-pressed", String(on));
  }
  function setStatusMsg(m) { var s = document.getElementById("musicStatus"); if (s) s.textContent = m; }

  function selectedGenres() {
    return Array.prototype.filter.call(view.querySelectorAll('.genre[data-genre]'), function (b) { return b.getAttribute("aria-pressed") === "true"; })
      .map(function (b) { return b.dataset.genre; });
  }
  function pickTrack(excludeId) {
    var gs = selectedGenres();
    var pool = byCat("음악").filter(function (t) { return gs.indexOf(t.detail.genre) >= 0; });
    var others = pool.filter(function (t) { return t.id !== excludeId; });
    var list = others.length ? others : pool;
    return list.length ? list[Math.floor(Math.random() * list.length)] : null;
  }
  function showTrack(t) {
    document.getElementById("nowTitle").textContent = t ? t.title : "고른 장르에 들을 곡이 없어요.";
    var lnk = function (u, label) { return '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + label + "</a>"; };
    document.getElementById("nowCredit").innerHTML = t ? esc(t.detail.credit) + " · " + lnk(t.detail.sourceUrl, "출처") +
      (t.detail.originUrl ? " · " + lnk(t.detail.originUrl, "원본") : "") + " · " +
      (t.detail.licenseUrl ? lnk(t.detail.licenseUrl, esc(t.license)) : esc(t.license)) +
      (t.detail.note ? "<br>" + esc(t.detail.note) : "") : "";
  }
  function loadTrack(t, autoplay) {
    player.current = t;
    showTrack(t);
    if (!t) { stopAudio(); return; }
    player.audio.src = t.mediaPath;
    if (autoplay) playAudio();
  }
  function playAudio() {
    if (!player || !player.current && player.kind === "music") return;
    Timer.unlockSound();
    var pr = player.audio.play();
    player.playing = true; drawPlay(); setStatusMsg("");
    if (pr && pr.catch) pr.catch(function (err) {
      // 다른 곡을 불러오느라 끊긴 경우(AbortError)와 파일 오류(error 이벤트에서 처리)는 여기서 건너뛰지 않는다
      if (err && err.name === "NotAllowedError" && player) { player.playing = false; drawPlay(); }
    });
    // 음악·휴식은 세션 타이머와 함께: 타이머가 멈춰 있으면 같이 시작
    if (timer && timer.state !== "running" && timer.state !== "done") timer.start();
  }
  function onAudioError() {
    if (!player) return;
    var wasPlaying = player.playing; // 미리 불러오다 실패한 경우에는 저절로 재생하지 않는다
    player.playing = false; drawPlay();
    if (player.kind === "music") {
      player.fails = (player.fails || 0) + 1;
      if (player.fails < 3) { loadTrack(pickTrack(player.current && player.current.id), wasPlaying); setStatusMsg("이 곡을 재생하지 못했어요. 다른 곡으로 넘어갈게요."); }
      else setStatusMsg("음악을 재생하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } else setStatusMsg("소리를 재생하지 못했어요. 다른 메뉴를 골라보세요.");
  }

  function mountActivity(c) {
    if (activityCleanup) activityCleanup();
    activityCleanup = null;
    if (c.category === "음악" || (c.category === "휴식" && c.mediaPath)) {
      var a = new Audio();
      a.preload = "auto";
      player = { audio: a, kind: c.category === "음악" ? "music" : "sound", playing: false, current: null };
      a.addEventListener("error", onAudioError);
      if (player.kind === "music") {
        a.addEventListener("ended", function () { player.fails = 0; loadTrack(pickTrack(player.current && player.current.id), true); });
        loadTrack(c, false);
      } else {
        a.loop = true; a.src = c.mediaPath; a.volume = 0.7;
      }
      drawPlay();
      activityCleanup = function () { if (player) { player.audio.pause(); player.audio.removeAttribute("src"); player.audio.load(); } player = null; };
    }
  }
  function sessionMinutes(c) {
    if (c.category !== "음악") return c.durationMinutes;
    // 음악 세션: 추천으로 들어오면 고른 시간, 그 밖에는 기본 10분 (명세 4장, 승인 G)
    return activityCtx && R.minutes.indexOf(activityCtx.minutes) >= 0 ? activityCtx.minutes : 10;
  }

  screens.activity = function (p) {
    var c = contentById(p[0]);
    if (!c) return redirect("/");
    var cat = category(c.category);
    var mins = sessionMinutes(c);
    var noteType = c.category === "기록" ? "mood" : c.category === "발견" ? "discovery" : null;
    var seg = R.minutes.map(function (m) {
      return '<button type="button" data-action="set-min" data-min="' + m + '" aria-pressed="' + (m === mins) + '">' + m + "분</button>";
    }).join("");
    return {
      tab: null, back: "/", hideTabs: true, hideMy: true,
      mount: function () { mountTimer(mins, c); mountActivity(c); mountActivityForm(); },
      html:
        '<div class="stack">' +
          '<div class="activity-head gap-s"><span class="chip">' + icon(cat.icon, "icon-sm") + esc(cat.name) + "</span>" +
            '<h1 class="title" tabindex="-1">' + esc(c.title) + '</h1><p class="sub">' + esc(c.instructions) + "</p></div>" +
          '<div class="content-box"><p class="caption">' + esc(cat.copy) + '</p>' +
            '<div id="actBody">' + activityBody(c, noteType) + "</div></div>" +
          '<section class="timer" aria-label="타이머 (선택)">' +
            '<div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle class="track" cx="100" cy="100" r="' + RING_R + '" fill="none" stroke-width="10"/>' +
              '<circle class="bar" id="ringBar" cx="100" cy="100" r="' + RING_R + '" fill="none" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + RING_C.toFixed(1) + '" stroke-dashoffset="0"/></svg>' +
              '<div class="time" id="timeText" role="timer" aria-label="남은 시간"></div></div>' +
            '<p class="timer-msg" id="timerMsg" aria-live="polite"></p>' +
            '<div class="seg" role="group" aria-label="시간 변경">' + seg + "</div>" +
            '<div class="timer-ctrl"><button class="btn btn-soft" type="button" id="timerBtn" data-action="timer"></button>' +
              '<button class="btn btn-ghost sound-btn" type="button" id="muteBtn" data-action="mute" aria-pressed="false"></button></div>' +
          "</section>" +
          '<button class="btn btn-primary" type="button" data-action="finish">여기까지 할래요</button>' +
        "</div>"
    };
  };
  function mountTimer(mins) {
    if (timer) timer.destroy();
    timer = new Timer(mins, drawTimer, function () {
      stopAudio(true); // 선택 시간이 끝나면 음악·자연음을 부드럽게 정지
      if (!muted) Timer.chime();
      say("오늘의 여유는 여기까지.");
    });
    drawMute();
  }
  function drawTimer(t) {
    var text = document.getElementById("timeText");
    if (!text) return;
    text.textContent = Timer.format(t.remainingMs);
    var frac = t.totalMs ? t.remainingMs / t.totalMs : 0;
    document.getElementById("ringBar").setAttribute("stroke-dashoffset", (RING_C * (1 - frac)).toFixed(1));
    var btn = document.getElementById("timerBtn");
    var label = { idle: ["play", "시작하기"], running: ["pause", "정지"], paused: ["play", "계속하기"], done: ["play", "시작하기"] }[t.state];
    btn.innerHTML = icon(label[0], "icon-sm") + label[1];
    btn.disabled = t.state === "done";
    view.querySelectorAll('[data-action="set-min"]').forEach(function (b) { b.disabled = t.state === "running"; });
    document.getElementById("timerMsg").textContent = t.state === "done" ? "오늘의 여유는 여기까지." : "";
  }
  function drawMute() {
    var b = document.getElementById("muteBtn");
    if (!b) return;
    b.setAttribute("aria-pressed", String(muted));
    b.setAttribute("aria-label", muted ? "알림음 켜기" : "알림음 끄기");
    b.innerHTML = icon(muted ? "volume-x" : "volume-2", "icon-sm");
  }

  // S05 종료
  screens.end = function () {
    var msgs = R.closingMessages;
    var msg = msgs[Math.floor(Math.random() * msgs.length)];
    return {
      tab: "home",
      html:
        '<div class="stack">' +
          heroHTML({ compact: true }) +
          '<h1 class="closing" tabindex="-1">' + esc(msg) + "</h1>" +
          '<button class="btn btn-primary" type="button" data-go="/" data-replace="1">홈으로 돌아가기</button>' +
        "</div>"
    };
  };

  // S06 나의 다방
  screens.my = function () {
    return {
      tab: "my", hideMy: true,
      html:
        '<div class="stack">' +
          '<h1 class="title" tabindex="-1">나의 다방</h1>' +
          '<section class="space-card"><h2 class="section-title">나만의 작은 공간</h2><p>소소한 순간들을 이곳에 담아두세요.</p>' +
            '<span class="badge">' + icon("info", "icon-sm") + "이 브라우저에 기록 저장</span></section>" +
          '<ul class="list">' +
            listItem("/notes/mood", "notebook-pen", "마음 노트") +
            listItem("/notes/discovery", "compass", "발견 노트") +
            listItem("/settings", "settings", "환경 설정") +
          "</ul>" +
        "</div>"
    };
  };
  function listItem(go, ic, label, desc, extra) {
    return '<li><button class="list-btn' + (extra || "") + '" type="button" ' + (go.charAt(0) === "/" ? 'data-go="' + go + '"' : 'data-action="' + go + '"') + ">" +
      icon(ic) + '<span class="txt">' + esc(label) + (desc ? '<span class="desc">' + esc(desc) + "</span>" : "") + "</span>" +
      icon("chevron-right", "icon-sm chev") + "</button></li>";
  }

  // ---------- 개인 기록 (3단계) ----------
  var STORE = window.MDB_STORE;
  var MSG = {
    saved: "기록을 담았어요.",
    saveFail: "기록을 저장하지 못했어요. 다시 시도해 주세요.",
    empty: "아직 남겨둔 기록이 없어요."
  };
  var ANSWERS = [["today", "오늘 한 일"], ["thanks", "감사한 일"], ["mind", "현재 마음"]];
  var NOTE_TITLE = { mood: "마음 노트", discovery: "발견 노트" };

  // 작성 중인 기록 (화면을 떠날 때 저장/버리기/계속 작성을 묻기 위함)
  var draft = null; // { isDirty: fn, save: fn → bool }
  function isDirty() { return !!(draft && draft.isDirty()); }

  function fmtDate(iso) {
    var d = new Date(iso);
    return d.getFullYear() + "." + (d.getMonth() + 1) + "." + d.getDate() + " " +
      String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  }

  // 입력 폼 (기록 활동, 발견 활동, 노트 수정에서 같이 씀)
  function formHTML(type, note) {
    var max = STORE.MAX_LEN;
    if (type === "mood") {
      return ANSWERS.map(function (a) {
        var v = note ? note.answers[a[0]] : "";
        return '<div class="field"><label for="f-' + a[0] + '">' + a[1] + '</label>' +
          '<textarea id="f-' + a[0] + '" data-field="' + a[0] + '" rows="2" maxlength="' + max + '">' + esc(v) + "</textarea></div>";
      }).join("");
    }
    return '<div class="field"><label for="f-text">발견 메모 (선택)</label>' +
      '<textarea id="f-text" data-field="text" rows="3" maxlength="' + max + '">' + esc(note ? note.text : "") + "</textarea></div>";
  }
  function readForm(type, root) {
    if (type === "mood") {
      var a = {};
      ANSWERS.forEach(function (x) { a[x[0]] = root.querySelector('[data-field="' + x[0] + '"]').value; });
      return { answers: a };
    }
    return { text: root.querySelector('[data-field="text"]').value };
  }
  function contentEmpty(type, c) {
    return STORE.isEmptyContent(type === "mood" ? { type: type, answers: c.answers } : { type: type, text: c.text });
  }
  function sameAs(type, c, note) {
    if (!note) return contentEmpty(type, c);
    if (type === "mood") return ANSWERS.every(function (x) { return c.answers[x[0]] === note.answers[x[0]]; });
    return c.text === note.text;
  }
  function setStatus(el, msg, isError) {
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle("is-error", !!isError);
  }

  // 활동 화면 안의 기록 입력 (기록 → 마음 노트, 발견 → 발견 노트)
  function activityFormHTML(type) {
    return '<form class="note-form" id="noteForm" data-type="' + type + '" novalidate>' + formHTML(type) +
      '<button class="btn btn-soft" type="submit" id="noteSave" disabled>' + NOTE_TITLE[type] + "에 담기</button>" +
      '<p class="form-status" id="noteStatus" role="status" aria-live="polite"></p></form>';
  }
  function mountActivityForm() {
    var form = document.getElementById("noteForm");
    if (!form) return;
    var type = form.dataset.type;
    var btn = document.getElementById("noteSave");
    var refresh = function () { btn.disabled = contentEmpty(type, readForm(type, form)); };
    form.addEventListener("input", function () { refresh(); setStatus(document.getElementById("noteStatus"), ""); });
    var save = function () {
      var c = readForm(type, form);
      if (contentEmpty(type, c)) return false; // 빈 기록은 저장하지 않음
      btn.disabled = true;
      var r = STORE.add(type, c);
      if (r.ok) {
        form.reset(); refresh();
        setStatus(document.getElementById("noteStatus"), MSG.saved);
        return true;
      }
      refresh(); // 실패 시 입력값은 그대로 둠
      setStatus(document.getElementById("noteStatus"), MSG.saveFail, true);
      return false;
    };
    form.addEventListener("submit", function (e) { e.preventDefault(); save(); });
    draft = { isDirty: function () { return document.body.contains(form) && !contentEmpty(type, readForm(type, form)); }, save: save };
  }

  // S08 노트 목록
  var noteSel = null; // 보고 있는 기록 ID (메모리에만)
  screens.notes = function (p) {
    var type = p[0] === "discovery" ? "discovery" : p[0] === "mood" ? "mood" : null;
    if (!type) return redirect("/my");
    var r = STORE.list(type);
    var body;
    if (!r.ok) body = '<p class="notice is-error" role="alert">기록을 불러오지 못했어요. 다시 시도해 주세요.</p>';
    else if (!r.notes.length) body = '<div class="empty">' + MSG.empty + "</div>";
    else body = '<ul class="note-list">' + r.notes.map(function (n) {
      var preview = n.type === "mood"
        ? ANSWERS.map(function (a) { return n.answers[a[0]]; }).filter(function (v) { return v.trim(); })[0]
        : n.text;
      return '<li><button class="note-item" type="button" data-action="open-note" data-id="' + esc(n.id) + '">' +
        '<span class="date">' + fmtDate(n.createdAt) + '</span><span class="preview">' + esc(preview) + "</span></button></li>";
    }).join("") + "</ul>";
    return {
      tab: "my", back: "/my",
      html: '<div class="stack"><h1 class="title" tabindex="-1">' + NOTE_TITLE[type] + "</h1>" + body + "</div>"
    };
  };

  // 노트 상세·수정·삭제
  screens.note = function () {
    var n = noteSel && STORE.get(noteSel);
    if (!n) return redirect("/my");
    var content = n.type === "mood"
      ? ANSWERS.map(function (a) {
          return '<div class="answer"><h2 class="answer-label">' + a[1] + '</h2><p class="answer-text">' +
            (n.answers[a[0]].trim() ? esc(n.answers[a[0]]) : '<span class="caption">비어 있음</span>') + "</p></div>";
        }).join("")
      : '<p class="answer-text">' + esc(n.text) + "</p>";
    var meta = "작성 " + fmtDate(n.createdAt) + (n.updatedAt !== n.createdAt ? " · 수정 " + fmtDate(n.updatedAt) : "");
    return {
      tab: "my", back: "/notes/" + n.type,
      mount: function () { draft = null; },
      html:
        '<div class="stack" id="noteView" data-id="' + esc(n.id) + '" data-type="' + n.type + '">' +
          '<div><h1 class="title" tabindex="-1">' + NOTE_TITLE[n.type] + '</h1><p class="sub">' + meta + "</p></div>" +
          '<div class="content-box note-body" id="noteBody">' + content + "</div>" +
          '<div class="btn-row" id="noteActions"><button class="btn btn-ghost" type="button" data-action="edit-note">수정</button>' +
            '<button class="btn btn-ghost" type="button" data-action="delete-note">삭제</button></div>' +
        "</div>"
    };
  };
  function startEdit() {
    var wrap = document.getElementById("noteView");
    var n = STORE.get(wrap.dataset.id);
    if (!n) { go("/my", true); return; }
    var type = n.type;
    document.getElementById("noteBody").innerHTML =
      '<form class="note-form" id="editForm" novalidate>' + formHTML(type, n) +
      '<p class="form-status" id="editStatus" role="status" aria-live="polite"></p></form>';
    document.getElementById("noteActions").innerHTML =
      '<button class="btn btn-ghost" type="button" data-action="cancel-edit">취소</button>' +
      '<button class="btn btn-primary" type="button" data-action="save-edit" id="editSave">저장</button>';
    var form = document.getElementById("editForm");
    var btn = document.getElementById("editSave");
    var refresh = function () { btn.disabled = contentEmpty(type, readForm(type, form)); };
    form.addEventListener("input", function () { refresh(); setStatus(document.getElementById("editStatus"), ""); });
    refresh();
    var save = function () {
      var c = readForm(type, form);
      if (contentEmpty(type, c)) return false;
      var r = STORE.update(n.id, c);
      if (r.ok) { draft = null; toast(MSG.saved); say(MSG.saved); render(); return true; }
      setStatus(document.getElementById("editStatus"), MSG.saveFail, true); // 입력값 유지
      return false;
    };
    draft = { isDirty: function () { return document.body.contains(form) && !sameAs(type, readForm(type, form), n); }, save: save };
    form.querySelector("textarea").focus();
  }

  // ---------- 대화상자 ----------
  var dlg = document.getElementById("dlg");
  function ask(opts) {
    // opts: { title, body (문자열 배열), buttons: [{label, value, kind}] } → Promise<value|null>
    return new Promise(function (resolve) {
      dlg.innerHTML = '<form method="dialog" class="dlg-inner"><h2 class="dlg-title" id="dlgTitle">' + esc(opts.title) + "</h2>" +
        (opts.body || []).map(function (b) { return '<p class="dlg-body">' + esc(b) + "</p>"; }).join("") +
        '<div class="dlg-btns">' + opts.buttons.map(function (b) {
          return '<button class="btn ' + (b.kind || "btn-ghost") + '" value="' + b.value + '">' + esc(b.label) + "</button>";
        }).join("") + "</div></form>";
      dlg.setAttribute("aria-labelledby", "dlgTitle");
      var done = function () { dlg.removeEventListener("close", done); resolve(dlg.returnValue || null); };
      dlg.returnValue = "";
      dlg.addEventListener("close", done);
      dlg.showModal();
    });
  }

  // 작성 중 이탈 확인: 저장 / 버리기 / 계속 작성
  function attemptLeave(proceed) {
    if (!isDirty()) { draft = null; proceed(); return; }
    ask({
      title: "작성 중인 기록이 있어요.",
      body: ["화면을 나가기 전에 어떻게 할까요?"],
      buttons: [
        { label: "계속 작성", value: "stay" },
        { label: "버리기", value: "discard" },
        { label: "저장", value: "save", kind: "btn-primary" }
      ]
    }).then(function (v) {
      if (v === "discard") { draft = null; proceed(); }
      else if (v === "save") { if (draft.save()) { draft = null; proceed(); } }
    });
  }

  // ---------- 설정: 저장 방식 안내, 개인정보처리방침, 백업, 전체 삭제 ----------
  screens.settings = function () {
    return {
      tab: "my", back: "/my",
      html:
        '<div class="stack">' +
          '<h1 class="title" tabindex="-1">환경 설정</h1>' +
          '<ul class="list">' +
            listItem("/privacy", "shield-check", "개인정보처리방침") +
            listItem("/storage-info", "info", "저장 방식 안내") +
            (GA.enabled() ? listItem("consent", "chart-column", "방문 통계", consentLabel()) : "") +
          "</ul>" +
          '<ul class="list">' +
            listItem("export", "download", "기록 내보내기", "모든 기록을 파일 하나로 내려받아요") +
            listItem("import", "upload", "기록 불러오기", "내보낸 파일에서 기록을 되살려요") +
          "</ul>" +
          '<ul class="list">' +
            listItem("clear-all", "trash-2", "전체 기록 삭제", "마음 노트와 발견 노트를 모두 지워요", " danger") +
          "</ul>" +
          '<input type="file" id="importFile" accept=".json,application/json" hidden>' +
        "</div>"
    };
  };

  screens["storage-info"] = function () {
    return {
      tab: "my", back: "/settings",
      html:
        '<div class="stack"><h1 class="title" tabindex="-1">저장 방식 안내</h1>' +
        '<div class="content-box prose">' +
          "<p>멍다방은 로그인 없이 누구나 쓸 수 있어요. 마음 노트와 발견 노트는 지금 쓰고 있는 이 기기, 이 브라우저 안에만 저장돼요.</p>" +
          "<ul><li>기록은 서버로 보내지 않아요. 멍다방 운영자도 기록을 볼 수 없어요.</li>" +
          "<li>같은 기기의 같은 브라우저로 다시 오면 기록이 그대로 있어요.</li>" +
          "<li>브라우저의 방문 기록이나 사이트 데이터를 지우면 기록도 함께 지워져요.</li>" +
          "<li>시크릿 모드에서 쓴 기록은 창을 닫으면 사라져요.</li>" +
          "<li>다른 기기나 다른 브라우저에서는 기록이 보이지 않아요.</li>" +
          "<li>아이폰 사파리는 사이트를 오래 방문하지 않으면 기록을 지울 수 있어요.</li>" +
          "<li>여러 사람이 함께 쓰는 기기라면 다른 사람도 기록을 볼 수 있어요. 공용 기기에서는 사용 후 전체 기록 삭제를 권해요.</li></ul>" +
          "<p>소중한 기록은 환경 설정의 기록 내보내기로 파일을 받아 두세요. 백업 파일에는 기록 내용이 그대로 들어 있으니 안전한 곳에 보관해 주세요.</p>" +
        "</div></div>"
    };
  };

  // 개인정보처리방침 (7단계 최종안). 시행일은 정식 공개일에 맞춰 POLICY_DATE에 적음
  var POLICY_DATE = "2026년 12월 11일";
  screens.privacy = function () {
    var sec = function (t, body) { return '<h2 class="content-title">' + t + "</h2>" + body; };
    var on = GA.enabled(); // 방문 통계를 끈 상태(현재)와 켠 상태의 문구를 구분
    return {
      tab: "my", back: "/settings",
      html:
        '<div class="stack"><h1 class="title" tabindex="-1">개인정보처리방침</h1>' +
        '<div class="content-box prose policy">' +
          "<p>멍다방 운영자(기말과제 개인 프로젝트, 이하 “운영자”)는 이용자의 개인정보를 소중히 여기며, 「개인정보 보호법」에 따라 다음과 같이 개인정보처리방침을 공개해요.</p>" +
          sec("1. 처리하는 정보와 목적",
            "<ul><li><b>회원 정보</b>: 회원가입과 로그인이 없어 이름, 이메일, 전화번호 같은 정보를 받지 않아요.</li>" +
            "<li><b>마음 노트·발견 노트</b>: 이용자 기기의 브라우저 안에만 저장돼요. 운영자에게 보내지 않으며, 운영자는 이 내용을 받거나 볼 수 없어요.</li>" +
            "<li><b>고른 마음과 시간</b>: 활동 추천에만 쓰고 저장하거나 보내지 않아요.</li>" +
            (on ? "<li><b>방문 통계(동의한 경우에만)</b>: 서비스 이용 현황을 파악하고 개선하기 위해 Google 애널리틱스 4를 써요. 보내는 항목은 본 화면 이름, 고른 메뉴 카테고리, 시작·종료한 콘텐츠 번호, ‘다른 메뉴 볼래요’를 누른 횟수예요. 이와 함께 Google이 자동으로 수집하는 정보는 무작위 기기 식별값(쿠키), 방문 일시, 브라우저·기기·운영체제 종류, 화면 크기, 언어, IP 주소로 추정한 대략적인 지역이에요.</li></ul>" +
            "<p>고른 마음, 시간, 기록 내용은 방문 통계에 담기지 않아요. 민감정보는 처리하지 않아요.</p>"
            : "<li><b>방문 통계</b>: 지금은 Google 애널리틱스 같은 방문 통계 도구를 쓰지 않아요.</li></ul>" +
            "<p>멍다방은 이용자의 개인정보를 수집하지 않아요. 민감정보도 처리하지 않아요.</p>")) +
          sec("2. 보유 기간과 파기",
            "<ul><li><b>기록</b>: 이용자가 지우거나 브라우저 데이터를 지울 때까지 이용자 기기에만 남아요. 환경 설정의 전체 기록 삭제로 바로 지울 수 있어요.</li>" +
            (on ? "<li><b>방문 통계</b>: 기기 식별값(쿠키)과 연결된 사용자·이벤트 단위 정보는 Google 애널리틱스 보관 기간을 2개월로 정해, 지나면 자동으로 삭제돼요. 쿠키도 최대 약 2개월 뒤 만료돼요.</li>" +
            "<li>다만 개인을 알아볼 수 없게 합산된 기본 보고서 숫자(예: 화면별 조회 수)는 2개월이 지나도 남을 수 있어요. 이 숫자는 과제 결과 자료에 쓸 수 있고, 서비스를 마칠 때 방문 통계 설정(속성)을 삭제해서 지워요.</li></ul>"
            : "</ul><p>운영자가 따로 보관하거나 파기할 개인정보는 없어요.</p>")) +
          sec("3. 제3자 제공", "<p>개인정보를 다른 사람이나 회사에 제공하지 않아요.</p>") +
          sec("4. 처리 위탁과 국외 이전", (on ?
            "<p>방문 통계에 동의한 경우에만 아래와 같이 처리를 맡기고, 정보가 국외로 전송돼요.</p>" +
            "<ul><li>받는 곳: Google LLC (문의: Google 개인정보 문의 양식 support.google.com/policies)</li>" +
            "<li>국가: 미국 등 Google 데이터 센터가 있는 국가</li>" +
            "<li>시기와 방법: 동의 후 멍다방을 이용할 때마다 인터넷으로 전송</li>" +
            "<li>항목: 1번의 방문 통계 항목</li>" +
            "<li>목적과 보유 기간: 방문 통계 분석, 사용자·이벤트 단위 정보 2개월(합산 숫자는 2번 참고)</li>" +
            "<li>거부 방법: 첫 방문 안내 또는 환경 설정의 ‘방문 통계’에서 거부. 거부해도 모든 기능을 똑같이 쓸 수 있어요.</li></ul>"
            : "<p>운영자가 개인정보 처리를 맡기거나 국외로 이전하는 일은 없어요.</p>" +
            "<p>나중에 방문 통계(Google 애널리틱스, 미국 Google LLC)를 쓰게 되면, 이전되는 항목, 국가와 시기·방법, 받는 자의 이름과 연락처, 이용 목적과 보유 기간, 거부 방법과 그 효과를 이 방침에 먼저 알리고 첫 방문 때 동의를 받아요. 동의하지 않아도 모든 기능을 똑같이 쓸 수 있어요.</p>") +
            "<p>멍다방은 GitHub Pages(GitHub, Inc., 미국)로 제공돼요. GitHub는 보안을 위해 방문자의 IP 주소를 기록·보관하며, 이는 GitHub 개인정보처리방침을 따라요. 운영자는 이 기록을 받거나 볼 수 없어요.</p>") +
          sec("5. 쿠키 설치·운영과 거부", on ?
            "<p>방문 통계에 동의하면 Google 애널리틱스 쿠키(_ga, _ga_로 시작하는 쿠키)가 저장돼요. 동의 전에는 Google 스크립트를 불러오지 않고 쿠키도 만들지 않아요. 환경 설정에서 거부로 바꾸면 전송을 멈추고 이 쿠키를 지워요. 브라우저 설정에서 쿠키를 막을 수도 있어요.</p>"
            : "<p>멍다방은 쿠키를 쓰지 않아요. 기록과 설정은 이용자 기기의 브라우저 저장 공간에만 저장되고, 브라우저의 사이트 데이터 삭제로 지울 수 있어요.</p>") +
          sec("6. 이용자의 권리와 행사 방법",
            "<ul><li>기록은 앱에서 직접 보고, 내보내고, 고치고, 지울 수 있어요.</li>" +
            (on ? "<li>방문 통계 동의는 언제든 환경 설정에서 철회할 수 있어요.</li>" +
            "<li>운영자는 방문 통계에서 특정 개인을 알아볼 수 없어 개별 열람·삭제 요청을 확인하기 어려울 수 있어요. 이 경우에도 동의 철회와 쿠키 삭제로 이후 수집을 멈출 수 있고, 기기 식별값과 연결된 정보는 2개월 뒤 자동 삭제돼요.</li>" +
            "<li>만 14세 미만이라면 방문 통계는 ‘거부’를 선택해 주세요.</li>" : "") +
            "<li>궁금한 점은 아래 문의처로 연락해 주세요.</li></ul>") +
          sec("7. 안전성 확보 조치",
            (on ? "<ul><li>필요한 최소한의 항목만 정해진 목록으로 보내고, 그 밖의 값은 보내지 않아요.</li>" +
            "<li>암호화된 연결(HTTPS)로만 제공해요.</li>" +
            "<li>Google 애널리틱스와 GitHub 운영자 계정은 2단계 인증으로 보호해요.</li></ul>"
            : "<ul><li>기록을 서버로 보내지 않고 이용자 기기에만 두어, 운영자 쪽에서 새어 나갈 정보가 없게 했어요.</li>" +
            "<li>암호화된 연결(HTTPS)로만 제공해요.</li></ul>")) +
          sec("8. 개인정보 보호책임자와 문의",
            "<ul><li>보호책임자: 멍다방 운영자(기말과제 개인 프로젝트)</li>" +
            "<li>문의: dabangmeong@gmail.com</li></ul>" +
            "<p>개인정보 침해에 대한 상담이나 신고는 아래 기관에도 할 수 있어요.</p>" +
            "<ul><li>개인정보분쟁조정위원회 1833-6972 (kopico.go.kr)</li>" +
            "<li>개인정보침해신고센터 118 (privacy.kisa.or.kr)</li>" +
            "<li>대검찰청 1301 (spo.go.kr)</li>" +
            "<li>경찰청 182 (ecrm.police.go.kr)</li></ul>") +
          sec("9. 처리방침의 변경",
            "<p>내용이 바뀌면 이 화면에서 알리고 시행일을 함께 적어요.</p>" +
            "<p>시행일: " + (POLICY_DATE || "정식 공개일에 확정") + "</p>") +
        "</div></div>"
    };
  };

  function exportNotes() {
    var r = STORE.exportData();
    if (!r.ok) { toast("기록을 불러오지 못했어요. 다시 시도해 주세요."); return; }
    if (!r.count) { toast(MSG.empty); return; }
    ask({
      title: "기록 " + r.count + "건을 파일로 내보낼까요?",
      body: ["백업 파일에는 기록 내용이 그대로 들어 있어요. 다른 사람이 볼 수 없는 안전한 곳에 보관해 주세요."],
      buttons: [{ label: "취소", value: "cancel" }, { label: "내보내기", value: "ok", kind: "btn-primary" }]
    }).then(function (v) {
      if (v !== "ok") return;
      var d = new Date();
      var name = "meongdabang-backup-" + d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") + ".json";
      var blob = new Blob([JSON.stringify(r.data, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      toast("백업 파일을 내려받았어요.");
    });
  }

  var IMPORT_ERR = "백업 파일을 확인하지 못했어요. 기존 기록은 그대로예요. 다른 파일로 다시 시도해 주세요.";
  function importNotes(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onerror = function () { toast(IMPORT_ERR); };
    reader.onload = function () {
      var res = STORE.planImport(String(reader.result), file.size);
      if (!res.ok) { toast(IMPORT_ERR); say(IMPORT_ERR); return; }
      var p = res.plan;
      var body = ["새로 추가할 기록: " + (p.add.length - p.renamed) + "건"];
      if (p.skip) body.push("이미 있는 기록이라 건너뛸 기록: " + p.skip + "건");
      if (p.renamed) body.push("내용이 달라 새 기록으로 함께 보관할 기록: " + p.renamed + "건");
      ask({
        title: "기록 " + p.total + "건을 불러올까요?",
        body: body,
        buttons: [{ label: "취소", value: "cancel" }, { label: "불러오기", value: "ok", kind: "btn-primary" }]
      }).then(function (v) {
        if (v !== "ok") return;
        var r = STORE.applyImport(p);
        if (r.ok) { toast("기록 " + r.added + "건을 불러왔어요."); say("기록 " + r.added + "건을 불러왔어요."); }
        else toast(MSG.saveFail);
      });
    };
    reader.readAsText(file);
  }

  function clearAllNotes() {
    ask({
      title: "모든 기록을 삭제할까요?",
      body: ["마음 노트와 발견 노트가 모두 지워지고 되돌릴 수 없어요.", "이미 내려받은 백업 파일은 지워지지 않아요."],
      buttons: [{ label: "취소", value: "cancel" }, { label: "삭제", value: "ok", kind: "btn-primary" }]
    }).then(function (v) {
      if (v !== "ok") return;
      var r = STORE.clearAll();
      toast(r.ok ? "모든 기록을 삭제했어요." : "기록을 삭제하지 못했어요. 다시 시도해 주세요.");
    });
  }

  function deleteNote() {
    var id = document.getElementById("noteView").dataset.id;
    var type = document.getElementById("noteView").dataset.type;
    ask({
      title: "이 기록을 삭제할까요?",
      body: ["삭제한 기록은 되돌릴 수 없어요."],
      buttons: [{ label: "취소", value: "cancel" }, { label: "삭제", value: "ok", kind: "btn-primary" }]
    }).then(function (v) {
      if (v !== "ok") return;
      var r = STORE.remove(id);
      if (r.ok) { toast("기록을 삭제했어요."); say("기록을 삭제했어요."); noteSel = null; draft = null; back(); }
      else toast("기록을 삭제하지 못했어요. 다시 시도해 주세요.");
    });
  }

  // 같은 화면에서 다음 세트·다음 그림·건너뛰기: 주소를 바꿔 뒤로가기는 활동에 들어오기 전 화면으로 유지
  function swapActivity(next) {
    if (!next) return;
    attemptLeave(function () {
      history.replaceState({ mdbDepth: depth() }, "", "#/activity/" + next.id);
      render();
    });
  }
  function zoomImage(src, alt) {
    dlg.innerHTML = '<form method="dialog" class="zoom-inner"><img src="' + esc(src) + '" alt="' + esc(alt) + '">' +
      '<button class="btn btn-ghost" value="close">닫기</button></form>';
    dlg.classList.add("dlg-zoom");
    dlg.setAttribute("aria-label", alt);
    var done = function () { dlg.classList.remove("dlg-zoom"); dlg.removeAttribute("aria-label"); dlg.removeEventListener("close", done); };
    dlg.addEventListener("close", done);
    dlg.showModal();
  }

  // ---------- 라우터 (해시 방식: GitHub Pages 새로고침 404 방지) ----------
  var REDIRECT = {};
  function redirect(path) { REDIRECT.to = path; return null; }

  function parse() {
    var h = location.hash.replace(/^#/, "") || "/";
    var parts = h.split("?")[0].split("/").filter(Boolean);
    var name = parts[0] || "home";
    return { name: screens[name] ? name : "home", params: parts.slice(1), path: h };
  }

  function depth() { return (history.state && history.state.mdbDepth) || 0; }

  function go(path, replace) {
    attemptLeave(function () {
      var d = depth();
      if (replace) history.replaceState({ mdbDepth: d }, "", "#" + path);
      else history.pushState({ mdbDepth: d + 1 }, "", "#" + path);
      render();
    });
  }

  var current = null;
  var app = document.getElementById("app");
  // ---------- 7단계: 방문 통계 동의 (허용 전에는 GA4를 불러오지 않음) ----------
  var GA = window.MDB_ANALYTICS || { enabled: function () { return false; }, choice: function () { return null; }, track: function () {}, grant: function () {}, deny: function () {} };
  var lastActivity = null;
  // 화면 이름만 보냄. 활동 화면은 카테고리와 콘텐츠 번호만 (마음·시간·기록 번호는 보내지 않음)
  function trackScreen(r) {
    GA.track("page_view", { screen: r.name });
    if (r.name === "activity") {
      var c = contentById(r.params[0]);
      if (c && c.id !== lastActivity) GA.track("activity_start", { category: c.category, content_id: c.id });
      lastActivity = c ? c.id : null;
    } else if (r.name !== "end") lastActivity = null;
  }
  function webPage() { return location.protocol === "https:" || location.protocol === "http:"; }
  function consentLabel() {
    var c = GA.choice();
    return c === "granted" ? "지금은 허용했어요" : c === "denied" ? "지금은 거부했어요" : "아직 고르지 않았어요";
  }
  function showConsentBanner() {
    if (!GA.enabled() || !webPage() || GA.choice() || document.getElementById("consent")) return;
    var b = document.createElement("section");
    b.id = "consent"; b.className = "consent";
    b.setAttribute("aria-labelledby", "consentTitle");
    b.innerHTML =
      '<h2 class="consent-title" id="consentTitle">방문 통계를 수집해도 될까요?</h2>' +
      '<p class="consent-body">멍다방을 더 좋게 만들기 위해, 어떤 화면과 메뉴가 많이 쓰이는지만 Google 애널리틱스로 살펴봐요. 고른 마음과 기록 내용은 보내지 않아요.</p>' +
      '<p class="consent-body">거부해도 모든 기능을 똑같이 쓸 수 있고, 환경 설정에서 언제든 바꿀 수 있어요. <button class="text-link" type="button" data-go="/privacy">개인정보처리방침 보기</button></p>' +
      '<div class="btn-row"><button class="btn btn-ghost" type="button" data-action="consent-deny">거부</button>' +
      '<button class="btn btn-ghost" type="button" data-action="consent-allow">허용</button></div>';
    app.appendChild(b);
    app.classList.add("has-consent");
    fitConsent();
  }
  function fitConsent() {
    var b = document.getElementById("consent");
    app.style.setProperty("--consent-h", b ? b.offsetHeight + 16 + "px" : "0px");
  }
  window.addEventListener("resize", fitConsent);
  function decideConsent(allow) {
    if (allow) GA.grant(); else GA.deny();
    var b = document.getElementById("consent");
    var hadFocus = b && b.contains(document.activeElement);
    if (b) b.remove();
    app.classList.remove("has-consent"); fitConsent();
    if (hadFocus) document.getElementById("main").focus({ preventScroll: true });
    if (allow) trackScreen(parse());
    toast(allow ? "방문 통계를 허용했어요. 환경 설정에서 바꿀 수 있어요." : "방문 통계를 거부했어요. 환경 설정에서 바꿀 수 있어요.");
    if (parse().name === "settings") render();
  }
  function askConsent() {
    var c = GA.choice();
    ask({
      title: "방문 통계를 수집해도 될까요?",
      body: [
        "어떤 화면과 메뉴가 많이 쓰이는지만 Google 애널리틱스로 살펴봐요. 고른 마음과 기록 내용은 보내지 않아요.",
        "지금 상태: " + (c === "granted" ? "허용" : c === "denied" ? "거부" : "아직 고르지 않음")
      ],
      buttons: [{ label: "거부", value: "deny" }, { label: "허용", value: "allow" }] // 거부·허용 같은 강조(PO 결정)
    }).then(function (v) {
      if (v === "allow" || v === "deny") decideConsent(v === "allow");
    });
  }

  var view = document.getElementById("view");
  var backBtn = document.getElementById("backBtn");
  var myBtn = document.getElementById("myBtn");

  function render() {
    var r = parse();
    REDIRECT.to = null;
    draft = null;
    var s = screens[r.name](r.params);
    if (!s) { go(REDIRECT.to || "/", true); return; }
    // 화면을 떠나면 타이머·소리를 멈춤 (명세: 다른 화면 종료 시 정지)
    if (timer) { timer.destroy(); timer = null; }
    if (activityCleanup) { activityCleanup(); activityCleanup = null; }
    current = s;
    current.hash = location.hash;
    current.depth = depth();

    view.classList.remove("view"); void view.offsetWidth; view.classList.add("view");
    view.innerHTML = s.html;
    if (s.mount) s.mount();

    backBtn.hidden = !s.back;
    myBtn.hidden = !!s.hideMy;
    app.classList.toggle("no-tabs", !!s.hideTabs);
    document.querySelectorAll(".tab").forEach(function (t) {
      if (t.dataset.tab === s.tab) t.setAttribute("aria-current", "page"); else t.removeAttribute("aria-current");
    });

    var h1 = view.querySelector("h1");
    document.title = (h1 && r.name !== "home" ? h1.textContent + " · " : "") + "멍다방";
    window.scrollTo(0, 0);
    if (h1 && rendered) h1.focus({ preventScroll: true });
    rendered = true;
    trackScreen(r);
  }
  var rendered = false;

  // 뒤로가기: 앱 안에서 들어온 경로가 있으면 실제 진입 화면으로, 없으면(새로고침·직접 접속) 상위 화면으로
  function back() {
    attemptLeave(function () {
      if (depth() > 0) history.back();
      else if (current && current.back) { var d = depth(); history.replaceState({ mdbDepth: d }, "", "#" + current.back); render(); }
    });
  }

  // 브라우저 뒤로가기도 작성 중이면 먼저 확인
  function onPop() {
    if (isDirty() && current) {
      var keep = { hash: current.hash, depth: current.depth };
      history.pushState({ mdbDepth: keep.depth }, "", keep.hash); // 일단 원래 화면 유지
      attemptLeave(function () { history.back(); });
      return;
    }
    render();
  }
  window.addEventListener("beforeunload", function (e) {
    if (isDirty()) { e.preventDefault(); e.returnValue = ""; }
  });

  // ---------- 이벤트 ----------
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-go],[data-action],[data-tab]");
    if (!el) return;
    if (el.dataset.tab) {
      var target = { home: "/", menu: "/menu", my: "/my" }[el.dataset.tab];
      if (parse().path !== target) go(target);
      return;
    }
    if (el.dataset.go) {
      activityCtx = el.dataset.from === "rec" ? { minutes: sel.min } : null;
      go(el.dataset.go, !!el.dataset.replace); return;
    }
    var a = el.dataset.action;
    if (a === "mood") {
      sel.mood = parseInt(el.dataset.mood, 10); sel.min = null;
      go("/time");
    } else if (a === "minutes") {
      sel.min = parseInt(el.dataset.min, 10);
      go("/recommend");
    } else if (a === "learn-lang") {
      var first = byCat("배움").filter(function (x) { return x.detail.lang === el.dataset.lang; })[0];
      if (first) swapActivity(first);
    } else if (a === "learn-next" || a === "art-next") {
      var cur = contentById(el.dataset.id);
      var list = cur.category === "배움" ? byCat("배움").filter(function (x) { return x.detail.lang === cur.detail.lang; }) : byCat("미술");
      swapActivity(nextIn(list, cur));
    } else if (a === "daily-skip") {
      var cur2 = contentById(el.dataset.id);
      var others = byCat(cur2.category).filter(function (x) { return x.id !== cur2.id; });
      if (others.length) swapActivity(others[Math.floor(Math.random() * others.length)]);
    } else if (a === "art-zoom") {
      var img = el.querySelector("img");
      zoomImage(img.getAttribute("src"), img.getAttribute("alt"));
    } else if (a === "genre") {
      el.setAttribute("aria-pressed", String(el.getAttribute("aria-pressed") !== "true"));
      if (!selectedGenres().length) setStatusMsg("장르를 하나 이상 골라주세요.");
      else if (player && player.current && selectedGenres().indexOf(player.current.detail.genre) < 0) loadTrack(pickTrack(), player.playing);
      else setStatusMsg("");
    } else if (a === "genre-all") {
      view.querySelectorAll(".genre[data-genre]:not([disabled])").forEach(function (b) { b.setAttribute("aria-pressed", "true"); });
      setStatusMsg("");
      if (player && !player.current) loadTrack(pickTrack(), false);
    } else if (a === "music-play" || a === "sound-play") {
      if (!player) return;
      if (player.playing) { stopAudio(); if (timer && timer.state === "running") timer.pause(); }
      else if (player.kind === "music" && !player.current) { loadTrack(pickTrack(), true); }
      else playAudio();
    } else if (a === "music-skip") {
      if (player) { player.fails = 0; loadTrack(pickTrack(player.current && player.current.id), player.playing); }
    } else if (a === "random") {
      activityCtx = null;
      var rnd = RECO.randomActive(ALL);
      if (rnd) go("/activity/" + rnd.id);
    } else if (a === "cat") {
      activityCtx = null;
      GA.track("category_select", { category: el.dataset.cat });
      var pick = RECO.randomInCategory(ALL, el.dataset.cat);
      if (pick) go("/activity/" + pick.id);
      else toast("이 메뉴는 콘텐츠를 준비하고 있어요.");
    } else if (a === "reroll") {
      GA.track("recommendation_refresh");
      reroll(el);
    } else if (a === "set-min") {
      if (!timer || timer.state === "running") return;
      view.querySelectorAll('[data-action="set-min"]').forEach(function (b) { b.setAttribute("aria-pressed", String(b === el)); });
      timer.setMinutes(parseInt(el.dataset.min, 10));
      say(el.dataset.min + "분으로 바꿨어요.");
    } else if (a === "timer") {
      if (!timer) return;
      Timer.unlockSound(); // 사용자가 누른 순간에 소리 권한 확보 (자동 재생 제한 대응)
      if (timer.state === "running") { timer.pause(); say("타이머를 멈췄어요."); }
      else { timer.start(); say(timer.state === "running" ? "타이머를 시작했어요." : ""); }
    } else if (a === "mute") {
      muted = !muted; drawMute();
    } else if (a === "finish") {
      var fin = lastActivity && contentById(lastActivity);
      if (fin) GA.track("activity_end", { category: fin.category, content_id: fin.id });
      // 성공·실패 평가 없이 언제든 종료. 종료 화면이 활동 화면을 대신하므로 뒤로가기는 활동 진입 전 화면으로
      go("/end", true);
    } else if (a === "open-note") {
      noteSel = el.dataset.id; go("/note");
    } else if (a === "edit-note") {
      startEdit();
    } else if (a === "cancel-edit") {
      attemptLeave(function () { render(); });
    } else if (a === "save-edit") {
      if (draft) draft.save();
    } else if (a === "delete-note") {
      deleteNote();
    } else if (a === "export") {
      exportNotes();
    } else if (a === "import") {
      var f = document.getElementById("importFile"); f.value = ""; f.click();
    } else if (a === "clear-all") {
      clearAllNotes();
    } else if (a === "consent") {
      askConsent();
    } else if (a === "consent-allow" || a === "consent-deny") {
      decideConsent(a === "consent-allow");
    }
  });
  document.addEventListener("input", function (e) {
    if (e.target.id === "vol" && player) player.audio.volume = Math.max(0, Math.min(1, e.target.value / 100));
  });
  document.addEventListener("change", function (e) {
    if (e.target.id === "importFile") importNotes(e.target.files[0]);
  });
  backBtn.addEventListener("click", back);
  myBtn.addEventListener("click", function () { if (parse().name !== "my") go("/my"); });
  window.addEventListener("popstate", onPop);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && current && current.back && !document.querySelector("dialog[open]")) {
      // 같은 Esc 입력이 방금 연 확인창을 곧바로 닫지 않도록 기본 동작을 막고 다음 순간에 처리
      e.preventDefault();
      setTimeout(back, 0);
    }
  });

  // 아이콘 채우기
  backBtn.innerHTML = icon("chevron-left");
  myBtn.innerHTML = icon("heart");
  document.querySelectorAll(".tab").forEach(function (t) {
    var map = { home: ["house", "홈"], menu: ["layout-grid", "전체 메뉴"], my: ["heart", "나의 다방"] }[t.dataset.tab];
    t.innerHTML = icon(map[0]) + "<span>" + map[1] + "</span>";
  });

  if (!history.state) history.replaceState({ mdbDepth: 0 }, "", location.hash || "#/");
  render();
  showConsentBanner();
})();
