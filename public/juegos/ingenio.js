// Shared bits for the one-player Ingenio games: notices, confetti, the level picker and the clock.
window.I = (() => {
  const $ = (s) => document.querySelector(s);
  let toastT;
  function toast(m) { const t = $("#toast"); if (!t) return; t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2200); }
  function confetti() {
    const colors = ["#ffcf3f", "#d22f3a", "#2f6fb5", "#3c9a3a", "#fff"];
    for (let i = 0; i < 80; i++) {
      const e = document.createElement("div"); e.className = "confetti";
      e.style.left = Math.random() * 100 + "vw"; e.style.background = colors[i % colors.length];
      e.style.animationDuration = 1.8 + Math.random() * 1.8 + "s"; e.style.animationDelay = Math.random() * 0.6 + "s";
      document.body.appendChild(e); setTimeout(() => e.remove(), 4500);
    }
  }
  const rnd = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // groups: [{ key, label, cols, options: [{ id, name }], value }]; returns the picked values to onGo
  function sheet({ head, groups, go, onGo, cancel, note }) {
    const el = document.createElement("div"); el.className = "sheet";
    const val = Object.fromEntries(groups.map((g) => [g.key, g.value]));
    const draw = () => {
      el.innerHTML = `<div class="in">${head}${groups.map((g) => `${g.label ? `<p>${g.label}</p>` : ""}<div class="opts" style="grid-template-columns:repeat(${g.cols || g.options.length},1fr)">${g.options.map((o) =>
        `<button class="btn ${o.id === val[g.key] ? "on" : ""}" data-g="${g.key}" data-v="${o.id}" style="${g.small ? "font-size:13px;padding:8px 6px;min-height:38px" : ""}">${o.name}</button>`).join("")}</div>`).join("")}
        ${note ? `<p>${note(val)}</p>` : ""}
        <button class="btn gold" id="go">${go}</button>${cancel ? `<button class="btn" id="cancel">${cancel}</button>` : ""}</div>`;
      el.querySelectorAll("[data-g]").forEach((b) => (b.onclick = () => { const g = groups.find((x) => x.key === b.dataset.g); const o = g.options.find((x) => String(x.id) === b.dataset.v); val[g.key] = o.id; draw(); }));
      el.querySelector("#go").onclick = () => { el.remove(); onGo(val); };
      const c = el.querySelector("#cancel"); if (c) c.onclick = () => el.remove();
    };
    document.body.appendChild(el); draw();
  }
  const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  (() => { const m = location.hash.match(/anfitrion=[A-Za-z0-9_-]{8,64}/), b = document.getElementById("back"); if (m && b) b.href = "../#" + m[0]; })();
  return { $, toast, confetti, rnd, shuffle, sheet, clock, store, load };
})();
