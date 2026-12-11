/*
 * 멍다방 추천 규칙 (명세 v1.1 5장)
 * - 현재 감정과 선택 시간만 사용한다. 과거 선택·취향은 저장하거나 쓰지 않는다.
 * - 후보: 활성 + 권리 확인 + durationMinutes <= 선택 시간
 * - 카테고리별 가중 무작위 추출로 서로 다른 카테고리 최대 3개, 각 카테고리에서 콘텐츠 1개
 * - 가중치 1인 카테고리도 제외하지 않는다
 * - 직전 추천 ID는 후보가 충분할 때만 제외한다
 * - 후보가 부족하면 가능한 수만 돌려준다 (시간 초과 콘텐츠로 채우지 않음)
 */
(function () {
  "use strict";

  function eligible(content) {
    return content.filter(function (c) { return c.active === true && c.rightsVerified === true; });
  }

  function groupByCategory(list) {
    var g = {};
    list.forEach(function (c) { (g[c.category] = g[c.category] || []).push(c); });
    return g;
  }

  function pickWeighted(items, weightOf, rand) {
    var total = 0;
    items.forEach(function (it) { total += weightOf(it); });
    var r = rand() * total;
    for (var i = 0; i < items.length; i++) {
      r -= weightOf(items[i]);
      if (r < 0) return i;
    }
    return items.length - 1;
  }

  /**
   * @param {object} opts { resources, content, mood(0~3), minutes, excludeIds?: string[], rand?: fn }
   * @returns {object[]} 최대 3개 콘텐츠
   */
  function recommend(opts) {
    var R = opts.resources;
    var rand = opts.rand || Math.random;
    var pool = eligible(opts.content).filter(function (c) { return c.durationMinutes <= opts.minutes; });
    var want = 3;

    // 직전 추천 제외: 제외한 뒤에도 서로 다른 카테고리 3개를 채울 수 있을 때만 적용
    var exclude = {};
    (opts.excludeIds || []).forEach(function (id) { exclude[id] = 1; });
    var withoutPrev = pool.filter(function (c) { return !exclude[c.id]; });
    var prevCats = Object.keys(groupByCategory(withoutPrev)).length;
    var allCats = Object.keys(groupByCategory(pool)).length;
    if (prevCats >= Math.min(want, allCats) && withoutPrev.length > 0) pool = withoutPrev;

    var groups = groupByCategory(pool);
    var cats = R.categories.filter(function (c) { return groups[c.name]; });
    var picks = [];
    while (picks.length < want && cats.length) {
      var idx = pickWeighted(cats, function (c) { return Math.max(1, c.weights[opts.mood] || 1); }, rand);
      var cat = cats.splice(idx, 1)[0];
      var options = groups[cat.name];
      picks.push(options[Math.floor(rand() * options.length)]);
    }
    return picks;
  }

  // 오늘의 메뉴: 현지 날짜 기반 결정적 선택 (같은 날에는 같은 콘텐츠)
  function todaysMenu(content, date) {
    var list = eligible(content);
    if (!list.length) return null;
    var d = date || new Date();
    var key = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
    var h = 0;
    for (var i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    // 콘텐츠 순서가 바뀌어도 결과가 흔들리지 않도록 ID로 정렬 후 선택
    list = list.slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
    return list[h % list.length];
  }

  function randomActive(content, rand) {
    var list = eligible(content);
    if (!list.length) return null;
    return list[Math.floor((rand || Math.random)() * list.length)];
  }

  function randomInCategory(content, categoryName, rand) {
    var list = eligible(content).filter(function (c) { return c.category === categoryName; });
    if (!list.length) return null;
    return list[Math.floor((rand || Math.random)() * list.length)];
  }

  window.MDB_RECOMMEND = {
    eligible: eligible, recommend: recommend, todaysMenu: todaysMenu,
    randomActive: randomActive, randomInCategory: randomInCategory
  };
})();
