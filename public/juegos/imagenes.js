// Illustrations made here for the Rompecabezas and the Puzzle deslizante: layered SVG scenes, 900 x 1200 (portrait).
// Each scene draws the same every time (seeded), so a saved puzzle keeps its picture.
window.IMAGENES = (() => {
  const W = 900, H = 1200;
  const seeded = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const grad = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`;
  const rgrad = (id, stops, cx = 0.5, cy = 0.5, r = 0.5) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join("")}</radialGradient>`;
  // a mountain ridge: random walk between two heights, closed to the bottom
  function ridge(R, y0, amp, step, rough, to = H) {
    let y = y0, d = `M0 ${to} L0 ${y0}`;
    for (let x = 0; x <= W + step; x += step) { y += (R() - 0.5) * rough; y = Math.max(y0 - amp, Math.min(y0 + amp * 0.4, y)); d += ` L${x} ${y.toFixed(1)}`; }
    return d + ` L${W} ${to} Z`;
  }
  function peaks(R, base, n, hmin, hmax, snow) {
    let out = "";
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * (W / n) + (R() - 0.5) * 120, h = hmin + R() * (hmax - hmin), w = h * (1.1 + R() * 0.6);
      const top = base - h, l = cx - w / 2, r = cx + w / 2;
      out += `<path d="M${l} ${base} L${cx - w * 0.08} ${top + h * 0.06} L${cx} ${top} L${cx + w * 0.1} ${top + h * 0.08} L${r} ${base} Z" fill="url(#mt)"/>`;
      if (snow) out += `<path d="M${cx - w * 0.17} ${top + h * 0.3} L${cx - w * 0.08} ${top + h * 0.06} L${cx} ${top} L${cx + w * 0.1} ${top + h * 0.08} L${cx + w * 0.19} ${top + h * 0.32} L${cx + w * 0.07} ${top + h * 0.22} L${cx} ${top + h * 0.3} L${cx - w * 0.06} ${top + h * 0.2} Z" fill="#f4f7fb"/>`;
    }
    return out;
  }
  function stars(R, n, ymax) { let s = ""; for (let i = 0; i < n; i++) s += `<circle cx="${(R() * W).toFixed(0)}" cy="${(R() * ymax).toFixed(0)}" r="${(R() * 1.8 + 0.4).toFixed(1)}" fill="#fff" opacity="${(0.4 + R() * 0.6).toFixed(2)}"/>`; return s; }
  function pines(R, n, ybase, hmin, hmax, color, spread = 1) {
    let s = "";
    for (let i = 0; i < n; i++) {
      const x = R() * W, h = hmin + R() * (hmax - hmin), w = h * 0.36, y = ybase + R() * 60 * spread;
      s += `<path d="M${x} ${y - h} L${x + w / 2} ${y} L${x - w / 2} ${y} Z" fill="${color}"/><path d="M${x} ${y - h * 0.75} L${x + w * 0.62} ${y - h * 0.18} L${x - w * 0.62} ${y - h * 0.18} Z" fill="${color}"/>`;
    }
    return s;
  }
  const svg = (defs, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs}</defs>${body}</svg>`;

  const scenes = [
    { id: "cordillera", nombre: "Cordillera nevada", estilo: "naturaleza", draw(R) {
      return svg(grad("sky", [[0, "#5aa7e6"], [0.6, "#bfe0f7"], [1, "#f7e7c8"]]) + grad("mt", [[0, "#7a8aa8"], [1, "#4c5a78"]]) + grad("hill", [[0, "#6f9a4b"], [1, "#3d6b2c"]]) + grad("hill2", [[0, "#8fb85a"], [1, "#5a8a3a"]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>
        <circle cx="720" cy="190" r="70" fill="#fff6d8" opacity=".9"/>
        <ellipse cx="220" cy="230" rx="140" ry="28" fill="#fff" opacity=".7"/><ellipse cx="300" cy="215" rx="90" ry="30" fill="#fff" opacity=".7"/>
        ${peaks(R, 760, 4, 380, 560, true)}
        <path d="${ridge(R, 780, 90, 30, 60)}" fill="#5f7d8f" opacity=".85"/>
        <path d="${ridge(R, 860, 80, 25, 50)}" fill="url(#hill)"/>
        ${pines(R, 40, 900, 60, 130, "#2c5a2a")}
        <path d="${ridge(R, 1000, 50, 20, 30)}" fill="url(#hill2)"/>
        ${Array.from({ length: 60 }, () => `<circle cx="${(R() * W).toFixed(0)}" cy="${(1040 + R() * 150).toFixed(0)}" r="${(4 + R() * 5).toFixed(1)}" fill="${["#ffd84d", "#ffffff", "#e85d75", "#b98cf2"][Math.floor(R() * 4)]}"/>`).join("")}`);
    } },
    { id: "lago", nombre: "Lago del sur con volcán", estilo: "naturaleza", draw(R) {
      const vol = `<path d="M180 640 L400 300 L470 290 L700 640 Z" fill="url(#mt)"/><path d="M340 395 L400 300 L470 290 L535 400 L490 380 L460 410 L430 375 L395 405 Z" fill="#f4f7fb"/><path d="M420 290 q20 -60 -10 -110 q40 30 50 110 Z" fill="#fff" opacity=".5"/>`;
      return svg(grad("sky", [[0, "#ff9e6b"], [0.45, "#ffc58f"], [1, "#ffe9c4"]]) + grad("mt", [[0, "#6b5f7d"], [1, "#3e3a55"]]) + grad("lake", [[0, "#7fb3d8"], [1, "#2d5e86"]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>
        <circle cx="650" cy="350" r="60" fill="#fff3c4" opacity=".85"/>
        ${vol}
        <path d="${ridge(R, 620, 40, 30, 40, 660)}" fill="#3d5a3a"/>
        ${pines(R, 50, 650, 40, 80, "#22402a", 0.2)}
        <rect y="660" width="${W}" height="540" fill="url(#lake)"/>
        <g transform="translate(0 1320) scale(1 -1)" opacity=".35">${vol}</g>
        ${Array.from({ length: 30 }, (_, i) => `<rect x="${(R() * W).toFixed(0)}" y="${(680 + i * 17).toFixed(0)}" width="${(60 + R() * 160).toFixed(0)}" height="2" fill="#fff" opacity=".35"/>`).join("")}
        <path d="M0 1080 Q200 1040 420 1090 T900 1070 L900 1200 L0 1200 Z" fill="#2f4a2a"/>
        <path d="M560 1050 l90 0 l-20 18 l-55 0 Z" fill="#8a4a2b"/><path d="M600 1050 l0 -60 l30 55 Z" fill="#fff"/>`);
    } },
    { id: "desierto", nombre: "Desierto florido", estilo: "naturaleza", draw(R) {
      return svg(grad("sky", [[0, "#3f8fd8"], [1, "#cfe8f7"]]) + grad("mt", [[0, "#c9875a"], [1, "#9a5a3a"]]) + grad("sand", [[0, "#e8b977"], [1, "#c98b4f"]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>
        <circle cx="160" cy="180" r="80" fill="#fff8d0"/>
        ${peaks(R, 620, 5, 120, 240, false)}
        <path d="${ridge(R, 640, 40, 40, 30)}" fill="url(#sand)"/>
        ${Array.from({ length: 9 }, () => { const x = R() * W, y = 700 + R() * 120, h = 50 + R() * 70; return `<g fill="#3e7a3a"><rect x="${x - 7}" y="${y - h}" width="14" height="${h}" rx="7"/><rect x="${x - 26}" y="${y - h * 0.7}" width="10" height="${h * 0.35}" rx="5"/><rect x="${x + 16}" y="${y - h * 0.8}" width="10" height="${h * 0.4}" rx="5"/></g>`; }).join("")}
        ${Array.from({ length: 260 }, () => { const y = 760 + R() * 440, s = 3 + (y - 760) / 40 + R() * 3; return `<circle cx="${(R() * W).toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(1)}" fill="${["#e05aa6", "#f08ac0", "#b45ad8", "#ffd84d", "#ffffff"][Math.floor(R() * 5)]}" opacity=".95"/>`; }).join("")}`);
    } },
    { id: "bosque", nombre: "Bosque de araucarias", estilo: "naturaleza", draw(R) {
      const arauc = (x, y, h) => { let s = `<rect x="${x - 6}" y="${y - h}" width="12" height="${h}" fill="#5a3a22"/>`; for (let k = 0; k < 5; k++) { const yy = y - h + k * 18, w = 60 + k * 6; s += `<path d="M${x - w} ${yy + 16} Q${x} ${yy - 14} ${x + w} ${yy + 16}" fill="none" stroke="#2c5a2a" stroke-width="12" stroke-linecap="round"/>`; } return s; };
      return svg(grad("sky", [[0, "#9fd0e8"], [1, "#e8f4ea"]]) + grad("mt", [[0, "#8aa0b0"], [1, "#6a8090"]]) + grad("gr", [[0, "#6aa04a"], [1, "#3e6e2c"]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>
        ${peaks(R, 560, 3, 200, 300, true)}
        <path d="${ridge(R, 600, 40, 30, 30)}" fill="#7da07a" opacity=".8"/>
        ${pines(R, 60, 620, 50, 100, "#4a7a52")}
        <path d="${ridge(R, 760, 30, 30, 20)}" fill="url(#gr)"/>
        ${Array.from({ length: 5 }, (_, i) => arauc(90 + i * 180 + (R() - 0.5) * 60, 820 + R() * 40, 360 + R() * 160)).join("")}
        <path d="M0 1020 Q450 980 900 1030 L900 1200 L0 1200 Z" fill="#355e28"/>
        ${Array.from({ length: 80 }, () => `<path d="M${(R() * W).toFixed(0)} ${(1040 + R() * 150).toFixed(0)} l4 -16 l4 16" fill="#5a9a3a"/>`).join("")}`);
    } },
    { id: "playa", nombre: "Playa al atardecer", estilo: "naturaleza", draw(R) {
      return svg(grad("sky", [[0, "#3b2c6b"], [0.35, "#c2558a"], [0.62, "#ff9a5a"], [0.7, "#ffd08a"]]) + grad("sea", [[0, "#ff9a6a"], [0.25, "#7a5a9a"], [1, "#2a3a6a"]]) + grad("sand", [[0, "#f3d29a"], [1, "#d9a868"]]) + rgrad("sun", [[0, "#fff6c8"], [1, "#ffb060", 0]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>
        ${stars(R, 40, 260)}
        <circle cx="450" cy="700" r="260" fill="url(#sun)"/><circle cx="450" cy="700" r="90" fill="#fff0b8"/>
        <rect y="700" width="${W}" height="300" fill="url(#sea)"/>
        ${Array.from({ length: 26 }, (_, i) => `<rect x="${(450 - 40 - R() * 140 + i * 2).toFixed(0)}" y="${712 + i * 11}" width="${(80 + R() * 200).toFixed(0)}" height="3" fill="#ffe2a0" opacity="${(0.7 - i * 0.02).toFixed(2)}"/>`).join("")}
        <path d="M0 960 Q300 920 600 970 T900 950 L900 1200 L0 1200 Z" fill="url(#sand)"/>
        <path d="M0 955 Q300 915 600 965 T900 945" fill="none" stroke="#fff" stroke-width="6" opacity=".7"/>
        <path d="M120 1200 Q140 900 210 760" fill="none" stroke="#3a2a2a" stroke-width="22"/>
        ${[[-1, 0.2], [1, 0.1], [-0.7, -0.4], [0.8, -0.5], [0.1, -0.9]].map(([a, b]) => `<path d="M210 760 q${a * 110} ${b * 60 - 30} ${a * 190} ${b * 120 + 30}" fill="none" stroke="#2a2a2a" stroke-width="16" stroke-linecap="round"/>`).join("")}
        <path d="M640 1000 l60 -18 l60 18 Z" fill="#c2558a"/><rect x="698" y="982" width="4" height="60" fill="#3a2a2a"/>`);
    } },
    { id: "volcan", nombre: "Volcán bajo las estrellas", estilo: "naturaleza", draw(R) {
      return svg(grad("sky", [[0, "#0b0f2a"], [0.6, "#23305e"], [1, "#4a3a6a"]]) + grad("mt", [[0, "#2a2438"], [1, "#151222"]]) + rgrad("glow", [[0, "#ff7a3a"], [1, "#ff3a1a", 0]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>
        ${stars(R, 260, 700)}
        <path d="M0 400 Q450 250 900 380" fill="none" stroke="#c9d8ff" stroke-width="90" opacity=".08"/>
        <circle cx="720" cy="150" r="46" fill="#f2f0d8"/><circle cx="740" cy="140" r="42" fill="#0b0f2a"/>
        <circle cx="450" cy="470" r="240" fill="url(#glow)" opacity=".7"/>
        <path d="M80 1000 L390 470 L510 470 L820 1000 Z" fill="url(#mt)"/>
        <path d="M390 470 Q450 455 510 470 L480 520 Q450 500 420 520 Z" fill="#ff6a2a"/>
        <path d="M440 480 q-30 120 -10 240 q10 80 -20 160" fill="none" stroke="#ff8a3a" stroke-width="8" opacity=".9"/>
        <path d="M465 480 q40 140 10 260" fill="none" stroke="#ffb05a" stroke-width="5" opacity=".8"/>
        ${Array.from({ length: 14 }, () => `<circle cx="${(450 + (R() - 0.5) * 140).toFixed(0)}" cy="${(300 + R() * 160).toFixed(0)}" r="${(3 + R() * 4).toFixed(1)}" fill="#ffb05a"/>`).join("")}
        <path d="${ridge(R, 980, 40, 30, 30)}" fill="#0e0c18"/>
        ${pines(R, 40, 1000, 60, 120, "#07060e")}`);
    } },
    // ---- ciudades
    { id: "rascacielos", nombre: "Rascacielos de noche", estilo: "ciudad", draw(R) {
      let b = "";
      const row = (base, n, hmin, hmax, col, lit) => { for (let i = 0; i < n; i++) { const w = 60 + R() * 90, x = R() * (W - w), h = hmin + R() * (hmax - hmin); b += `<rect x="${x.toFixed(0)}" y="${(base - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="${col}"/>`; for (let wy = base - h + 14; wy < base - 10; wy += 22) for (let wx = x + 8; wx < x + w - 10; wx += 16) if (R() < lit) b += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="8" height="11" fill="${R() < 0.8 ? "#ffd98a" : "#9fd8ff"}" opacity="${(0.6 + R() * 0.4).toFixed(2)}"/>`; } };
      row(900, 16, 200, 420, "#1f2540", 0.25); row(980, 14, 260, 620, "#151a30", 0.35);
      const tower = `<path d="M420 980 L420 260 L450 180 L480 260 L480 980 Z" fill="#202a4a"/><rect x="447" y="80" width="6" height="110" fill="#c9d8ff"/><circle cx="450" cy="80" r="6" fill="#ff4a4a"/>`;
      return svg(grad("sky", [[0, "#0a0e24"], [0.7, "#2a2a5a"], [1, "#6a4a7a"]]) + grad("riv", [[0, "#2a2a4a"], [1, "#0a0e1e"]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>${stars(R, 80, 400)}
        <circle cx="160" cy="180" r="40" fill="#f2f0d8" opacity=".9"/>
        ${b}${tower}
        <rect y="980" width="${W}" height="220" fill="url(#riv)"/>
        ${Array.from({ length: 70 }, () => `<rect x="${(R() * W).toFixed(0)}" y="${(990 + R() * 200).toFixed(0)}" width="${(10 + R() * 50).toFixed(0)}" height="3" fill="${R() < 0.8 ? "#ffd98a" : "#9fd8ff"}" opacity="${(0.2 + R() * 0.4).toFixed(2)}"/>`).join("")}`);
    } },
    { id: "puerto", nombre: "Puerto con barcos", estilo: "ciudad", draw(R) {
      const boat = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-80 0 L80 0 L60 30 L-60 30 Z" fill="${c}"/><rect x="-40" y="-30" width="60" height="30" fill="#f4f4f4"/><rect x="-30" y="-24" width="10" height="10" fill="#9fd8ff"/><rect x="-14" y="-24" width="10" height="10" fill="#9fd8ff"/><rect x="2" y="-24" width="10" height="10" fill="#9fd8ff"/><rect x="0" y="-60" width="8" height="30" fill="#d22f3a"/></g>`;
      const crane = (x, c) => `<g fill="none" stroke="${c}" stroke-width="10"><path d="M${x} 760 L${x} 420 L${x + 220} 420 M${x} 470 L${x - 70} 470 M${x} 420 L${x + 40} 380 L${x + 220} 420"/><path d="M${x + 180} 420 L${x + 180} 600" stroke-width="4"/></g><rect x="${x + 160}" y="600" width="40" height="30" fill="${c}"/>`;
      return svg(grad("sky", [[0, "#6ab0e0"], [1, "#e8f2f8"]]) + grad("sea", [[0, "#2f7ab0"], [1, "#16446a"]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>
        <ellipse cx="650" cy="200" rx="160" ry="34" fill="#fff" opacity=".8"/>
        <path d="${ridge(R, 640, 120, 40, 80, 760)}" fill="#8a9a7a"/>
        ${Array.from({ length: 120 }, () => { const x = R() * W, y = 560 + R() * 190; return `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(14 + R() * 18).toFixed(0)}" height="${(12 + R() * 14).toFixed(0)}" fill="${["#ffd84d", "#e85d75", "#5ab0e0", "#7ad07a", "#ffffff", "#ff9a4a"][Math.floor(R() * 6)]}"/>`; }).join("")}
        ${crane(80, "#e8682a")}${crane(560, "#d22f3a")}
        <rect y="760" width="${W}" height="30" fill="#5a5a6a"/>
        ${Array.from({ length: 12 }, (_, i) => `<rect x="${40 + i * 70}" y="${730 - (i % 3) * 22}" width="64" height="22" fill="${["#d22f3a", "#2f6fb5", "#3c9a3a", "#ffcf3f"][i % 4]}"/>`).join("")}
        <rect y="790" width="${W}" height="410" fill="url(#sea)"/>
        ${boat(250, 900, 1.4, "#2a2a3a")}${boat(660, 1020, 1.1, "#d22f3a")}${boat(420, 1120, 0.8, "#2f6fb5")}
        ${Array.from({ length: 40 }, () => `<path d="M${(R() * W).toFixed(0)} ${(820 + R() * 380).toFixed(0)} q15 -8 30 0" fill="none" stroke="#fff" stroke-width="3" opacity=".5"/>`).join("")}
        <g fill="none" stroke="#fff" stroke-width="4"><path d="M700 300 q12 -12 24 0 q12 -12 24 0"/><path d="M620 340 q9 -9 18 0 q9 -9 18 0"/></g>`);
    } },
    { id: "cerros", nombre: "Cerros con casas de colores", estilo: "ciudad", draw(R) {
      let houses = "";
      for (let layer = 0; layer < 6; layer++) {
        const y0 = 420 + layer * 120;
        for (let x = -20; x < W; x += 70 + R() * 30) {
          const w = 60 + R() * 40, h = 60 + R() * 50, y = y0 + Math.sin((x + layer * 80) / 160) * 30 + R() * 20;
          const c = ["#e85d75", "#ffcf3f", "#5ab0e0", "#7ad07a", "#ff9a4a", "#b98cf2", "#f4f4f4", "#2f9a9a"][Math.floor(R() * 8)];
          houses += `<rect x="${x.toFixed(0)}" y="${(y - h).toFixed(0)}" width="${w.toFixed(0)}" height="${(h + 80).toFixed(0)}" fill="${c}"/><path d="M${(x - 6).toFixed(0)} ${(y - h).toFixed(0)} L${(x + w / 2).toFixed(0)} ${(y - h - 26).toFixed(0)} L${(x + w + 6).toFixed(0)} ${(y - h).toFixed(0)} Z" fill="#8a3a2a"/><rect x="${(x + 12).toFixed(0)}" y="${(y - h + 16).toFixed(0)}" width="14" height="18" fill="#2a3a5a"/><rect x="${(x + w - 26).toFixed(0)}" y="${(y - h + 16).toFixed(0)}" width="14" height="18" fill="#2a3a5a"/>`;
        }
      }
      return svg(grad("sky", [[0, "#5ab0e8"], [1, "#d8eef8"]]) + grad("sea", [[0, "#3a8ac0"], [1, "#1a4a7a"]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>
        <circle cx="740" cy="150" r="60" fill="#fff6d0"/>
        <path d="M0 420 Q250 300 500 360 T900 320 L900 1200 L0 1200 Z" fill="#7a8a5a"/>
        ${houses}
        <path d="M600 520 L640 1100" stroke="#5a5a6a" stroke-width="14"/><rect x="590" y="500" width="70" height="40" fill="#ffcf3f" stroke="#5a5a6a" stroke-width="4"/>
        <rect y="1100" width="${W}" height="100" fill="url(#sea)"/>
        <g fill="none" stroke="#2a2a2a" stroke-width="3"><path d="M120 200 q10 -10 20 0 q10 -10 20 0"/><path d="M200 240 q8 -8 16 0 q8 -8 16 0"/></g>`);
    } },
    { id: "puente", nombre: "Puente al anochecer", estilo: "ciudad", draw(R) {
      let cables = "";
      for (let i = 0; i <= 20; i++) { const x = 150 + i * 30; cables += `<path d="M300 380 L${x} 760" stroke="#ffe0a0" stroke-width="2" opacity=".8"/>`; const x2 = 450 + i * 30; cables += `<path d="M600 380 L${x2} 760" stroke="#ffe0a0" stroke-width="2" opacity=".8"/>`; }
      return svg(grad("sky", [[0, "#1a2050"], [0.5, "#6a3a7a"], [0.8, "#ff8a6a"], [1, "#ffc08a"]]) + grad("riv", [[0, "#ff9a7a"], [0.3, "#5a3a7a"], [1, "#141a3a"]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>${stars(R, 60, 300)}
        ${Array.from({ length: 30 }, () => { const w = 30 + R() * 60, h = 60 + R() * 200, x = R() * W; return `<rect x="${x.toFixed(0)}" y="${(780 - h).toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" fill="#2a2440" opacity=".85"/>`; }).join("")}
        <rect y="780" width="${W}" height="420" fill="url(#riv)"/>
        ${cables}
        <rect x="288" y="360" width="24" height="440" fill="#d8d8e8"/><rect x="588" y="360" width="24" height="440" fill="#d8d8e8"/>
        <rect x="0" y="752" width="${W}" height="18" fill="#3a3a5a"/>
        ${Array.from({ length: 30 }, (_, i) => `<circle cx="${i * 32 + 10}" cy="752" r="3" fill="#ffe0a0"/>`).join("")}
        ${Array.from({ length: 8 }, () => `<rect x="${(R() * W).toFixed(0)}" y="742" width="16" height="7" rx="2" fill="${R() < 0.5 ? "#ff4a4a" : "#fff6c8"}"/>`).join("")}
        <g opacity=".3" transform="translate(0 1560) scale(1 -1)">${cables}<rect x="288" y="360" width="24" height="440" fill="#d8d8e8"/><rect x="588" y="360" width="24" height="440" fill="#d8d8e8"/></g>`);
    } },
    { id: "plaza", nombre: "Plaza con fuente", estilo: "ciudad", draw(R) {
      const tree = (x, y, s) => `<rect x="${x - 6 * s}" y="${y - 40 * s}" width="${12 * s}" height="${40 * s}" fill="#5a3a22"/><circle cx="${x}" cy="${y - 70 * s}" r="${42 * s}" fill="#3e8a3a"/><circle cx="${x - 28 * s}" cy="${y - 50 * s}" r="${30 * s}" fill="#4a9a42"/><circle cx="${x + 30 * s}" cy="${y - 52 * s}" r="${30 * s}" fill="#357a32"/>`;
      return svg(grad("sky", [[0, "#7ac0ea"], [1, "#e6f4fa"]]) + grad("pave", [[0, "#d8c8a8"], [1, "#b8a080"]]),
        `<rect width="${W}" height="${H}" fill="url(#sky)"/>
        <rect x="80" y="260" width="740" height="360" fill="#f0e6d0"/><path d="M60 270 L450 140 L840 270 Z" fill="#c9b48a"/>
        ${Array.from({ length: 7 }, (_, i) => `<rect x="${125 + i * 100}" y="300" width="40" height="300" fill="#fff"/>`).join("")}
        <rect x="400" y="460" width="100" height="160" fill="#7a4a2a"/><circle cx="450" cy="210" r="34" fill="#fff" stroke="#c9b48a" stroke-width="6"/><path d="M450 210 v-22 M450 210 h16" stroke="#2a2a2a" stroke-width="4"/>
        <rect y="620" width="${W}" height="580" fill="url(#pave)"/>
        ${Array.from({ length: 12 }, (_, i) => `<path d="M${i * 80} 620 L${450 + (i * 80 - 450) * 2.4} 1200" stroke="#a89070" stroke-width="2" opacity=".5"/>`).join("")}
        ${tree(110, 760, 1.3)}${tree(790, 760, 1.3)}${tree(60, 1020, 1.7)}${tree(840, 1020, 1.7)}
        <ellipse cx="450" cy="900" rx="210" ry="60" fill="#8a8a9a"/><ellipse cx="450" cy="890" rx="190" ry="48" fill="#5ab0e0"/>
        <rect x="435" y="760" width="30" height="130" fill="#9a9aaa"/><ellipse cx="450" cy="770" rx="70" ry="16" fill="#9a9aaa"/>
        <path d="M450 690 q-40 40 -70 80 M450 690 q40 40 70 80 M450 690 v70" fill="none" stroke="#bfe6ff" stroke-width="6" opacity=".9"/>
        ${Array.from({ length: 10 }, () => `<circle cx="${(300 + R() * 300).toFixed(0)}" cy="${(1000 + R() * 150).toFixed(0)}" r="6" fill="#6a6a6a"/>`).join("")}
        <rect x="200" y="1080" width="140" height="14" fill="#7a4a2a"/><rect x="560" y="1080" width="140" height="14" fill="#7a4a2a"/>`);
    } },
  ];
  const cache = {};
  const svgOf = (id) => cache[id] || (cache[id] = scenes.find((s) => s.id === id).draw(seeded(id.length * 7919 + id.charCodeAt(0))));
  const url = (id) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgOf(id));
  const ESTILOS = [{ id: "naturaleza", nombre: "Paisajes naturales" }, { id: "ciudad", nombre: "Ciudades" }];
  return { W, H, scenes, svgOf, url, ESTILOS };
})();
