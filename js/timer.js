/*
 * 멍다방 타이머 (명세 v1.1 5장)
 * - 실제 종료 예정 시각과 현재 시각의 차이로 남은 시간을 계산 (화면을 떠났다 와도 정확)
 * - 일시정지 시 남은 시간 저장, 재개 시 종료 시각을 다시 계산
 * - 0초에서 종료 알림 한 번만 (음소거 가능), 다른 화면으로 자동 이동하지 않음
 */
(function () {
  "use strict";

  function Timer(minutes, onTick, onDone) {
    this.onTick = onTick;
    this.onDone = onDone;
    this.setMinutes(minutes);
    this._iv = null;
    this._vis = this._sync.bind(this);
  }

  Timer.prototype.setMinutes = function (minutes) {
    this.stopInterval();
    this.totalMs = minutes * 60000;
    this.remainingMs = this.totalMs;
    this.endAt = null;
    this.state = "idle"; // idle | running | paused | done
    this.notified = false;
    this._emit();
  };

  Timer.prototype.start = function () {
    if (this.state === "running" || this.state === "done") return;
    this.endAt = Date.now() + this.remainingMs;
    this.state = "running";
    this._iv = setInterval(this._sync.bind(this), 250);
    document.addEventListener("visibilitychange", this._vis);
    this._sync();
  };

  Timer.prototype.pause = function () {
    if (this.state !== "running") return;
    this.remainingMs = Math.max(0, this.endAt - Date.now());
    this.endAt = null;
    this.state = "paused";
    this.stopInterval();
    this._emit();
  };

  Timer.prototype.stopInterval = function () {
    if (this._iv) clearInterval(this._iv);
    this._iv = null;
    document.removeEventListener("visibilitychange", this._vis);
  };

  Timer.prototype.destroy = function () {
    this.stopInterval();
    this.onTick = this.onDone = null;
  };

  Timer.prototype._sync = function () {
    if (this.state !== "running") return;
    this.remainingMs = Math.max(0, this.endAt - Date.now());
    if (this.remainingMs <= 0) {
      this.state = "done";
      this.stopInterval();
      this._emit();
      if (!this.notified) {
        this.notified = true; // 종료 알림은 한 번만
        if (this.onDone) this.onDone();
      }
      return;
    }
    this._emit();
  };

  Timer.prototype._emit = function () {
    if (this.onTick) this.onTick(this);
  };

  Timer.format = function (ms) {
    var s = Math.ceil(ms / 1000);
    var m = Math.floor(s / 60);
    s = s % 60;
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  };

  // 짧은 종료 알림음: 음원 파일 없이 브라우저에서 직접 만든 소리 (저작권 문제 없음)
  var ctx = null;
  Timer.unlockSound = function () {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!ctx) ctx = new AC();
      if (ctx.state === "suspended") ctx.resume();
    } catch (e) { /* 소리를 못 내는 환경은 화면 안내로 대신 */ }
  };
  Timer.chime = function () {
    try {
      if (!ctx) return false;
      var t = ctx.currentTime;
      [0, 0.28].forEach(function (offset, i) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = i === 0 ? 880 : 660;
        g.gain.setValueAtTime(0.0001, t + offset);
        g.gain.exponentialRampToValueAtTime(0.18, t + offset + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.6);
        o.connect(g); g.connect(ctx.destination);
        o.start(t + offset); o.stop(t + offset + 0.65);
      });
      return true;
    } catch (e) { return false; }
  };

  window.MDB_Timer = Timer;
})();
