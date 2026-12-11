/*
 * 멍다방 개인 기록 저장소 (명세 v1.1 6장)
 * - 이 브라우저의 LocalStorage 에만 저장. 서버·주소·로그·분석으로 보내지 않음.
 * - 키: meongdabang.notes.v1 (앱 전용). 전체 삭제도 이 키만 지움.
 * - 기록: { id, type: "mood"|"discovery", answers{today,thanks,mind} 또는 text, createdAt, updatedAt }
 * - 저장은 "새 목록 쓰기 → 다시 읽어 확인" 이 성공했을 때만 성공으로 본다.
 *   실패하면 기존 데이터는 그대로 두고, 호출한 화면이 입력값을 지우지 않는다.
 */
(function () {
  "use strict";

  var KEY = "meongdabang.notes.v1";
  var TYPES = { mood: 1, discovery: 1 };
  var ANSWER_KEYS = ["today", "thanks", "mind"];
  var MAX_LEN = 2000;          // 입력칸 하나의 최대 글자 수
  var MAX_IMPORT_BYTES = 5 * 1024 * 1024;

  function uuid() {
    if (window.crypto && crypto.randomUUID) {
      try { return crypto.randomUUID(); } catch (e) { /* 아래 방식으로 */ }
    }
    var b = new Uint8Array(16);
    crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    var h = Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join("");
    return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
  }

  function storage() {
    try { return window.localStorage; } catch (e) { return null; }
  }

  function isDate(s) { return typeof s === "string" && s.length >= 10 && !isNaN(Date.parse(s)); }
  function str(s) { return typeof s === "string"; }
  function blank(s) { return !str(s) || s.trim() === ""; }

  /** 기록 한 건이 올바른 모양인지 검사. 문제 있으면 이유 문자열, 없으면 null */
  function invalidReason(n) {
    if (!n || typeof n !== "object" || Array.isArray(n)) return "형식";
    if (!str(n.id) || !n.id.trim() || n.id.length > 100) return "id";
    if (!TYPES[n.type]) return "type";
    if (!isDate(n.createdAt) || !isDate(n.updatedAt)) return "date";
    if (n.type === "mood") {
      if (!n.answers || typeof n.answers !== "object") return "answers";
      for (var i = 0; i < ANSWER_KEYS.length; i++) {
        var v = n.answers[ANSWER_KEYS[i]];
        if (!str(v) || v.length > MAX_LEN) return "answers";
      }
      if (isEmptyContent(n)) return "empty";
    } else {
      if (!str(n.text) || n.text.length > MAX_LEN) return "text";
      if (isEmptyContent(n)) return "empty";
    }
    return null;
  }

  function isEmptyContent(n) {
    if (n.type === "mood") return ANSWER_KEYS.every(function (k) { return blank(n.answers && n.answers[k]); });
    return blank(n.text);
  }

  // 저장소에 들어갈 깨끗한 모양으로 (모르는 필드는 버림)
  function clean(n) {
    var o = { id: n.id, type: n.type, createdAt: n.createdAt, updatedAt: n.updatedAt };
    if (n.type === "mood") o.answers = { today: n.answers.today, thanks: n.answers.thanks, mind: n.answers.mind };
    else o.text = n.text;
    return o;
  }

  // 원래 ID와 내용으로 정해지는 UUID 모양의 ID (같은 입력이면 항상 같은 값)
  function derivedId(n) {
    var src = n.id + "\u0000" + n.type + "\u0000" + n.createdAt + "\u0000" +
      (n.type === "mood" ? ANSWER_KEYS.map(function (k) { return n.answers[k]; }).join("\u0000") : n.text);
    var h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
    for (var i = 0; i < src.length; i++) {
      var k = src.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067); h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213); h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067); h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
    h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213); h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
    var hex = [h1 ^ h2 ^ h3 ^ h4, h2 ^ h1, h3 ^ h1, h4 ^ h1].map(function (x) { return ("00000000" + (x >>> 0).toString(16)).slice(-8); }).join("");
    return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-4" + hex.slice(13, 16) + "-" + ((parseInt(hex[16], 16) & 3) | 8).toString(16) + hex.slice(17, 20) + "-" + hex.slice(20, 32);
  }

  function sameContent(a, b) {
    if (a.type !== b.type) return false;
    if (a.type === "mood") return ANSWER_KEYS.every(function (k) { return a.answers[k] === b.answers[k]; });
    return a.text === b.text;
  }

  /** @returns {{ok:boolean, notes:object[], error?:string}} */
  function readAll() {
    var s = storage();
    if (!s) return { ok: false, notes: [], error: "unavailable" };
    var raw;
    try { raw = s.getItem(KEY); } catch (e) { return { ok: false, notes: [], error: "unavailable" }; }
    if (raw === null) return { ok: true, notes: [] };
    try {
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return { ok: false, notes: [], error: "corrupt" };
      return { ok: true, notes: arr.filter(function (n) { return invalidReason(n) === null; }).map(clean) };
    } catch (e) {
      return { ok: false, notes: [], error: "corrupt" };
    }
  }

  function writeAll(notes) {
    var s = storage();
    if (!s) return false;
    var json = JSON.stringify(notes.map(clean));
    try {
      s.setItem(KEY, json);
      return s.getItem(KEY) === json; // 다시 읽어 확인한 뒤에만 성공
    } catch (e) {
      return false; // 용량 초과, 저장 차단 등
    }
  }

  function list(type) {
    var r = readAll();
    var notes = r.notes.filter(function (n) { return !type || n.type === type; });
    notes.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0; });
    return { ok: r.ok, notes: notes, error: r.error };
  }

  function get(id) {
    var r = readAll();
    for (var i = 0; i < r.notes.length; i++) if (r.notes[i].id === id) return r.notes[i];
    return null;
  }

  /** content: mood → {answers}, discovery → {text}. @returns {{ok, note?, error?}} */
  function add(type, content) {
    var now = new Date().toISOString();
    var n = { id: uuid(), type: type, createdAt: now, updatedAt: now };
    if (type === "mood") n.answers = { today: content.answers.today || "", thanks: content.answers.thanks || "", mind: content.answers.mind || "" };
    else n.text = content.text || "";
    if (isEmptyContent(n)) return { ok: false, error: "empty" };
    if (invalidReason(n)) return { ok: false, error: "invalid" };
    var r = readAll();
    if (!r.ok && r.error !== "corrupt") return { ok: false, error: "save" };
    if (!r.ok) return { ok: false, error: "save" }; // 저장된 데이터가 깨져 있으면 덮어쓰지 않음
    var notes = r.notes.concat([n]);
    return writeAll(notes) ? { ok: true, note: n } : { ok: false, error: "save" };
  }

  function update(id, content) {
    var r = readAll();
    if (!r.ok) return { ok: false, error: "save" };
    var found = null;
    var notes = r.notes.map(function (n) {
      if (n.id !== id) return n;
      var u = clean(n);
      if (u.type === "mood") u.answers = { today: content.answers.today || "", thanks: content.answers.thanks || "", mind: content.answers.mind || "" };
      else u.text = content.text || "";
      u.updatedAt = new Date().toISOString();
      found = u;
      return u;
    });
    if (!found) return { ok: false, error: "missing" };
    if (isEmptyContent(found)) return { ok: false, error: "empty" };
    if (invalidReason(found)) return { ok: false, error: "invalid" };
    return writeAll(notes) ? { ok: true, note: found } : { ok: false, error: "save" };
  }

  function remove(id) {
    var r = readAll();
    if (!r.ok) return { ok: false, error: "save" };
    var notes = r.notes.filter(function (n) { return n.id !== id; });
    if (notes.length === r.notes.length) return { ok: false, error: "missing" };
    return writeAll(notes) ? { ok: true } : { ok: false, error: "save" };
  }

  /** 전체 기록 삭제: 앱 기록 키 하나만 지움 */
  function clearAll() {
    var s = storage();
    if (!s) return { ok: false, error: "save" };
    try {
      s.removeItem(KEY);
      return s.getItem(KEY) === null ? { ok: true } : { ok: false, error: "save" };
    } catch (e) { return { ok: false, error: "save" }; }
  }

  // ---------- 백업 ----------
  function exportData() {
    var r = readAll();
    if (!r.ok) return { ok: false, error: r.error };
    return { ok: true, count: r.notes.length, data: { schemaVersion: 1, exportedAt: new Date().toISOString(), notes: r.notes } };
  }

  /**
   * 백업 파일 내용 검사 + 합치기 계획 (아직 저장하지 않음)
   * @returns {{ok:boolean, error?:string, plan?:{add:object[], skip:number, renamed:number, total:number}}}
   */
  function planImport(text, byteSize) {
    if (byteSize > MAX_IMPORT_BYTES) return { ok: false, error: "size" };
    var data;
    try { data = JSON.parse(text); } catch (e) { return { ok: false, error: "format" }; }
    if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, error: "format" };
    if (data.schemaVersion !== 1) return { ok: false, error: "version" };
    if (!isDate(data.exportedAt) || !Array.isArray(data.notes)) return { ok: false, error: "format" };
    var seen = {};
    for (var i = 0; i < data.notes.length; i++) {
      var n = data.notes[i];
      if (invalidReason(n)) return { ok: false, error: "field" };
      if (seen[n.id]) return { ok: false, error: "dupid" };
      seen[n.id] = 1;
    }
    var cur = readAll();
    if (!cur.ok) return { ok: false, error: "read" };
    var byId = {};
    cur.notes.forEach(function (n) { byId[n.id] = n; });
    var add = [], skip = 0, renamed = 0, planned = {};
    data.notes.forEach(function (raw) {
      var n = clean(raw);
      var ex = byId[n.id];
      if (!ex) { add.push(n); return; }
      if (sameContent(ex, n)) { skip++; return; }        // 같은 ID·같은 내용: 중복이라 건너뜀
      // 같은 ID·다른 내용: 둘 다 보존. 새 ID는 "원래 ID + 내용"으로 항상 같게 만들어서,
      // 같은 파일을 다시 불러오면 이미 보존된 사본과 같은 ID·같은 내용이 되어 건너뛰게 함 (반복 복원 중복 방지)
      var copy = clean(n); copy.id = derivedId(n);
      var exCopy = byId[copy.id];
      if (exCopy && sameContent(exCopy, copy)) { skip++; return; }
      if (exCopy || planned[copy.id]) copy.id = uuid();  // 극히 드문 충돌 시 임의 ID
      planned[copy.id] = 1; add.push(copy); renamed++;
    });
    return { ok: true, plan: { add: add, skip: skip, renamed: renamed, total: data.notes.length } };
  }

  function applyImport(plan) {
    var cur = readAll();
    if (!cur.ok) return { ok: false, error: "save" };
    if (!plan.add.length) return { ok: true, added: 0 };
    return writeAll(cur.notes.concat(plan.add)) ? { ok: true, added: plan.add.length } : { ok: false, error: "save" };
  }

  window.MDB_STORE = {
    KEY: KEY, MAX_LEN: MAX_LEN,
    list: list, get: get, add: add, update: update, remove: remove, clearAll: clearAll,
    exportData: exportData, planImport: planImport, applyImport: applyImport,
    isEmptyContent: isEmptyContent
  };
})();
