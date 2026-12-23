/* Casino: the chips you play with in the casino games on this phone (never real money).
   Everybody starts with 1000; when you run out, one free top-up a day. Casino.get(), set(n), add(n), take(n),
   canRefill(), refill(). The balance follows the profile name, so each person on a shared phone has their own. */
(function () {
  "use strict";
  const START = 1000, LOW = 50;
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const who = () => { const y = load("juegos-yo"); return y && y.name ? String(y.name).toLowerCase().trim() : "-"; };
  const key = () => "casino-fichas:" + who(), dkey = () => "casino-recarga:" + who();
  const today = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  function get() { let v = load(key()); if (typeof v !== "number" || !isFinite(v)) { v = START; save(key(), v); } return v; }
  function set(v) { save(key(), Math.max(0, Math.floor(v))); document.dispatchEvent(new CustomEvent("casino")); }
  const add = (n) => set(get() + n);
  function take(n) { const v = get(); if (n > v) return false; set(v - n); return true; }
  const canRefill = () => get() < LOW && load(dkey()) !== today();
  function refill() { if (!canRefill()) return false; set(get() + START); save(dkey(), today()); return true; }
  const fmt = (n) => Math.floor(n).toLocaleString("es-CL");
  window.Casino = { get, set, add, take, canRefill, refill, START, LOW, fmt };
})();
