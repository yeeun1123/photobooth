// 프레임 모양과 그림. 크기 단위는 최종 사진의 픽셀입니다.
window.Frames = (() => {
  const SHAPES = { tall: "세로", land: "가로", wide: "와이드", wtall: "와이드 세로" };
  const shapesFor = key => key === "strip" ? ["tall", "wtall", "land", "wide"] : ["tall", "land", "wide"];
  // 두 스타일이 함께 쓰는 배경. fg: 인생네컷 글자색, star: 사진 모서리 별, snow: 눈송이 장식, grey: 폴라로이드가 회색 종이
  const RED = { name: "레드 니트", sw: "#7d2420", fg: "#fff4e6", star: "#e6c58c", snow: "#fff0dd" };
  const IVORY = { name: "아이보리 니트", sw: "#e7dccb", fg: "#7d1827", star: "#b98a4a", snow: "#b8606a" };
  const GREEN = { name: "그린 벨벳", sw: "#2f3a26", fg: "#f8edd3", star: "#e3c384", snow: "#f3e2b8" };
  const PINK = { name: "핑크", sw: "#d7bdbe", fg: "#6b1f30", star: "#fff6f2", snow: "#fff8f5", grey: true };
  const LIGHTS = { name: "트리 불빛", sw: "#8a7434", fg: "#fff8ea", star: "#ffe2a4", snow: "#fff0cd", grey: true };
  const CREAM = { name: "크림", sw: "#e6d8c3", bg: "#e6d8c3" };
  const CLEAN = { red: RED, white: IVORY, green: GREEN, pink: PINK, lights: LIGHTS };
  const BACK = { red: RED, white: IVORY, green: GREEN, pink: PINK, lights: LIGHTS, cream: CREAM };

  // key: 2, 4는 폴라로이드, "strip"은 깔끔한 인생네컷
  function layout(key, shape) {
    const cuts = key === "strip" ? 4 : key;
    if (key === "strip") {
      const m = 72, g = 34, spec = {
        tall: { cols: 1, w: 856, h: 580, top: 84, foot: 412 },
        wtall: { cols: 2, w: 640, h: 800, top: 72, foot: 412 },
        land: { cols: 2, w: 820, h: 560, top: 72, foot: 270 },
        wide: { cols: 4, w: 680, h: 850, top: 72, foot: 290 }
      }[shape];
      const rows = 4 / spec.cols, slots = [];
      for (let i = 0; i < 4; i++) slots.push({ x: m + (i % spec.cols) * (spec.w + g), y: spec.top + Math.floor(i / spec.cols) * (spec.h + g), w: spec.w, h: spec.h });
      return { kind: "clean", cuts, shape, slots, m, foot: spec.foot, W: m * 2 + spec.cols * spec.w + (spec.cols - 1) * g, H: spec.top + rows * spec.h + (rows - 1) * g + spec.foot };
    }
    // [가로 칸 수, 사진 너비, 사진 높이]
    const [cols, w, h] = {
      2: { tall: [1, 1120, 840], land: [2, 800, 1000], wide: [2, 1160, 820] },
      4: { tall: [2, 640, 800], land: [2, 860, 645], wide: [4, 620, 800] }
    }[cuts][shape];
    const rows = cuts / cols, slots = [];
    // 2, 4컷: 큰 폴라로이드 한 장에 사진을 나란히. 사이는 빛이 새는 얇은 틈만 둡니다
    const seam = 10, bw = cols * w + (cols - 1) * seam, bh = rows * h + (rows - 1) * seam, k = Math.min(bw, bh);
    const side = k * .058, top = k * .07, chin = k * .22, m = k * .11, card = { x: m, y: m, w: bw + side * 2, h: bh + top + chin, chin };
    for (let i = 0; i < cuts; i++) slots.push({ x: m + side + (i % cols) * (w + seam), y: m + top + Math.floor(i / cols) * (h + seam), w, h, paper: card });
    return { kind: "polaroid", cuts, shape, slots, foot: 0, m, block: { x: m + side, y: m + top, w: bw, h: bh }, W: Math.round(card.w + m * 2), H: Math.round(card.h + m * 2) };
  }

  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const dot = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

  function star(c, x, y, r, color) {
    c.fillStyle = color; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? r * .26 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.fill();
  }
  function flake(c, x, y, r, color, a = 0) {
    c.save(); c.translate(x, y); c.rotate(a); c.strokeStyle = color; c.lineWidth = Math.max(1.5, r * .085); c.lineCap = "round"; c.beginPath();
    for (let i = 0; i < 6; i++) {
      c.moveTo(0, 0); c.lineTo(r, 0);
      for (const [t, l] of [[.45, .3], [.72, .22]]) for (const s of [-1, 1]) { c.moveTo(r * t, 0); c.lineTo(r * (t + l * .62), s * r * l); }
      c.rotate(Math.PI / 3); c.stroke(); c.beginPath();
    }
    c.restore();
  }
  function tree(c, x, y, h, color, top) {
    c.fillStyle = "#76503a"; c.fillRect(x - h * .05, y - h * .12, h * .1, h * .12);
    c.fillStyle = color;
    for (const [a, b, w] of [[1, .6, .2], [.78, .36, .28], [.56, .1, .36]]) { c.beginPath(); c.moveTo(x, y - h * a); c.lineTo(x + h * w, y - h * b); c.lineTo(x - h * w, y - h * b); c.fill(); }
    if (top) star(c, x, y - h, h * .13, top);
  }
  function backdrop(c, W, H) {
    const r = rnd(77);
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0f3034"); g.addColorStop(1, "#1f574a"); c.fillStyle = g; c.fillRect(0, 0, W, H);
      const n = W * H / 9000; for (let i = 0; i < n; i++) dot(c, r() * W, r() * H, 1.5 + r() * r() * 9, `rgba(255,255,255,${.35 + r() * .6})`);
      for (let i = 0; i < n / 16; i++) flake(c, r() * W, r() * H, 20 + r() * 26, "rgba(255,255,255,.8)", r() * 3);
      for (let x = -20; x < W + 80; x += 105) { const h = 170 + r() * 190; tree(c, x + r() * 40, H - 20, h, r() > .5 ? "#0f3a33" : "#2c6b57"); }
      c.fillStyle = "#fff"; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, H - 62 - Math.sin(x / 150) * 13); c.lineTo(W, H); c.fill();
  }

  // 전구와 방울을 단 전나무 가랜드
  function garland(c, W, y, sag, z = 1, seed = 5) {
    const r = rnd(seed), n = Math.max(1, Math.round(W / (640 * z))), sw = W / n, at = x => y + sag * Math.sin(Math.PI * ((x % sw + sw) % sw) / sw);
    c.save(); c.lineCap = "round"; c.shadowColor = "rgba(10,20,10,.35)"; c.shadowBlur = 8 * z; c.shadowOffsetY = 5 * z;
    for (const col of ["#163c2b", "#23573d", "#357452", "#4d8d66"]) {
      c.strokeStyle = col; c.lineWidth = 3.6 * z; c.beginPath();
      for (let x = -20; x < W + 20; x += 5.5 * z) { const a = r() * Math.PI * 2, l = (26 + r() * 30) * z, by = at(x) + (r() - .5) * 20 * z; c.moveTo(x, by); c.lineTo(x + Math.cos(a) * l * 1.1, by + Math.sin(a) * l * .8); }
      c.stroke();
    }
    c.shadowColor = "transparent";
    const step = 66 * z, balls = ["#c2293a", "#e3b75c", "#fff6ea", "#c2293a", "#a7c9c4"];
    for (let i = 0, x = step * .5; x < W; x += step, i++) {
      const by = at(x) + (i % 2 ? 12 : -6) * z;
      if (i % 2) {
        const q = (19 + r() * 7) * z, g = c.createRadialGradient(x - q * .35, by - q * .35, q * .1, x, by, q), f = balls[(i >> 1) % 5];
        g.addColorStop(0, "#fff"); g.addColorStop(.28, f); g.addColorStop(1, f);
        c.fillStyle = "#d9a94e"; c.fillRect(x - 5 * z, by - q - 6 * z, 10 * z, 9 * z); dot(c, x, by, q, g);
      } else {
        const g = c.createRadialGradient(x, by, 0, x, by, 34 * z); g.addColorStop(0, "rgba(255,226,140,.95)"); g.addColorStop(.25, "rgba(255,205,100,.5)"); g.addColorStop(1, "rgba(255,200,90,0)");
        dot(c, x, by, 34 * z, g); dot(c, x, by, 7.5 * z, "#fff7d8");
      }
    }
    for (let i = 0; i <= n; i++) bow(c, i * sw, at(i * sw + .01) - 2 * z, 62 * z);
    c.restore();
  }
  function bow(c, x, y, s) {
    c.save(); c.translate(x, y); c.lineJoin = "round";
    for (const k of [-1, 1]) {
      c.fillStyle = "#a01f30"; c.beginPath(); c.moveTo(0, 0); c.lineTo(k * s * .62, s * 1.05); c.lineTo(k * s * .36, s * .98); c.lineTo(k * s * .24, s * 1.18); c.closePath(); c.fill();
      c.fillStyle = "#c2293a"; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(k * s * .35, -s * .75, k * s * 1.12, -s * .6, k * s * .98, 0); c.bezierCurveTo(k * s * 1.08, s * .5, k * s * .4, s * .42, 0, 0); c.fill();
      c.fillStyle = "#861626"; c.beginPath(); c.ellipse(k * s * .55, -s * .03, s * .2, s * .12, k * .1, 0, 7); c.fill();
    }
    dot(c, 0, 0, s * .2, "#d8404f"); c.restore();
  }

  const FONT = { script: '$px "Booth Script", cursive', sans: '500 $px "Booth Sans", sans-serif', pen: '$px "Booth Pen", cursive' };
  // 필기체 Merry Christmas. x는 가운데, y는 글자의 세로 가운데
  function merry(c, x, y, size, maxW, color, align = "center", left = 0) {
    c.save(); c.fillStyle = color; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.font = FONT.script.replace("$", size);
    let b = c.measureText("Merry Christmas"), w = b.actualBoundingBoxLeft + b.actualBoundingBoxRight;
    if (w > maxW) { c.font = FONT.script.replace("$", size * maxW / w); b = c.measureText("Merry Christmas"); w = b.actualBoundingBoxLeft + b.actualBoundingBoxRight; }
    c.fillText("Merry Christmas", (align === "left" ? left : x - w / 2) + b.actualBoundingBoxLeft, y + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2); c.restore();
    return w;
  }
  // 교회 로고(있으면), 이름, 날짜 한 줄
  function sign(c, t, x, y, size, color, logo, font = "sans", maxW = 1e9, align = "center") {
    const text = [t.church, t.date].filter(Boolean).join("  ");
    c.save(); c.font = FONT[font].replace("$", size); let tw = c.measureText(text).width;
    if (tw > maxW * .8) { size *= maxW * .8 / tw; c.font = FONT[font].replace("$", size); tw = c.measureText(text).width; }
    const lh = size * 1.6, lw = logo ? Math.min(lh * logo.width / logo.height, size * 5) : 0, g = logo ? size * .45 : 0, sx = align === "right" ? x - lw - g - tw : x - (lw + g + tw) / 2;
    if (logo) c.drawImage(logo, sx, y - lh / 2, lw, lh);
    c.fillStyle = color; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(text, sx + lw + g, y); c.restore();
  }
  // 부드럽게 빛나는 눈송이 무리. 가운데가 크고 바깥으로 갈수록 작고 옅어집니다
  function snowfall(c, x, y, z, color, small) {
    c.save(); c.shadowColor = color;
    const flakes = small ? [[0, 0, 32, 1, .2], [-66, 14, 17, .7, .5], [62, -16, 20, .75, .1]] : [[0, 0, 36, 1, .26], [-88, 8, 22, .8, .5], [88, 8, 22, .8, .02], [-160, -4, 14, .55, .2], [160, -4, 14, .55, .4]];
    for (const [a, b, r, o, t] of flakes) { c.globalAlpha = o; c.shadowBlur = r * z * .5; flake(c, x + a * z, y + b * z, r * z, color, t); }
    const dots = small ? [[-34, -22, 4, .7], [32, 22, 5, .6], [98, 10, 4, .5], [-100, -6, 4, .45]] : [[-46, -18, 5, .75], [46, -18, 5, .75], [-124, 18, 5, .6], [124, 18, 5, .6], [-198, 10, 4, .45], [198, 10, 4, .45], [-228, -6, 3, .3], [228, -6, 3, .3]];
    for (const [a, b, r, o] of dots) { c.globalAlpha = o; c.shadowBlur = r * z * 2; dot(c, x + a * z, y + b * z, r * z, color); }
    c.restore();
  }
  // 교회 이름 한 줄, 날짜 한 줄
  function lines(c, t, x, y, size, color, logo, align) {
    sign(c, { church: t.church }, x, y, size, color, logo, "sans", 1e9, align);
    sign(c, { date: t.date }, x, y + size * 1.36, size, color, null, "sans", 1e9, align);
  }
  function clean(c, L, imgs, p, t, logo) {
    const { W, H, foot, slots } = L, fy = H - foot, r = rnd(41);
    const tall = L.shape === "tall" || L.shape === "wtall", k = L.shape === "wide" ? 1.25 : 1;
    table(c, W, H, p, r, tall ? [[W / 2 - 400, fy + 10, 800, foot - 20]] : [[L.m - 20, fy + 20, 960 * k, foot - 40], [W - L.m - 330 * k, fy + 20, 350 * k, foot - 40]]);
    if (p === LIGHTS) { const g = c.createLinearGradient(0, fy - 80, 0, fy + foot * .4); g.addColorStop(0, "rgba(44,36,16,0)"); g.addColorStop(1, "rgba(44,36,16,.5)"); c.fillStyle = g; c.fillRect(0, fy - 80, W, foot + 80); }
    slots.forEach((s, i) => {
      if (!imgs[i]) return;
      c.save(); c.shadowColor = "rgba(20,8,5,.4)"; c.shadowBlur = 14; c.shadowOffsetY = 4; c.drawImage(imgs[i], s.x, s.y, s.w, s.h); c.restore();
    });
    if (L.shape === "tall" || L.shape === "wtall") {
      snowfall(c, W / 2, fy + 62, 1, p.snow);
      merry(c, W / 2, fy + 188, 142, W * .8, p.fg);
      lines(c, t, W / 2, fy + 306, 36, p.fg, logo, "center");
    } else {
      const mid = fy + foot / 2, z = L.shape === "wide" ? 1.25 : 1, w = 640 * z;
      const mw = merry(c, L.m + 12 + w / 2, mid, 170 * z, w, p.fg, "left", L.m + 12);
      snowfall(c, L.m + mw + 150 * z, mid + 4, .8 * z, p.snow, true);
      lines(c, t, W - L.m - 8, mid - 22 * z, 42 * z, p.fg, logo, "right");
    }
    // 사진 모서리의 작은 별
    const a = slots[0], b = slots.at(-1);
    star(c, a.x + 4, a.y + 4, 40, p.star); star(c, b.x + b.w - 4, b.y + b.h - 2, 46, p.star);
  }

  let paperTile;
  function paper() {
    if (paperTile) return paperTile;
    const n = 256, r = rnd(23), h = Array.from({ length: n * n }, r), k = document.createElement("canvas"); k.width = k.height = n;
    const x = k.getContext("2d"), d = x.createImageData(n, n), at = (i, j) => h[((j + n) % n) * n + (i + n) % n];
    const sm = (i, j) => (at(i, j) * 2 + at(i + 1, j) + at(i - 1, j) + at(i, j + 1) + at(i, j - 1)) / 6;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = (sm(i, j) - sm(i + 1, j + 1)) * 150, o = (j * n + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = v > 0 ? 255 : 60; d.data[o + 3] = Math.min(70, Math.abs(v) * (v > 0 ? 1 : .45)); }
    x.putImageData(d, 0, 0); return paperTile = k;
  }
  // 천 무늬 한 조각(600px, 이어 붙여도 티가 안 나게). 한 번만 만들어 다시 씁니다
  const cloths = {};
  function cloth(name) {
    if (cloths[name]) return cloths[name];
    const n = 600, r = rnd(name.length * 31 + 7), k = document.createElement("canvas"); k.width = k.height = n;
    const x = k.getContext("2d"), d = x.createImageData(n, n), px = d.data;
    // 반복되는 부드러운 얼룩
    const noise = g => { const v = Array.from({ length: g * g }, r); return (a, b) => { a = a / n * g; b = b / n * g; const i = a | 0, j = b | 0, f = a - i, h = b - j, u = f * f * (3 - 2 * f), w = h * h * (3 - 2 * h), q = (m, l) => v[(l % g) * g + m % g]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w; }; };
    const put = (o, a, b, t) => { for (let i = 0; i < 3; i++) px[o + i] = a[i] + (b[i] - a[i]) * t; px[o + 3] = 255; };
    if (name === "velvet") {
      const big = noise(5), mid = noise(17), small = noise(70), fibre = noise(300);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) put((j * n + i) * 4, [30, 38, 25], [66, 78, 50], Math.min(1, Math.max(0, big(i, j) * .34 + mid(i, j) * .24 + small(i, j) * .2 + fibre(i, j) * .22 + (r() - .5) * .12)));
    } else {
      // 세로로 꼬인 털실. 열마다 꼬임 위치와 밝기가 조금씩 다릅니다
      const red = name === "red", w = 10, lo = red ? [54, 13, 12] : [176, 160, 138], md = red ? [120, 32, 29] : [226, 214, 196], hi = red ? [176, 78, 62] : [248, 241, 229];
      const cols = Array.from({ length: n / w }, () => [r() * 12, .82 + r() * .3]), streak = noise(60), fuzz = noise(200);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const q = i / w | 0, u = (i % w + .5) / w, [ph, br] = cols[q], round = Math.pow(Math.sin(Math.PI * u), .95);
        const twist = .5 + .5 * Math.sin(((j + ph + (u - .5) * 9) / 12) * Math.PI * 2);
        const v = Math.min(1, Math.max(0, round * br * (.42 + .4 * twist) + (streak((q * 37) % n, j) - .5) * .34 + (fuzz(i, j) - .5) * .16 + (r() - .5) * .08));
        v < .5 ? put((j * n + i) * 4, lo, md, v * 2) : put((j * n + i) * 4, md, hi, v * 2 - 1);
      }
    }
    x.putImageData(d, 0, 0); return cloths[name] = k;
  }
  // 뜨개 눈송이. 가지 끝을 점으로 마무리해 수놓은 느낌
  function stitch(c, x, y, r, color, a) {
    flake(c, x, y, r, color, a); if (r < 16) return;
    c.save(); c.translate(x, y); c.rotate(a);
    for (let i = 0; i < 6; i++) { dot(c, r * .24, 0, r * .07, color); c.rotate(Math.PI / 6); c.fillRect(r * .1, -r * .035, r * .3, r * .07); c.rotate(Math.PI / 6); }
    c.restore();
  }
  // 면이 반씩 밝고 어두운 여덟 갈래 금빛 별
  function gold(c, x, y, r) {
    c.save(); c.translate(x, y); c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = r * .18; c.shadowOffsetY = r * .06;
    for (const [len, off] of [[.62, Math.PI / 4], [1, 0]]) for (let i = 0; i < 4; i++) {
      c.save(); c.rotate(off + i * Math.PI / 2);
      for (const [k, f] of [[1, "#f6e2b2"], [-1, "#b98f50"]]) { c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.lineTo(r * .15, k * r * .1); c.lineTo(r * len, 0); c.fill(); c.shadowColor = "transparent"; }
      c.restore();
    }
    c.restore();
  }
  // 무늬를 고르게 흩뿌리되 사진과 글자(avoid) 위는 비워 둡니다
  function scatter(W, H, step, avoid, r, draw) {
    let n = 0;
    for (let j = 0; j * step < H + step; j++) for (let i = 0; i * step < W + step; i++) {
      const x = (i + (j % 2) * .5 - .25 + (r() - .5) * .34) * step, y = (j + (r() - .5) * .34) * step, k = n++;
      if (!avoid.some(([a, b, w, h]) => x > a && x < a + w && y > b && y < b + h)) draw(x, y, k);
    }
  }
  // 배경 천
  function table(c, W, H, p, r, avoid = []) {
    if (p === RED || p === IVORY || p === GREEN) {
      const name = p === GREEN ? "velvet" : p === RED ? "red" : "ivory", tile = cloth(name);
      c.fillStyle = c.createPattern(tile, "repeat"); c.fillRect(0, 0, W, H);
      if (p === GREEN) scatter(W, H, 175, avoid, r, (x, y) => gold(c, x, y, 25 + r() * 7));
      else {
        // 눈송이를 따로 그린 뒤 실의 결을 입혀서 함께 짠 것처럼
        const s = c.getTransform().a, k = document.createElement("canvas"); k.width = Math.ceil(W * s); k.height = Math.ceil(H * s);
        const x = k.getContext("2d"); x.scale(s, s);
        scatter(W, H, 116, avoid, r, (a, b, i) => stitch(x, a, b, [34, 19, 25, 12, 21, 28, 9][i % 7], p === RED ? "#f6ead8" : "#ab5860", r() * 1.05));
        x.globalCompositeOperation = "source-atop"; x.globalAlpha = p === RED ? .16 : .3; x.fillStyle = x.createPattern(tile, "repeat"); x.fillRect(0, 0, W, H);
        c.save(); c.shadowColor = p === RED ? "rgba(30,0,0,.5)" : "rgba(90,60,40,.3)"; c.shadowBlur = 3; c.drawImage(k, 0, 0, W, H); c.restore();
      }
      return;
    }
    if (p === PINK) {
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#dcc2c3"); g.addColorStop(.72, "#d3b8ba"); g.addColorStop(1, "#b0979c"); c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = .35; c.fillStyle = c.createPattern(paper(), "repeat"); c.fillRect(0, 0, W, H); c.restore(); return;
    }
    if (p === LIGHTS) {
      // 초점이 나간 트리와 전구
      const z = 6, k = document.createElement("canvas"), w = k.width = Math.ceil(W / z), h = k.height = Math.ceil(H / z), x = k.getContext("2d");
      const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#c6c0b6"); g.addColorStop(.3, "#9c9279"); g.addColorStop(.62, "#5f5429"); g.addColorStop(1, "#3c3718"); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.filter = "blur(9px)";
      for (let i = 0; i < w * h / 700; i++) { const a = r() * w, b = r() * h, f = a / w + b / h; if (f < .55 + r() * .3) continue; dot(x, a, b, 6 + r() * 16, ["rgba(62,66,30,.55)", "rgba(110,92,40,.5)", "rgba(44,44,20,.6)", "rgba(133,108,52,.4)"][r() * 4 | 0]); }
      x.filter = "none"; c.imageSmoothingEnabled = true; c.drawImage(k, 0, 0, W, H);
      const u = Math.min(W, H) / 1000;
      for (let i = 0; i < W * H / 17000; i++) {
        const a = r() * W, b = r() * H, q = (9 + r() * 22) * u; if (a / W + b / H < .6 + r() * .35) continue;
        const o = .35 + r() * .55, m = c.createRadialGradient(a, b, 0, a, b, q); m.addColorStop(0, `rgba(255,214,140,${o * .75})`); m.addColorStop(.82, `rgba(255,222,158,${o})`); m.addColorStop(1, "rgba(255,214,140,0)");
        dot(c, a, b, q * 2.6, (() => { const n = c.createRadialGradient(a, b, 0, a, b, q * 2.6); n.addColorStop(0, `rgba(255,196,110,${o * .3})`); n.addColorStop(1, "rgba(255,196,110,0)"); return n; })()); dot(c, a, b, q, m);
      }
      return;
    }
    c.fillStyle = p.bg; c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 5) { c.fillStyle = `rgba(${r() > .5 ? "255,245,225" : "20,10,5"},${r() * .07})`; c.fillRect(0, y, W, 2.5); }
    for (let x = 0; x < W; x += 5) { c.fillStyle = `rgba(${r() > .5 ? "255,245,225" : "20,10,5"},${r() * .07})`; c.fillRect(x, 0, 2.5, H); }
  }

  function polaroid(c, L, imgs, p, t, logo) {
    const { W, H, slots, cuts } = L, r = rnd(97);
    table(c, W, H, p, r);
    if (p.grey) {
      for (const q of new Set(slots.map(s => s.paper))) {
        const e = Math.max(2, Math.min(q.w, q.h) * .004);
        c.save(); c.shadowColor = "rgba(25,10,5,.42)"; c.shadowBlur = q.w * .035; c.shadowOffsetY = q.w * .014;
        const g = c.createLinearGradient(q.x, q.y, q.x, q.y + q.h); g.addColorStop(0, "#f1f0ef"); g.addColorStop(1, "#e2e1e0");
        c.fillStyle = g; c.fillRect(q.x, q.y, q.w, q.h); c.restore();
        // 오돌토돌한 종이결과 종이 두께
        c.save(); c.translate(q.x, q.y); c.fillStyle = c.createPattern(paper(), "repeat"); c.fillRect(0, 0, q.w, q.h); c.restore();
        c.fillStyle = "rgba(255,255,255,.85)"; c.fillRect(q.x, q.y, q.w, e); c.fillRect(q.x, q.y, e, q.h); c.fillStyle = "rgba(70,60,60,.2)"; c.fillRect(q.x, q.y + q.h - e, q.w, e); c.fillRect(q.x + q.w - e, q.y, e, q.h);
      }
      if (L.block) { const b = L.block; c.save(); c.shadowColor = "#fffdf6"; c.shadowBlur = 16; c.fillStyle = "#fffdf6"; c.fillRect(b.x, b.y, b.w, b.h); c.restore(); }
      slots.forEach((s, i) => {
        if (imgs[i]) c.drawImage(imgs[i], s.x, s.y, s.w, s.h);
        // 사진 가장자리로 얇게 번지는 빛
        const e = Math.max(2, Math.min(s.w, s.h) * .004);
        c.save(); c.beginPath(); c.rect(s.x, s.y, s.w, s.h); c.clip(); c.strokeStyle = "rgba(255,252,246,.9)"; c.shadowColor = "rgba(255,252,246,.9)"; c.shadowBlur = e * (L.block && cuts > 1 ? 5 : 2.5); c.lineWidth = e; c.strokeRect(s.x, s.y, s.w, s.h); c.restore();
      });
    } else {
      for (const q of new Set(slots.map(s => s.paper))) {
        c.save(); c.shadowColor = "rgba(25,10,5,.42)"; c.shadowBlur = q.w * .035; c.shadowOffsetY = q.w * .014;
        const g = c.createLinearGradient(q.x, q.y, q.x + q.w, q.y + q.h); g.addColorStop(0, "#fdfaf4"); g.addColorStop(1, "#f6f0e6");
        c.fillStyle = g; c.fillRect(q.x, q.y, q.w, q.h); c.restore();
      }
      slots.forEach((s, i) => {
        if (imgs[i]) c.drawImage(imgs[i], s.x, s.y, s.w, s.h);
        c.strokeStyle = "rgba(60,35,20,.18)"; c.lineWidth = 2; c.strokeRect(s.x, s.y, s.w, s.h);
      });
    }
    const b = L.block, q = slots[0].paper, cx = q.x + q.w / 2, mid = b.y + b.h + q.chin / 2;
    merry(c, cx, mid - q.chin * .1, q.chin * .5, q.w * .8, "#8c1c2c"); sign(c, t, cx, mid + q.chin * .32, q.chin * .23, "#43302a", logo, "pen", q.w);
    snowfall(c, q.x + q.w - q.chin * .62, q.y + q.h - q.chin * .34, q.chin / 270, "#c98a92", true);
  }

  const colors = L => L.kind === "clean" ? CLEAN : BACK;
  // shots: 원본 사진(canvas/image) 배열
  function compose(L, shots, { color, text, logo, tone, mirror = false, scale = 1 }) {
    const out = document.createElement("canvas"); out.width = Math.round(L.W * scale); out.height = Math.round(L.H * scale);
    const c = out.getContext("2d"); c.scale(scale, scale); c.imageSmoothingQuality = "high";
    const imgs = L.slots.map((s, i) => {
      if (!shots[i]) return null;
      const k = document.createElement("canvas"); k.width = Math.round(s.w * scale); k.height = Math.round(s.h * scale);
      const x = k.getContext("2d"); if (mirror) { x.translate(k.width, 0); x.scale(-1, 1); }
      Look.draw(x, shots[i], shots[i].width, shots[i].height, k.width, k.height, { tone });
      return k;
    });
    (L.kind === "clean" ? clean : polaroid)(c, L, imgs, colors(L)[color], text, logo);
    return out;
  }
  // 완성본을 인스타 비율로. tag는 "배경-컷-모양" (예: red-4-tall)
  function insta(img, tag, W, H) {
    let [color, key, shape] = (tag || "").split("-"); key = key === "strip" ? key : +key;
    const k = document.createElement("canvas"); k.width = W; k.height = H; const c = k.getContext("2d"); c.imageSmoothingQuality = "high";
    let crop = [0, 0, img.width, img.height], p = IVORY;
    if (BACK[color] && (key === 2 || key === 4) && ["tall", "land", "wide"].includes(shape)) {
      // 폴라로이드는 종이만 오려서 같은 천 위에 새로 올립니다
      const L = layout(key, shape), q = L.slots[0].paper, z = img.width / L.W; crop = [q.x * z, q.y * z, q.w * z, q.h * z]; p = BACK[color];
    } else if (CLEAN[color]) p = { red: IVORY, white: RED, green: IVORY, pink: IVORY, lights: GREEN }[color]; // 인생네컷은 프레임이 돋보이는 짝 배경
    table(c, W, H, p, rnd(97));
    // 스토리 위아래는 앱 버튼에 가려지므로 비워 둡니다
    const padY = H / W > 1.5 ? 230 : 70, z = Math.min((W - 110) / crop[2], (H - padY * 2) / crop[3]), w = crop[2] * z, h = crop[3] * z, x = (W - w) / 2, y = (H - h) / 2;
    c.save(); c.shadowColor = "rgba(20,8,5,.5)"; c.shadowBlur = 34; c.shadowOffsetY = 12; c.fillStyle = "#f4eee4"; c.fillRect(x, y, w, h); c.restore();
    c.drawImage(img, ...crop, x, y, w, h);
    return k;
  }
  function icon(L) {
    const pol = L.kind === "polaroid";
    return `<svg viewBox="0 0 ${L.W} ${L.H}" aria-hidden="true"><rect width="${L.W}" height="${L.H}" fill="var(--frame)" rx="${L.W * .015}"/>${pol ? [...new Set(L.slots.map(s => s.paper))].map(q => `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" fill="#fff"/>`).join("") : ""}${L.slots.map(s => `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="var(--photo)" stroke="#fff" stroke-width="${L.W * .012}"/>`).join("")}</svg>`;
  }
  return { SHAPES, shapesFor, colors, layout, compose, insta, icon, star, snowfall, garland, backdrop, tree, flake };
})();
