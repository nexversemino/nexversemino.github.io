/* Animated story scenes for the "Firma, která se napsala sama" article.
   Each scene is a deterministic canvas mini-animation that plays once when the
   reader scrolls it into view. Clicking (or pressing Enter) replays it. */

const STAGE_W = 640;
const STAGE_H = 260;
const GROUND = 212;

const C = {
  cyan: '#00f7f8',
  pink: '#ff30d3',
  lime: '#a7fb0f',
  orange: '#ff9010',
  violet: '#a672ff',
  white: '#e9f8ff',
  dim: 'rgba(255,255,255,.28)'
};
const MONO = '"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, p) => a + (b - a) * p;
const seg = (t, a, b) => clamp((t - a) / (b - a || 1), 0, 1);
const ease = (p) => p * p * (3 - 2 * p);
const easeOut = (p) => 1 - (1 - p) * (1 - p);
const back = (p) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};

/* ---------- primitives ---------- */

function line(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function circle(ctx, x, y, r, color, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, r * 0.16);
    ctx.stroke();
  }
}

function box(ctx, x, y, w, h, color, r) {
  r = Math.min(r || 0, w / 2, h / 2);
  ctx.fillStyle = color;
  ctx.beginPath();
  if (!r) {
    ctx.rect(x, y, w, h);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
  }
  ctx.closePath();
  ctx.fill();
}

function strokeBox(ctx, x, y, w, h, r, color, lw) {
  r = Math.min(r || 0, w / 2, h / 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw || 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.stroke();
}

function txt(ctx, s, x, y, size, color, align, weight) {
  ctx.font = (weight || '700') + ' ' + size + 'px ' + MONO;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

/* Two-segment IK (law of cosines): joint position between start and target. */
function ik(x1, y1, x2, y2, l1, l2, bend) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const n = Math.hypot(dx, dy) || 1e-6;
  const d = Math.min(n, l1 + l2 - 0.01);
  const ux = dx / n;
  const uy = dy / n;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  return [x1 + ux * a - uy * h * bend, y1 + uy * a + ux * h * bend];
}

function limb(ctx, x1, y1, x2, y2, l1, l2, bend, w, color) {
  const distance = Math.hypot(x2 - x1, y2 - y1);
  const reach = Math.min(1, (l1 + l2 - 0.01) / (distance || 1));
  x2 = lerp(x1, x2, reach);
  y2 = lerp(y1, y2, reach);
  const j = ik(x1, y1, x2, y2, l1, l2, bend);
  line(ctx, x1, y1, j[0], j[1], w, color);
  line(ctx, j[0], j[1], x2, y2, w, color);
  return j;
}

/* ---------- shared scenery ---------- */

const SKYLINE = [
  [10, 46, 60], [64, 34, 42], [104, 52, 78], [162, 30, 50], [198, 44, 66],
  [250, 38, 44], [296, 56, 84], [358, 34, 54], [398, 42, 62], [448, 36, 46],
  [490, 54, 76], [550, 32, 52], [590, 44, 64]
];

function skyline(ctx) {
  for (const [x, w, h] of SKYLINE) {
    box(ctx, x, GROUND - h, w, h, 'rgba(255,255,255,.045)', 3);
    for (let r = 0; r < Math.floor((h - 10) / 15); r++) {
      for (let c = 0; c < Math.floor((w - 8) / 13); c++) {
        if ((x * 0.5 + r * 3 + c * 5) % 7 < 3) {
          box(ctx, x + 6 + c * 13, GROUND - h + 8 + r * 15, 5, 7, 'rgba(255,255,255,.07)', 1);
        }
      }
    }
  }
}

function ground(ctx) {
  line(ctx, 20, GROUND, STAGE_W - 20, GROUND, 2, 'rgba(255,255,255,.22)');
}

function glow(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = alpha == null ? 0.5 : alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function heart(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 16, s / 16);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-12, -3, -7, -12, 0, -6);
  ctx.bezierCurveTo(7, -12, 12, -3, 0, 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function blonde(ctx, x, y, r, facing, sway = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  const gold = ctx.createLinearGradient(-r, 0, r, 0);
  gold.addColorStop(0, '#c58732');
  gold.addColorStop(.48, '#fff1a5');
  gold.addColorStop(1, '#edbb5d');
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(r * .8, -r * .55);
  ctx.bezierCurveTo(r * .4, -r * 1.55, -r * 1.35, -r * 1.25, -r * 1.25, 0);
  ctx.bezierCurveTo(-r * 1.2, r, -r * .8, r * 2, -r * 1.55 + sway, r * 2.9);
  ctx.bezierCurveTo(-r * .1 + sway, r * 2.7, -r * .35, r * 1.5, -r * .25, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ---------- stick figure ---------- */

/* Draws a stick person standing at (x, groundY). Returns joint anchors so a
   scene can attach props (pencil, cup, label) to the figure. */
function person(ctx, o) {
  const h = o.h || 80;
  const x = o.x;
  const y = o.y;
  const f = o.facing || 1;
  const col = o.color || C.cyan;
  const limbC = o.limbColor || col;
  const w = o.limbW || Math.max(3, h * 0.055);
  const lean = o.lean || 0;
  const hip = [x, y - h * 0.44 + (o.crouch || 0)];
  const torsoL = h * 0.34;
  const sh = [hip[0] + Math.sin(lean) * torsoL, hip[1] - Math.cos(lean) * torsoL];
  const headR = h * 0.13;
  const head = [sh[0] + Math.sin(lean) * h * 0.17, sh[1] - Math.cos(lean) * h * 0.17];
  const armU = h * 0.23;
  const armL = h * 0.23;
  const legU = h * 0.23;
  const legL = h * 0.23;
  const A = o.alpha == null ? 1 : o.alpha;

  // feet
  const step = o.step == null ? 12 : o.step;
  const stance = o.stance == null ? 8 : o.stance;
  let feet;
  if (o.legPhase == null) {
    feet = [[x + f * stance, y], [x - f * stance * 0.7, y]];
  } else {
    const p = o.legPhase;
    feet = [
      [x + Math.sin(p) * step * f, y - Math.max(0, Math.cos(p)) * 8],
      [x + Math.sin(p + Math.PI) * step * f, y - Math.max(0, Math.cos(p + Math.PI)) * 8]
    ];
  }

  const handF = o.armF || [sh[0] + f * 10, sh[1] + armU + armL - 6];
  const handB = o.armB || [sh[0] - f * 8, sh[1] + armU + armL - 10];
  const kb = f > 0 ? -1 : 1;
  const eb = o.armBend == null ? (f > 0 ? 1 : -1) : o.armBend;

  // back limbs (dimmer)
  const saveA = ctx.globalAlpha;
  ctx.globalAlpha = A * 0.55;
  limb(ctx, hip[0], hip[1], feet[1][0], feet[1][1], legU, legL, kb, w, limbC);
  limb(ctx, sh[0], sh[1], handB[0], handB[1], armU, armL, eb, w, limbC);
  // torso
  ctx.globalAlpha = A;
  line(ctx, hip[0], hip[1], sh[0], sh[1], w * 1.15, col);
  // front limbs
  limb(ctx, hip[0], hip[1], feet[0][0], feet[0][1], legU, legL, kb, w, limbC);
  limb(ctx, sh[0], sh[1], handF[0], handF[1], armU, armL, eb, w, limbC);

  // head
  if (o.head === 'house') {
    buildingHead(ctx, head[0], head[1] + headR, headR * 2.6, col, C.lime, o.front);
  } else if (o.head !== 'none') {
    blonde(ctx, ...head, headR, f, Math.sin(o.legPhase || 0) * 3);
    circle(ctx, head[0], head[1], headR * .83, col, true);
    // visor / eye on the facing side
    ctx.fillStyle = '#0b0f1a';
    ctx.beginPath();
    ctx.arc(head[0] + f * headR * 0.4, head[1] - headR * 0.1, Math.max(1.4, headR * 0.22), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = saveA;
  return { hip, sh, head, headR, handF, handB, feet };
}

/* Building used as a head: the "firma" has a house for a brain. */
function buildingHead(ctx, cx, baseY, s, color, win, front = 0) {
  const w = s * lerp(.72, .96, front);
  const x = cx - w / 2;
  const y = baseY - s;
  box(ctx, x, y, w, s, color, 2);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - 4, y + 1);
  ctx.lineTo(cx + s * .18 * (1 - front), y - s * 0.32);
  ctx.lineTo(x + w + 4, y + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = win;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      ctx.fillRect(x + w * 0.18 + c * w * 0.42, y + s * 0.34 + r * s * 0.3, w * 0.2, s * 0.16);
    }
  }
  if (front > 0) {
    ctx.save();
    ctx.globalAlpha *= front;
    // Centered pupils in both upstairs windows face the reader.
    for (const offset of [.28, .70]) {
      circle(ctx, x + w * offset, y + s * .42, s * .045, '#121729', true);
    }
    line(ctx, cx - 2, y + s * .63, cx + 2, y + s * .63, 1.5, '#121729');
    ctx.restore();
  }
}

/* ---------- scene: firma ---------- */

function desk(ctx, x, w, top) {
  box(ctx, x, top, w, 6, '#82909c', 2);
  box(ctx, x + 5, top + 6, 5, GROUND - top - 6, '#536171', 2);
  box(ctx, x + w - 10, top + 6, 5, GROUND - top - 6, '#536171', 2);
}

function inkLine(ctx, x, y, w, prog, color) {
  if (prog <= 0) return;
  const n = Math.max(2, Math.floor(26 * prog));
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const u = (i / 26);
    const px = x + u * w;
    const py = y + Math.sin(u * 20) * 1.6;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.stroke();
}

const firma = {
  dur: 10.4,
  draw(ctx, t) {
    skyline(ctx);
    ground(ctx);
    desk(ctx, 300, 130, 168);
    const walking = t < 1.6;
    const x = lerp(-28, 284, ease(seg(t, 0, 1.6)));
    const second = t >= 4.5;
    const writing = seg(t, second ? 4.5 : 1.7, second ? 6.5 : 3.65);
    const drop = ease(seg(t, 3.7, 4.5));
    const crumple = ease(seg(t, 6.5, 7.3));
    const throwPaper = ease(seg(t, 7.55, 8.25));
    const hand = walking ? undefined : t >= 8.25 ? [304 + 24 * seg(t, 8.25, 10), 155 + Math.sin(t * 25) * 2] : [
      lerp(304 + writing * 22, 298, crumple) + Math.sin(t * 24) * (1 - crumple),
      lerp(155 + 2 * Math.sin(t * 24), 137, crumple)
    ];
    const front = ease(seg(t, 8.1, 8.52));
    const writer = person(ctx, { x, y: GROUND, h: 86, lean: .21 * (1 - front), stance: 8 + 4 * front, front, head: 'house', legPhase: walking ? t * 13 : null,
      armF: hand, armB: crumple > 0 && throwPaper < 1 ? [292, 138] : undefined });
    txt(ctx, 'firma', writer.head[0], writer.head[1] - 40, 16, C.lime);
    if (hand && (crumple === 0 || t >= 8.25)) line(ctx, hand[0], hand[1] - 5, hand[0] + 4, hand[1] + 6, 3, C.orange);

    function sheet(x, y, angle, progress) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      box(ctx, -19, -6, 38, 12, C.white, 2);
      inkLine(ctx, -15, -2, 30, seg(progress, 0, .5), '#586787');
      inkLine(ctx, -15, 3, 30, seg(progress, .5, 1), '#586787');
      ctx.restore();
    }
    if (t > 1.55) sheet(322 + drop * 120, 161 + drop * 44, drop * 3.1, second ? 1 : writing);
    if (second && crumple < 1) {
      sheet(lerp(322, 298, crumple), lerp(161, 137, crumple), crumple, writing);
    }
    if (crumple > 0 && throwPaper < 1) {
      const bx = lerp(298, 340, throwPaper);
      const by = 137 - Math.sin(throwPaper * Math.PI) * 32;
      const r = (5 + crumple * 4) * (1 + throwPaper * 13);
      ctx.save();
      ctx.globalAlpha = 1 - seg(throwPaper, .8, 1);
      ctx.translate(bx, by);
      ctx.rotate(throwPaper * 5);
      ctx.fillStyle = C.white;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        const edge = r * (i % 2 ? .78 : 1);
        ctx.lineTo(Math.cos(a) * edge, Math.sin(a) * edge);
      }
      ctx.closePath();
      ctx.fill();
      line(ctx, -r * .6, -r * .4, r * .25, r * .6, 2, '#9aacc4');
      ctx.restore();
    }
    if (t >= 8.25) {
      sheet(320, 161, 0, seg(t, 8.25, 10));
      const message = 'Snad jsem tě netrefila, sry';
      txt(ctx, message.slice(0, Math.ceil(message.length * seg(t, 8.35, 10))), 320, 61, 22, C.white);
      line(ctx, 150, 81, 150 + 340 * seg(t, 8.35, 10), 81, 2, C.cyan);
    }
  }
};

const doomArt = new Image();
doomArt.src = new URL('./article-doom.jpg', import.meta.url);

const doom = {
  dur: 8,
  draw(ctx, t) {
    skyline(ctx);
    ground(ctx);
    desk(ctx, 259, 302, 168);
    // Upholstered chair with a back, a visible seat and two floor supports.
    box(ctx, 180, 126, 18, 49, '#4c5b77', 7);
    box(ctx, 183, 128, 12, 39, '#768ab0', 5);
    box(ctx, 186, 168, 49, 9, '#768ab0', 4);
    line(ctx, 194, 176, 190, GROUND, 5, '#536171');
    line(ctx, 226, 176, 231, GROUND, 5, '#536171');
    // Small side shelf keeps the mug within reach of the chair.
    box(ctx, 237, 168, 22, 5, '#82909c', 2);
    line(ctx, 244, 174, 244, GROUND, 4, '#536171');
    const progress = seg(t, .55, 5.4);
    box(ctx, 344, 48, 209, 111, '#788797', 6);
    box(ctx, 350, 54, 197, 99, '#181725', 3);
    if (doomArt.complete && doomArt.naturalWidth) ctx.drawImage(doomArt, 350, 54, 197, 93);
    box(ctx, 350, 125, 197, 28, '#12141e', 2);
    txt(ctx, progress < 1 ? 'NAČÍTÁM… ' + Math.floor(progress * 100) + ' %' : 'PŘIPRAVENO HRÁT', 449, 135, 12, C.white);
    box(ctx, 361, 145, 175, 4, '#454859', 2);
    box(ctx, 361, 145, progress * 175, 4, C.orange, 2);
    box(ctx, 436, 159, 25, 9, '#788797', 2);

    const lift = ease(seg(t, .35, 1.45));
    const hip = [211, 165];
    const shoulder = [lerp(213, 201, lift), 137];
    const head = [shoulder[0] - 4, 123];
    const foot = [lerp(235, 264, lift), lerp(207, 163, lift)];
    limb(ctx, ...hip, foot[0] - 4, foot[1] + 2, 29, 28, -1, 5, '#267f9a');
    limb(ctx, ...hip, ...foot, 29, 28, -1, 5, C.cyan);
    line(ctx, foot[0] - 4, foot[1] + 2, foot[0] + 4, foot[1] + 3, 6, '#ae309a');
    line(ctx, ...foot, foot[0] + 8, foot[1] + 3, 7, C.pink);
    line(ctx, ...hip, ...shoulder, 7, C.cyan);
    blonde(ctx, ...head, 12, 1);
    circle(ctx, ...head, 10, C.cyan, true);
    line(ctx, head[0] + 1, 121, head[0] + 9, 121, 3, '#101728');

    const sip = ease(seg(t, 2.3, 3.1)) * (1 - ease(seg(t, 4.8, 5.6)));
    const cup = [lerp(239, head[0] + 15, sip), lerp(161, 126, sip)];
    limb(ctx, ...shoulder, cup[0] - 3, cup[1] + 4, 23, 23, 1, 5, C.cyan);
    ctx.save();
    ctx.translate(...cup);
    ctx.rotate(-sip * .22);
    strokeBox(ctx, 4, -4, 7, 8, 3, C.lime);
    box(ctx, -6, -6, 13, 13, C.lime, 3);
    for (let i = 0; i < 3; i++) {
      const rise = (t * 12 + i * 7) % 22;
      ctx.globalAlpha = 1 - rise / 22;
      line(ctx, i * 3 - 3, -8 - rise, i * 3 - 1 + Math.sin(t * 4 + i), -13 - rise, 1.3, C.white);
    }
    ctx.restore();
  }
};

/* ---------- scene: napad ---------- */

function bulb(ctx, x, y, r, color, on) {
  if (on > 0.05) glow(ctx, x, y, r * 2.6, color, 0.32 * on);
  circle(ctx, x, y, r, color, true);
  // filament
  ctx.strokeStyle = '#0b0f1a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 3, y + 2);
  ctx.lineTo(x - 1, y - 3);
  ctx.lineTo(x + 1, y + 2);
  ctx.lineTo(x + 3, y - 3);
  ctx.stroke();
  // base
  box(ctx, x - 4, y + r - 1, 8, 6, 'rgba(255,255,255,.65)', 1);
  // rays
  if (on > 0.4) {
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.3;
      line(ctx, x + Math.cos(a) * (r + 4), y + Math.sin(a) * (r + 4),
        x + Math.cos(a) * (r + 9), y + Math.sin(a) * (r + 9), 2, color);
    }
  }
}

const PRODUCTS = [
  ['Laya World', 'game'], ['MORFIAI', 'web'], ['MahovicArt.cz', 'shop'], ['MILO', 'assistant'],
  ['Asset Engine', 'asset'], ['Commander', 'command'], ['AI kamarád\npro autisty', 'companion'], ['MinoBuddy', 'mino']
];

function projectPolygon(ctx, points, fill, stroke) {
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function productIcon(ctx, type, color) {
  if (type === 'game') {
    box(ctx, -19, -9, 38, 19, color, 8);
    line(ctx, -13, 0, -5, 0, 2, '#121729');
    line(ctx, -9, -4, -9, 4, 2, '#121729');
    circle(ctx, 9, 0, 3, '#121729', true);
  } else if (type === 'web' || type === 'shop') {
    strokeBox(ctx, -19, -13, 38, 26, 4, color);
    box(ctx, -19, -13, 38, 6, color, 2);
    for (let i = 0; i < 3; i++) box(ctx, -14 + i * 10, -3, 8, 10, color, 2);
    if (type === 'shop') box(ctx, -22, -8, 44, 6, C.orange, 2);
  } else if (type === 'asset') {
    projectPolygon(ctx, [[0,-15],[17,-7],[17,9],[0,17],[-17,9],[-17,-7]], '#20283f', color);
    line(ctx, -17, -7, 0, 1, 2, color);
    line(ctx, 0, 1, 17, -7, 2, color);
    line(ctx, 0, 1, 0, 17, 2, color);
  } else if (type === 'command') {
    strokeBox(ctx, -20, -13, 40, 26, 5, color, 2);
    for (const [i, w] of [15, 23, 18].entries()) {
      circle(ctx, -13, -7 + i * 7, 2, color, true);
      box(ctx, -7, -8 + i * 7, w, 2, color, 1);
    }
  } else if (type === 'assistant') {
    box(ctx, -17, -9, 34, 20, color, 7);
    circle(ctx, -6, 0, 3, '#121729', true);
    circle(ctx, 6, 0, 3, '#121729', true);
    line(ctx, 0, -8, 0, -16, 2, color);
    circle(ctx, 0, -16, 3, color, true);
  } else {
    strokeBox(ctx, -19, -13, 38, 24, 8, color, 2);
    line(ctx, -9, 11, -13, 16, 2, color);
    if (type === 'mino') {
      star(ctx, 0, -1, color, 9);
    } else {
      circle(ctx, -4, -3, 5, color, true);
      circle(ctx, 4, -3, 5, color, true);
      projectPolygon(ctx, [[-8,-2],[8,-2],[0,7]], color);
    }
  }
}

const napad = {
  dur: 8,
  draw(ctx, t) {
    skyline(ctx);
    ground(ctx);
    const wave = Math.sin(t * 7) * (1 - seg(t, 6.2, 7));
    person(ctx, { x: 54, y: GROUND, h: 84, color: C.pink,
      armF: [82, 130 + wave * 7], armB: [63, 157] });
    PRODUCTS.forEach(([name, type], i) => {
      const start = .3 + i * .62;
      if (t <= start) return;
      const x = 157 + (i % 4) * 131;
      const y = 64 + Math.floor(i / 4) * 94;
      const change = seg(t, start + .55, start + 1.06);
      const color = [C.lime, C.cyan, C.orange, C.pink][i % 4];
      ctx.save();
      ctx.translate(x, y);
      if (change < 1) {
        ctx.globalAlpha = seg(t, start, start + .15) * (1 - change);
        bulb(ctx, 0, 0, 12, color, 1);
      }
      if (change > 0) {
        ctx.globalAlpha = change;
        ctx.scale(back(change), back(change));
        box(ctx, -62, -26, 124, 66, '#181d32', 8);
        strokeBox(ctx, -62, -26, 124, 66, 8, color, 1.2);
        productIcon(ctx, type, color);
        const label = name.split('\n');
        label.forEach((text, row) => txt(ctx, text, 0, label.length === 1 ? 27 : 21 + row * 14, 14, C.white));
      }
      ctx.restore();
    });
  }
};

function workstation(ctx, x, top, color, t, active) {
  desk(ctx, x, 106, top);
  box(ctx, x + 29, top - 49, 65, 37, '#82909c', 4);
  box(ctx, x + 33, top - 45, 57, 29, '#101728', 2);
  box(ctx, x + 59, top - 12, 7, 12, '#82909c', 2);
  box(ctx, x + 10, top - 4, 35, 4, color, 2);
  for (let i = 0; i < 3; i++) {
    const width = active ? 10 + ((Math.floor(t * 7) + i * 9) % 36) : 8;
    box(ctx, x + 39, top - 39 + i * 7, width, 2, color, 1);
  }
}

const dcera = {
  dur: 8,
  draw(ctx, t) {
    skyline(ctx);
    ground(ctx);
    workstation(ctx, 166, 172, C.pink, t, true);
    person(ctx, { x: 144, y: GROUND, h: 90, color: C.pink, lean: .16,
      armF: [178, 165 + Math.sin(t * 16) * 2], armB: [173, 164 - Math.sin(t * 16) * 2] });

    const arrive = ease(seg(t, .45, 2.1));
    const fetch = ease(seg(t, 3.1, 4.2));
    const slide = ease(seg(t, 4.2, 5.9));
    const deskX = lerp(652, 367, slide);
    const settle = ease(seg(t, 5.9, 6.35));
    const daughterX = t < 4.2 ? lerp(lerp(670, 319, arrive), 616, fetch) : deskX - 36 + 13 * settle;
    const moving = (arrive > 0 && arrive < 1) || (fetch > 0 && fetch < 1) || (slide > 0 && slide < 1);
    const typing = t >= 5.9;
    workstation(ctx, deskX, 177, C.lime, t, typing);
    person(ctx, { x: daughterX, y: GROUND, h: 73, color: C.lime,
      facing: t < 3.1 ? -1 : 1, lean: t < 3.1 ? -.14 : .25,
      legPhase: moving ? t * 14 : null,
      armF: t >= 4.2 ? [typing ? deskX + 12 : deskX, 174 + (typing ? Math.sin(t * 18) * 2 : 0)] : undefined });
    if (t > 2 && t < 3.2) {
      box(ctx, 256, 73, 126, 34, C.white, 8);
      line(ctx, 314, 105, 318, 114, 5, C.white);
      txt(ctx, 'Já chci taky!', 319, 91, 14, '#141a26');
    }
    if (typing) heart(ctx, 307, 112, 15 * back(seg(t, 5.9, 6.4)), C.pink);
  }
};

/* ---------- scene: armada ---------- */

function robot(ctx, x, phase, salute, alpha, color) {
  const w = 44;
  const h = 54;
  const top = GROUND - h;
  ctx.save();
  ctx.globalAlpha = alpha;
  // legs
  const lp = phase;
  limb(ctx, x, top + h * 0.6, x - 10 + Math.sin(lp) * 8, GROUND, 12, 12, -1, 5, color);
  limb(ctx, x, top + h * 0.6, x + 10 - Math.sin(lp) * 8, GROUND, 12, 12, -1, 5, color);
  // body
  box(ctx, x - w / 2, top + 8, w, h * 0.55, color, 6);
  box(ctx, x - w / 2 + 6, top + 14, w - 12, 8, 'rgba(11,15,26,.6)', 2);
  // head
  box(ctx, x - 13, top - 6, 26, 18, color, 4);
  box(ctx, x - 8, top, 16, 5, C.cyan, 2);
  // antenna
  line(ctx, x, top - 6, x, top - 16, 2, 'rgba(255,255,255,.6)');
  circle(ctx, x, top - 18, 3.5, C.pink, true);
  // arms
  if (salute > 0.5) {
    limb(ctx, x + w / 2 - 4, top + 14, x + 6, top - 4, 14, 14, 1, 5, color);
    limb(ctx, x - w / 2 + 4, top + 14, x - 14, top + 34, 14, 14, -1, 5, color);
  } else {
    limb(ctx, x + w / 2 - 4, top + 14, x + 20, top + 40, 14, 14, 1, 5, color);
    limb(ctx, x - w / 2 + 4, top + 14, x - 20, top + 40, 14, 14, -1, 5, color);
  }
  ctx.restore();
}

const AGENTS = ['Qwen', 'Gemma', 'Pi', 'Codex', 'Claude', 'Hermes', 'DeepSeek', 'Argon', 'Gemini', 'Nemotron'];

const armada = {
  dur: 7.2,
  draw(ctx, t) {
    skyline(ctx);
    ground(ctx);
    AGENTS.forEach((name, i) => {
      const rank = Math.floor(i / 5);
      const p = ease(seg(t, .25 + i * .21, 1.6 + i * .21));
      const x = lerp(-42, 58 + (i % 5) * 99, p);
      const color = [C.violet, C.cyan, C.lime, C.pink, C.orange][i % 5];
      const salute = seg(t, 4.4 + i * .12, 4.7 + i * .12);
      ctx.save();
      ctx.translate(0, rank ? 0 : -104);
      robot(ctx, x, p > 0 && p < 1 ? t * 14 + i : 0, salute, p, color);
      ctx.globalAlpha = p;
      txt(ctx, name, x, 124, 14, C.white);
      ctx.restore();
    });

    const x = lerp(667, 575, ease(seg(t, 2.6, 4)));
    const pose = ease(seg(t, 4, 4.5));
    const general = person(ctx, { x, y: GROUND - 4, h: 94, facing: -1, color: '#cc5268',
      lean: -.06, legPhase: t > 2.6 && t < 4 ? t * 12 : null,
      armF: [x - lerp(19, 43, pose), lerp(164, 141, pose)] });
    const [sx, sy] = general.sh;
    const [hx, hy] = general.hip;
    box(ctx, sx - 12, sy - 2, 23, hy - sy + 8, '#85354e', 4);
    line(ctx, sx - 12, sy, sx - 4, sy, 4, '#ffda8d');
    line(ctx, sx + 4, sy, sx + 11, sy, 4, '#ffda8d');
    line(ctx, sx - 8, sy + 3, hx + 6, hy - 3, 3, '#ffda8d');
    box(ctx, hx - 11, hy - 3, 23, 5, '#211627', 1);
    general.feet.forEach(([fx, fy]) => {
      line(ctx, fx + 3, fy - 3, fx - 8, fy + 2, 4, C.pink);
      line(ctx, fx + 3, fy - 2, fx + 3, fy + 3, 2, C.pink);
    });
    box(ctx, general.head[0] - 13, general.head[1] - 15, 25, 8, '#85354e', 3);
    box(ctx, general.head[0] - 17, general.head[1] - 9, 29, 3, '#ffda8d', 1);
  }
};

/* ---------- scene: slozite ---------- */

function tanglePath(cx, cy, n) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const a = u * Math.PI * 7;
    const r = 30 + 16 * Math.sin(u * 9.7) + 9 * Math.cos(u * 5.3);
    pts.push([cx + Math.cos(a) * r * 1.3, cy + Math.sin(a) * r * 0.9]);
  }
  return pts;
}
const TANGLE = tanglePath(300, 138, 240);

function apartment(ctx, x, w, h, prog, seed) {
  ctx.save();
  const top = GROUND - h;
  box(ctx, x, top, w, h, 'rgba(255,255,255,.14)', 3);
  box(ctx, x, top, w, 4, 'rgba(255,255,255,.3)', 2);
  const rows = Math.floor((h - 14) / 14);
  const cols = Math.floor((w - 10) / 13);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = ((r * 7 + c * 5 + seed) % 5) < 2;
      const p = clamp(prog * rows - r, 0, 1);
      if (p <= 0) continue;
      ctx.globalAlpha = p;
      box(ctx, x + 7 + c * 13, top + 9 + r * 14, 7, 9,
        lit ? 'rgba(255,220,120,.9)' : 'rgba(255,255,255,.22)', 1);
    }
  }
  ctx.restore();
}

const slozite = {
  dur: 6.5,
  draw(ctx, t) {
    const A = seg(t, 0, 0.4);
    ctx.globalAlpha = A;
    skyline(ctx);
    ground(ctx);

    // simple input box
    box(ctx, 36, 118, 96, 46, 'rgba(255,255,255,.1)', 6);
    box(ctx, 38, 120, 92, 42, 'rgba(11,15,26,.7)', 5);
    strokeBox(ctx, 38, 120, 92, 42, 5, C.cyan, 2);
    txt(ctx, 'VSTUP', 84, 134, 13, C.cyan);
    txt(ctx, 'jednoduchý', 84, 152, 9, 'rgba(255,255,255,.55)');

    // the clean line that enters the mess
    const inP = ease(seg(t, 0.7, 1.5));
    if (inP > 0) line(ctx, 132, 141, 132 + inP * 70, 141, 3, C.cyan);

    // the tangle draws itself
    const tp = ease(seg(t, 1.5, 3.6));
    if (tp > 0) {
      const n = Math.max(2, Math.floor(TANGLE.length * tp));
      ctx.strokeStyle = C.violet;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const [px, py] = TANGLE[i];
        if (i) ctx.lineTo(px, py);
        else ctx.moveTo(px, py);
      }
      ctx.stroke();
      // a "?" of confusion grows above the mess
      if (t > 2.4) {
        const s = back(seg(t, 2.4, 2.9));
        ctx.globalAlpha = A * seg(t, 2.4, 2.7);
        txt(ctx, '?', 300, 62 - s * 4, 26 * Math.min(1, s), C.pink);
        ctx.globalAlpha = A;
      }
    }

    // exit line to the output
    const outP = ease(seg(t, 3.6, 4.0));
    if (outP > 0) line(ctx, 372, 141, 372 + outP * 48, 141, 3, C.lime);

    // the output: a block of flats
    const buildP = ease(seg(t, 4.0, 5.0));
    if (buildP > 0) {
      ctx.save();
      ctx.translate(440, GROUND);
      ctx.scale(1, buildP);
      ctx.translate(-440, -GROUND);
      apartment(ctx, 440, 52, 78, buildP * 1.4, 3);
      apartment(ctx, 500, 58, 100, buildP * 1.4, 7);
      apartment(ctx, 566, 48, 64, buildP * 1.4, 11);
      ctx.restore();
    }

    // cat and dog who live there
    if (t > 4.9) {
      const s = back(seg(t, 4.9, 5.3));
      ctx.save();
      ctx.translate(408, GROUND);
      ctx.scale(s, s);
      // cat
      ctx.fillStyle = C.pink;
      ctx.beginPath();
      ctx.ellipse(0, -9, 13, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(11, -16, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(7, -21); ctx.lineTo(8, -28); ctx.lineTo(12, -22); ctx.closePath();
      ctx.moveTo(13, -22); ctx.lineTo(16, -28); ctx.lineTo(18, -21); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = C.pink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.quadraticCurveTo(-22, -14, -20, -24);
      ctx.stroke();
      ctx.fillStyle = '#0b0f1a';
      ctx.beginPath();
      ctx.arc(9, -16, 1.5, 0, Math.PI * 2);
      ctx.arc(14, -16, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (t > 5.2) {
      const s = back(seg(t, 5.2, 5.6));
      ctx.save();
      ctx.translate(608, GROUND);
      ctx.scale(s, s);
      // dog
      ctx.fillStyle = C.orange;
      ctx.beginPath();
      ctx.ellipse(0, -9, 12, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(10, -17, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(6, -21, 3, 5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = C.orange;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-11, -11);
      ctx.quadraticCurveTo(-17, -18, -14, -24);
      ctx.stroke();
      ctx.fillStyle = '#0b0f1a';
      ctx.beginPath();
      ctx.arc(12, -18, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // A miniature neighborhood comes to life around the buildings.
    const reveal = ease(seg(t, 4.4, 5.7));
    ctx.save();
    ctx.globalAlpha = reveal;
    for (let i = 0; i < 7; i++) {
      const x = 396 + i * 35;
      const y = 29 + (i * 17) % 37;
      const twinkle = 3 + 2 * (1 + Math.sin(t * 6 + i));
      line(ctx, x - twinkle, y, x + twinkle, y, 1.5, '#ffda8d');
      line(ctx, x, y - twinkle, x, y + twinkle, 1.5, '#ffda8d');
    }
    for (const x of [441, 558]) {
      const drift = x + (t - 4.4) * 5;
      box(ctx, drift - 17, 81, 43, 10, '#afc5ec', 5);
      circle(ctx, drift - 3, 81, 9, '#afc5ec', true);
      circle(ctx, drift + 9, 79, 11, '#afc5ec', true);
    }
    ctx.restore();
    const walk = ease(seg(t, 5.05, 6.35));
    if (walk > 0) {
      person(ctx, { x: lerp(449, 492, walk), y: GROUND, h: 37, color: C.orange, alpha: reveal,
        legPhase: walk < 1 ? t * 12 : null });
      person(ctx, { x: lerp(581, 548, walk), y: GROUND, h: 32, color: C.pink, facing: -1,
        alpha: reveal, legPhase: walk < 1 ? t * 12 : null });
      line(ctx, 526, 185, 526, GROUND, 4, '#ad7754');
      circle(ctx, 526, 183, 11, '#84d67a', true);
      circle(ctx, 533, 177, 8, '#b9ef93', true);
    }

    // observer watching the neighborhood take shape
    person(ctx, {
      x: 176, y: GROUND, h: 74, facing: 1, color: C.cyan,
      lean: -0.04, armF: [188, GROUND - 62], armB: [166, GROUND - 40], alpha: A
    });
    ctx.globalAlpha = 1;
  }
};


/* ---------- Chronicle additions ---------- */

function speech(ctx, text, x, y, w, color) {
  box(ctx, x - w / 2, y - 18, w, 36, '#171329', 10);
  strokeBox(ctx, x - w / 2, y - 18, w, 36, 10, color, 1.5);
  txt(ctx, text, x, y, 17, color);
}

function star(ctx, x, y, color, r = 11) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5 - Math.PI / 2;
    const d = i % 2 ? r * .46 : r;
    ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function chronicleStage(ctx, color) {
  skyline(ctx);
  glow(ctx, 324, 122, 142, color, .17);
  ground(ctx);
}

// Two deliberately mechanical silhouettes, kept local to the rating sketch.
function ratingAndroid(ctx, x, col, phase, point, prop, pose = {}) {
  const y = GROUND;
  const bob = phase == null ? 0 : Math.abs(Math.sin(phase)) * 3;
  const headY = y - 104 - bob;
  const sh = y - 74 - bob;
  const hip = y - 43 - bob;
  for (const side of [-1, 1]) {
    const stride = phase == null ? 0 : Math.sin(phase) * 13 * side;
    const lift = phase == null ? 0 : Math.max(0, Math.cos(phase) * side) * 8;
    const knee = [x + side * 11 + stride / 2, y - 24];
    const foot = [x + side * 12 + stride, y - lift];
    line(ctx, x + side * 8, hip, ...knee, 8, '#323c5a');
    line(ctx, ...knee, ...foot, 7, '#44506d');
    circle(ctx, ...knee, 4, col, true);
    box(ctx, foot[0] - 8, foot[1] - 5, 16, 5, col, 2);
  }

  const arm = (side, hand) => {
    const shoulder = [x + side * 18, sh];
    const elbow = [shoulder[0] * .53 + hand[0] * .47 + side * 6,
      shoulder[1] * .53 + hand[1] * .47 + 7];
    line(ctx, ...shoulder, ...elbow, 9, '#35405d');
    line(ctx, ...elbow, ...hand, 8, '#505b79');
    circle(ctx, ...shoulder, 6, col, true);
    circle(ctx, ...elbow, 4, col, true);
    circle(ctx, ...hand, 5, col, true);
  };
  const hand = prop === 'front' ? [x + 32, sh - 4] : [x + 29, sh + 33];
  arm(1, pose.right || hand);
  arm(-1, point || pose.left || [x - 26, sh + 36]);
  if (point) line(ctx, ...point, point[0] - 5, point[1] - 10, 4, col);

  box(ctx, x - 19, sh - 8, 38, 37, '#171e32', 5);
  strokeBox(ctx, x - 19, sh - 8, 38, 37, 5, col, 2);
  line(ctx, x - 9, sh + 19, x + 9, sh + 19, 3, col);
  circle(ctx, x, sh + 7, 4, col, true);
  box(ctx, x - 23, headY - 13, 46, 32, '#191f35', 7);
  strokeBox(ctx, x - 23, headY - 13, 46, 32, 7, col, 2);
  box(ctx, x - 17, headY - 7, 34, 15, '#080c1a', 5);
  for (const dx of [-8, 8]) box(ctx, x + dx - 3, headY - 4, 6, 8, col, 2);
  line(ctx, x + 11, headY - 13, x + 16, headY - 23, 3, col);
  circle(ctx, x + 16, headY - 23, 4, col, true);

  if (prop) ratingToy(ctx, hand[0], hand[1], prop === 'front');
}

function ratingToy(ctx, x, y, front) {
  // Oversized rounded carnival prop; never flashes or fires.
  const coral = '#ffae64';
  if (front) {
    box(ctx, x - 6, y, 13, 17, C.pink, 5);
    circle(ctx, x, y - 8, 18, C.pink, true);
    circle(ctx, x, y - 8, 13, coral, true);
    circle(ctx, x, y - 8, 9, '#191027', true);
    star(ctx, x, y - 8, '#ffe086', 6);
  } else {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(.67);
    box(ctx, -8, -4, 13, 15, C.pink, 4);
    box(ctx, -12, -16, 33, 17, C.pink, 6);
    box(ctx, 14, -17, 10, 19, coral, 5);
    star(ctx, 2, -8, '#ffe086', 5);
    ctx.restore();
  }
}

const hodnoceni = {
  dur: 4.7,
  draw(ctx, t, vote = 0) {
    chronicleStage(ctx, vote === 5 ? C.lime : C.pink);
    const walk = vote ? ease(seg(t, 1.10, 2.45)) : 0;
    const showPoint = vote && t >= 2.45;
    box(ctx, 177, 24, 286, 77, '#101725', 11);
    strokeBox(ctx, 177, 24, 286, 77, 11, C.cyan, 1.4);
    txt(ctx, 'FORMULÁŘ 05/05', 320, 44, 13, C.cyan);
    if (showPoint) circle(ctx, 404, 74, 20, C.lime, false);
    for (let i = 0; i < 5; i++) {
      star(ctx, 236 + i * 42, 74, i < vote || !vote || (i === 4 && showPoint) ? '#ffe086' : '#59617a');
    }

    person(ctx, { x: 101, y: GROUND, h: 82, color: C.lime, facing: 1 });
    txt(ctx, 'AUTORKA', 101, GROUND + 18, 12, C.lime);
    const x = lerp(265, 448, walk);
    ratingAndroid(ctx, x, C.pink, walk > 0 && walk < 1 ? t * 23 : null,
      showPoint ? [411, 100] : null, !vote || t < 1.10 ? 'front' : 'side');
    ratingAndroid(ctx, 545, C.cyan, null, null, null);

    if (showPoint) {
      speech(ctx, vote === 5 ? 'VÝBORNĚ. STANDARD SPLNĚN.' : 'PÁTÁ JE TADY. TAHLE!',
        335, 234, 278, vote === 5 ? C.lime : C.pink);
    } else {
      speech(ctx, 'Útvar kontroly hvězdiček', 335, 234, 270, C.lime);
    }
  }
};

function bicycle(ctx, x, y, a, angle) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  const c = C.cyan;
  for (const dx of [-28,28]) {
    circle(ctx,dx,0,19,c,false);
    for (let k=0;k<4;k++) {
      const p=a+k*Math.PI/2;
      line(ctx,dx,0,dx+17*Math.cos(p),17*Math.sin(p),1.1,C.dim);
    }
  }
  for(const [x1,y1,x2,y2] of [[-28,0,-12,-30],[-12,-30,1,0],[1,0,-28,0],[1,0,21,-24],[21,-24,28,0],[-12,-30,21,-24],[21,-24,18,-35],[-18,-32,-7,-32],[17,-35,26,-35]]) {
    line(ctx,x1,y1,x2,y2,2.1,c);
  }
  ctx.restore();
}

// Laya's silhouette shares Vaelith's tall, pointed wings, not her face or hair.
function chronicleLaya(ctx, o, t) {
  const scale = o.h / 82;
  const lean = o.lean || 0;
  const x = o.x + Math.sin(lean) * o.h * .34;
  const y = o.y - o.h * .44 - Math.cos(lean) * o.h * .34 + (o.crouch || 0);
  const tilt = Math.sin(t * 3.2) * .10 + lean * .18;
  for (const [i, wing] of [ [0, -1], [1, 1] ]) {
    ctx.save();
    ctx.translate(x - 2 * scale, y + 6 * scale);
    ctx.scale(scale * wing * (i ? .60 : 1), scale);
    ctx.rotate(tilt - (i ? .27 : 0));
    ctx.beginPath();
    ctx.moveTo(1, 6);
    ctx.quadraticCurveTo(13, -20, 45, -40);
    ctx.lineTo(39, -15);
    ctx.quadraticCurveTo(37, -2, 48, 4);
    ctx.lineTo(34, 3);
    ctx.quadraticCurveTo(25, 4, 25, 19);
    ctx.lineTo(16, 11);
    ctx.quadraticCurveTo(8, 10, 1, 6);
    ctx.closePath();
    ctx.fillStyle = i ? '#3d3273' : '#382656';
    ctx.fill();
    ctx.strokeStyle = i ? '#a58dfa' : '#9d78ff';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    line(ctx, 3, 5, 39, -32, 1.8, '#b8a7ff');
    line(ctx, 17, -9, 33, 1, 1.25, '#9d78ff');
    line(ctx, 11, -3, 24, 10, 1.25, '#9d78ff');
    ctx.restore();
  }

  const body = person(ctx, { ...o, color: '#b3c9f2', limbColor: '#9aacf0', limbW: 5 * scale, head: 'none' });
  ctx.save();
  ctx.translate(...body.sh);
  ctx.scale(scale, scale);
  ctx.rotate(lean);
  projectPolygon(ctx, [[-10,-4],[0,-9],[11,-4],[8,3],[5,4],[4,21],[-5,21],[-9,7]],
    '#746ec4', '#afb5fa');
  projectPolygon(ctx, [[0,0],[4,5],[0,10],[-4,5]], '#82f5ed');
  ctx.restore();

  ctx.save();
  ctx.translate(...body.head);
  ctx.scale(scale, scale);
  projectPolygon(ctx, [[-14,-5],[-10,-14],[-1,-16],[10,-12],[14,-3],[6,9],[-8,10],[-14,3]],
    '#4e4b93', '#b7aaff');
  projectPolygon(ctx, [[-6,-6],[9,-7],[12,-2],[11,4],[3,9],[-5,7]], '#cadbf4');
  line(ctx, -8, -8, 7, -13, 2, '#7ce5f1');
  line(ctx, 4, -1, 8, -2, 2.3, '#34395a');
  line(ctx, -11, 0, -13, 8, 2, '#80dfe6');
  ctx.restore();
}

const layastones = {
  dur: 10.1,
  draw(ctx,t) {
    box(ctx,0,0,640,260,'#0b111f',0);
    glow(ctx,310,148,182,C.violet,.19);
    for(const [x,h] of [[37,70],[82,103],[126,65],[185,77],[257,92],[350,75],[432,100],[478,87],[555,104],[609,63]]){
      const base=GROUND-5;
      line(ctx,x,base-h*.6,x,base,3,'#222c42');
      for(let j=0;j<3;j++){
        const w=10+j*5;
        ctx.fillStyle=j%2?'#152c38':'#1a3444';ctx.beginPath();
        ctx.moveTo(x,base-h+j*h*.18);
        ctx.lineTo(x-w,base-h*.46+j*h*.18);
        ctx.lineTo(x+w,base-h*.46+j*h*.18);ctx.closePath();ctx.fill();
      }
    }
    ground(ctx);
    const rocks=[120,205,290,375,460], beats=rocks.map((_,i)=>.30+i*1.72);
    const step=Math.min(4,Math.max(0,Math.floor((t-.30)/1.72)));
    const u=t-beats[step];
    const walk=ease(seg(u,0,.50));
    const standX=rocks[step]-27;
    const stop=ease(seg(u,.46,.79))*(1-ease(seg(u,.86,1.35)));
    const x=lerp(step?rocks[step-1]-27:49,standX,walk);
    const lean=stop*.82, y=GROUND;
    const handX=lerp(x+15,rocks[step],ease(seg(u,.53,.80)));
    const handY=lerp(y-44,GROUND-7,ease(seg(u,.54,.79))*(1-ease(seg(u,.83,1.12))));
    function pebble(px,py,i,size=1){
      ctx.save();ctx.translate(px,py);ctx.scale(size,size);
      ctx.beginPath();ctx.moveTo(-10,2);ctx.lineTo(-7,-5);ctx.lineTo(1,-8);
      ctx.lineTo(9,-3);ctx.lineTo(11,3);ctx.lineTo(6,5);ctx.lineTo(-7,5);ctx.closePath();
      ctx.fillStyle=['#7b8faf','#91a3bb','#ab9cb6','#889db0','#8995b2'][i];ctx.fill();
      line(ctx,-5,-3,1,-5,1.3,'#d7e5ef');
      ctx.restore();
    }
    const count=beats.filter(b=>t>=b+1.23).length;
    rocks.forEach((p,i)=>{
      const s=t-beats[i];
      if(s<.83) pebble(p,GROUND-6,i);
      if(s>=.83&&s<1.23){
        const k=ease(seg(s,.83,1.23));
        pebble(lerp(handX,459+i*28,k),lerp(handY,49,k)-Math.sin(k*Math.PI)*21,i,1-.23*k);
      }
    });
    chronicleLaya(ctx,{x,y,h:82,lean,legPhase:walk>0&&walk<1?t*25:null,
      armF:[lerp(x+14,handX,stop),lerp(y-38,handY,stop)],armB:[x-17,y-37],stance:13,crouch:16*stop},t);
    box(ctx,415,15,184,80,'#142139',9);
    strokeBox(ctx,415,15,184,80,9,'#67558d',1.8);
    txt(ctx,'INVENTÁŘ',430,34,14,C.cyan,'left');
    txt(ctx,count+' / 5',585,34,14,C.lime,'right');
    rocks.forEach((_,i)=>{
      const p=448+i*28+.5;
      box(ctx,p-12,44,23,29,i<count?'#273452':'#182335',3);
      if(i<count) pebble(p-.5,59,i,.78);
    });
    txt(ctx,count===5?'PĚT. VŠECHNY NAŠLA SAMA.':'JEDEN KÁMEN PO DRUHÉM.',28,32,19,C.pink,'left');
    if(count===5)txt(ctx,'A pak si všimla kola…',28,55,15,C.white,'left');
  }
};

const layakolo = {
  dur: 6.7,
  draw(ctx, t) {
    chronicleStage(ctx, C.cyan);
    for(let i=0;i<5;i++){
      const p=ease(seg(t,.08+i*.1,.6+i*.1));
      if(p>0){
        const x=45+i*25, y=lerp(150,GROUND-7,p);
        box(ctx,x-8,y-5,16,10,i%2 ? '#8291a4' : '#66788f',4);
      }
    }
    txt(ctx,'5 KAMENŮ',93,183,12,C.lime);
    const second=t>=3.37, u=second ? t-3.37 : t;
    const drive=ease(seg(u,.55,1.52)), fall=ease(seg(u,1.52,2.22));
    const x=lerp(second?326:205,second?492:355,drive);
    bicycle(ctx,x,GROUND-19,drive*22,fall*.98);
    const px=x-11+48*fall, py=GROUND-42-9*Math.sin(fall*Math.PI)+25*fall;
    ctx.save();ctx.translate(px,py);ctx.rotate(fall*1.52);
    chronicleLaya(ctx,{x:0,y:0,h:62,lean:.34,armF:[25,-42],armB:[20,-44]},t);
    ctx.restore();
    if(u<1.53) speech(ctx,second?'ZKUSÍM TO ZNOVA.':'ANIMACE JÍZDY: NENALEZENA',x<302?329:365,68,314,C.cyan);
    else if (fall>.72) speech(ctx,second?'PRO JISTOTU JEŠTĚ JEDNOU.':'ŽUCH!',338,75,second?329:118,C.pink);
  }
};

function sonnetSoundIcon(ctx,x,y,off) {
  const col=off?C.pink:C.cyan;
  box(ctx,x-12,y-5,6,10,col,1);
  ctx.beginPath();ctx.moveTo(x-7,y-5);ctx.lineTo(x,y-11);
  ctx.lineTo(x,y+11);ctx.lineTo(x-7,y+5);ctx.closePath();
  ctx.fillStyle=col;ctx.fill();
  if(off){
    line(ctx,x+6,y-5,x+15,y+5,2.4,col);
    line(ctx,x+15,y-5,x+6,y+5,2.4,col);
  } else {
    ctx.strokeStyle=col;ctx.lineWidth=2;ctx.lineCap='round';
    for(const r of [7,12]){ctx.beginPath();ctx.arc(x+2,y,r,-.72,.72);ctx.stroke()}
  }
}

function sonnetWorkstation(ctx,t,off) {
  const click=ease(seg(t,3.55,3.96))*(1-ease(seg(t,4.12,4.53)));
  // Chair and a seated figure. The head never turns towards the alarm.
  box(ctx,375,130,13,53,'#262447',4);
  line(ctx,384,145,395,179,5,'#43386a');
  box(ctx,383,174,59,9,'#4e417c',4);
  line(ctx,411,181,411,208,3,'#55447e');
  line(ctx,400,210,424,210,3,'#55447e');

  const figure='#c0a3ff', shade='#6956a2';
  line(ctx,414,174,443,176,10,shade);
  line(ctx,443,176,439,201,8,shade);
  line(ctx,439,201,450,201,5,shade);
  line(ctx,414,177,433,180,10,figure);
  line(ctx,433,180,436,209,8,figure);
  line(ctx,436,209,447,209,5,figure);
  line(ctx,414,173,415,141,16,figure);
  blonde(ctx,416,123,12,1,1);
  circle(ctx,416,123,10,'#dabff8',true);
  circle(ctx,421,122,1.8,'#251636',true);
  line(ctx,421,128,425,127,1.1,'#624377');

  // Monitor and desk, plus a physical mouse under her hand.
  const screen=ctx.createLinearGradient(497,80,571,150);
  screen.addColorStop(0,'#1b4755');screen.addColorStop(1,'#101929');
  box(ctx,490,77,91,65,'#251e39',8);
  strokeBox(ctx,490,77,91,65,8,'#627397',1.8);
  box(ctx,496,83,79,51,screen,5);
  for(const [j,w] of [23,45,33,54].entries()){
    line(ctx,505,94+j*9,505+w,94+j*9,2,j%2?'#8a6fc9':'#5bcfd1');
  }
  if(Math.sin(t*5)>-.3)box(ctx,560,119,4,7,'#acf8f1',1);
  line(ctx,534,144,534,157,5,'#627397');
  box(ctx,518,155,33,5,'#627397',3);
  box(ctx,455,155,46,5,'#454e75',2);
  box(ctx,439,151,15,9,'#233c55',4);
  box(ctx,433,160,169,8,'#534976',3);
  line(ctx,448,168,448,208,6,'#332747');
  line(ctx,586,168,586,208,6,'#332747');

  line(ctx,420,145,426,154,7,figure);
  line(ctx,426,154,446,153+click*3,6,figure);
  circle(ctx,447,153+click*3,3.5,'#e1c4ff',true);
  const pulse=seg(t,4.03,4.52);
  if(pulse>0&&pulse<1){
    ctx.save();ctx.globalAlpha=1-pulse;
    circle(ctx,447,155,5+18*pulse,C.cyan,false);ctx.restore();
  }

  box(ctx,379,22,223,42,'#171829',8);
  strokeBox(ctx,379,22,223,42,8,off?'#a44781':'#366473',1.5);
  sonnetSoundIcon(ctx,402,43,off);
  txt(ctx,off?'VŠE ZTIŠENO':'ZVUK ZAPNUTÝ',424,43,17,off?C.pink:C.cyan,'left');
  txt(ctx,'AUTORKA',488,232,15,'#c9b0ff');
}

const sonnet = {
  dur: 15,
  draw(ctx,t) {
    // All ringing is visible, not audible. Nothing touches system volume.
    const muted=t>=4.03;
    const second=t>=7.25;
    const tussle=ease(seg(t,1.04,1.53))*(1-ease(seg(t,4.72,5.17)));
    const into=easeOut(seg(t,0,.92));
    const retreat=ease(seg(t,5.32,6.65));
    const returnIn=ease(seg(t,6.85,8.38));
    const land=ease(seg(t,11.06,11.84));
    const base=lerp(lerp(lerp(32,217,into),-44,retreat),282,returnIn);
    const waving=ease(seg(t,8.37,8.91))*(1-land);
    const hop=Math.max(0,Math.sin((t-8.72)*8))*10*waving;
    const shiver=Math.sin(t*21)*4*tussle;
    const x=base+shiver;
    const active=(t>.62&&t<4.87)||(second&&t<11.38);
    const hue=active?'#ff8b67':'#a44f76';
    const y=GROUND-hop-tussle*2;
    const lean=-.13*tussle+.22*waving;
    const hx=x+Math.sin(lean)*53;
    const hy=y-(.44+.51*Math.cos(lean))*105;
    const front=tussle>.01?[hx+9+Math.sin(t*14)*5,hy-24+Math.cos(t*14)*5]:
      waving>.01?[x+31+Math.sin(t*12)*8, y-74-waving*(28+Math.sin(t*12)*8)]:
      land>.01?[x+12,y-103]:[x+20,y-45-Math.sin(t*17)*11*(1-into+returnIn*(1-returnIn))];
    const rear=tussle>.01?[hx-27+Math.cos(t*15)*3,hy-6+Math.sin(t*15)*6]:
      waving>.01?[x-27,y-75-waving*(19-Math.sin(t*12)*11)]:
      land>.01?[x-64,y-91]:[x-12,y-48];

    box(ctx,0,0,640,260,'#0c0d19',0);
    chronicleStage(ctx,muted?C.violet:C.orange);
    line(ctx,346,75,346,200,1,'#33304b');
    sonnetWorkstation(ctx,t,muted);
    const w=active?Math.sin(t*6)*.5+.5:0;
    ctx.save();
    const walk=(t<.92 || (t>5.32&&t<6.65) || (t>6.85&&t<8.38));
    person(ctx,{x,y,h:105,color:'#ab87ff',head:'none',lean,limbW:6,stance:17,
      legPhase:walk?t*21:null,armF:front,armB:rear});
    if(tussle>.06){
      const shake=4*Math.sin(t*14);
      line(ctx,hx-31+shake,hy+20,hx-1,hy+22,5,'#8e72cd');
      line(ctx,hx-31+shake,hy+20,rear[0],rear[1],5,'#8e72cd');
      line(ctx,hx+31+shake,hy+23,hx+2,hy+22,5.5,'#ab87ff');
      line(ctx,hx+31+shake,hy+23,front[0],front[1],5.5,'#ab87ff');
    }
    ctx.translate(hx,hy);ctx.rotate(shiver*.026+.11*waving*Math.sin(t*8));
    if(active) glow(ctx,0,-8,56,C.orange,.08+w*.13);
    const lens=ctx.createLinearGradient(-24,-23,18,14);
    lens.addColorStop(0,active?'#ffbe8e':'#995b87');
    lens.addColorStop(.5,hue);lens.addColorStop(1,'#73264f');
    box(ctx,-22,-23,44,37,lens,13);
    strokeBox(ctx,-22,-23,44,37,13,active?'#ffac80':'#96638e',1.45);
    line(ctx,-13,-13,-15,2,3.2,active?'#ffe9c1':'#d99caa');
    box(ctx,-27,10,54,10,'#3b295e',3);
    strokeBox(ctx,-27,10,54,10,3,'#9b6fc5',1.4);
    box(ctx,-9,-28,18,6,'#74509f',3);
    circle(ctx,13,15,2,active?C.orange:'#655273',true);
    if(active){
      ctx.save();ctx.globalAlpha=.48+w*.35;
      for(const d of [-1,1]) for(let i=0;i<3;i++){
        line(ctx,d*(31+i*7),-23-i*4,d*(40+i*7),-30-i*6,2.3,C.orange);
      }
      ctx.restore();
    }
    ctx.restore();
    // Draw the gloves over the beacon so the frantic button presses read on a phone.
    if(tussle>.06||waving>.15){
      circle(ctx,rear[0],rear[1],3.7,'#c7a6fa',true);
      circle(ctx,front[0],front[1],4.7,'#dac2ff',true);
    }

    if (t>6.65) {
      txt(ctx,'SONNET',clamp(x,50,304),232,15,'#c4a4fd');
    } else {
      txt(ctx,'SONNET',217,232,15,'#c4a4fd');
    }

    if(land>.01) {
      ctx.save();ctx.globalAlpha=land;
      const sx=x-185,sy=y-129;
      box(ctx,sx,sy,140,51,'#2d1f38',7);
      strokeBox(ctx,sx,sy,140,51,7,C.pink,1.7);
      txt(ctx,'HEJ!',sx+70,sy+15,19,'#ffb3e4');
      txt(ctx,'TADY JSEM.',sx+70,sy+35,15,'#fff0fa');
      ctx.restore();
    }

    const captions=t<.95?['MÁM ALARM.','']:
      t<4.03?['JAK SE TO VYPÍNÁ?!','']:
      t<6.65?['JEDNO KLIKNUTÍ.','A klid.']:
      t<8.38?['SONNET SE VRACÍ.','']:
      t<11.84?['POŘÁD NIC.','']:
      ['ZKUSIL I CEDULI.','Autorka pořád pracuje.'];
    txt(ctx,captions[0],26,31,20,C.orange,'left');
    if(captions[1])txt(ctx,captions[1],26,53,16,C.white,'left');
  }
};

function robotArm(ctx,shoulder,elbow,hand,color,facing) {
  line(ctx,...shoulder,...elbow,9,'#76768d');
  line(ctx,...elbow,...hand,8,'#565871');
  line(ctx,elbow[0],elbow[1]-1,hand[0],hand[1]-1,2.4,color);
  circle(ctx,...shoulder,6,'#202838',true);
  circle(ctx,...elbow,5,'#26293b',true);
  circle(ctx,...elbow,2.2,color,true);
  box(ctx,hand[0]-4,hand[1]-4,8,8,'#8188a2',2);
  for(const s of [-1,1])line(ctx,hand[0]+2*facing,hand[1]+3*s,hand[0]+7*facing,hand[1]+4*s,2,color);
}

function shoppingMilo(ctx,x,hand,t,rolling) {
  const y=GROUND, c='#baf438';
  glow(ctx,x,y-6,43,C.lime,.13);
  box(ctx,x-31,y-20,62,20,'#343c42',10);
  strokeBox(ctx,x-31,y-20,62,20,10,'#829481',1.8);
  for(const dx of [-16,0,16]){
    circle(ctx,x+dx,y-10,6,'#111923',true);
    circle(ctx,x+dx,y-10,2.5,'#849595',true);
  }
  if(rolling) for(const dy of [5,16]) for(let i=0;i<5;i++){
    box(ctx,x-23+((i*10+t*36)%46),y-dy,4,2,c,1);
  }
  const caseFill=ctx.createLinearGradient(x-23,y-60,x+24,y-18);
  caseFill.addColorStop(0,'#677067');caseFill.addColorStop(1,'#2e392e');
  box(ctx,x-24,y-63,48,46,caseFill,8);
  strokeBox(ctx,x-24,y-63,48,46,8,c,1.8);
  box(ctx,x-17,y-49,19,21,'#142124',4);
  for(const dy of [0,5,10])line(ctx,x-13,y-44+dy,x-3,y-44+dy,1.3,'#94bd72');
  box(ctx,x-16,y-67,29,8,'#7b907d',3);
  box(ctx,x-23,y-104,46,35,'#b3c598',8);
  strokeBox(ctx,x-23,y-104,46,35,8,c,1.7);
  box(ctx,x-18,y-99,36,23,'#0d2421',5);
  for(const dx of [-7,6])box(ctx,x+dx,y-93,4,Math.sin(t*2.7)>.97?2:10,c,2);
  line(ctx,x-13,y-103,x-19,y-116,2.3,'#8fa988');
  circle(ctx,x-19,y-117,3.8,c,true);
  robotArm(ctx,[x+19,y-54],[x+25,y-36],hand,c,1);
}

function shoppingChat(ctx,x,hand,t) {
  const y=GROUND,c='#ff59d8', edge='#aa77c1';
  glow(ctx,x,y-5,36,C.pink,.12);
  for(const [a,b] of [[-12,-19],[12,17]]){
    line(ctx,x+a,y-43,x+b,y-19,9,'#6b6185');
    line(ctx,x+b,y-19,x+b,y-6,8,'#777090');
    circle(ctx,x+b,y-19,5,'#252441',true);
    circle(ctx,x+b,y-19,2.1,c,true);
    box(ctx,x+b-9,y-7,18,7,'#525572',3);
  }
  box(ctx,x-18,y-89,36,53,'#552d62',9);
  strokeBox(ctx,x-18,y-89,36,53,9,edge,2);
  box(ctx,x-11,y-77,22,18,'#251637',4);
  line(ctx,x-6,y-68,x+6,y-68,2,c);
  box(ctx,x-9,y-94,18,8,'#8e7699',2);
  box(ctx,x-25,y-127,50,35,'#9b69b6',8);
  box(ctx,x-20,y-123,40,25,'#241131',5);
  strokeBox(ctx,x-20,y-123,40,25,5,edge,1.3);
  const blink=Math.cos(t*2.9)>.98;
  for(const dx of [-9,7])box(ctx,x+dx,y-115,4,blink?2:9,c,2);
  line(ctx,x+14,y-126,x+20,y-139,2.7,edge);
  circle(ctx,x+21,y-140,3.7,c,true);
  robotArm(ctx,[x-17,y-78],[x-27,y-59],hand,c,-1);
}

const milokosik = {
  dur: 5.6,
  draw(ctx,t) {
    chronicleStage(ctx,C.lime);
    const handoff=ease(seg(t,1.25,2.2));
    const retreat=ease(seg(t,2.65,4.27));
    const m=254-retreat*100, g=376+22*retreat;
    const b=lerp(m+30,g-34,handoff);
    const sliding=retreat>0&&retreat<1;
    const pass=(1-handoff)*.6;
    const mh=[m+30+pass*13,GROUND-49+retreat*23];
    const gh=[g-34+pass*12,GROUND-49-pass*15];
    shoppingMilo(ctx,m,mh,t,sliding);
    shoppingChat(ctx,g,gh,t);
    txt(ctx,'MILO',m,232,13,C.lime);
    txt(ctx,'CHATGPT',g,232,13,C.pink);
    strokeBox(ctx,b-18,GROUND-43,36,23,3,C.orange,2.5);
    line(ctx,b-12,GROUND-49,b+9,GROUND-49,3,C.orange);
    line(ctx,b-12,GROUND-49,b-17,GROUND-43,2,C.orange);
    line(ctx,b+9,GROUND-49,b+15,GROUND-43,2,C.orange);
    for(const j of [-9,0,9])line(ctx,b+j,GROUND-37,b+j,GROUND-26,1.4,C.orange);
    if(t>.55) speech(ctx,t<2.17?'MILO DOSTAL KOŠÍK.':t<3.8?'TADY. JEN NA CHVILKU.':'A TY TAŠKY CHCETE?',320,61,267,t<2.17?C.lime:C.pink);
  }
};

function farewellSuitcase(ctx, x, y, lid, packed, carried = false) {
  // y is the rim; the telescoping arc of the lid shares that fixed hinge.
  const lidH = Math.max(2, 34 * Math.cos(lid * Math.PI / 2));
  if (lid < .98) {
    box(ctx, x - 28, y - lidH, 56, lidH + 3, '#202037', 5);
    strokeBox(ctx, x - 28, y - lidH, 56, lidH + 3, 5, C.pink, 2);
    line(ctx, x - 20, y - lidH + 4, x + 20, y - lidH + 4, 2, '#69456f');
    if (packed > 0) box(ctx, x - 18, y - 9, 20, 9, C.cyan, 2);
    if (packed > 1) box(ctx, x + 8, y - 10, 11, 10, C.lime, 3);
  } else {
    strokeBox(ctx, x - 9, y - 11, 18, 14, 4, C.pink, 3);
  }
  box(ctx, x - 29, y, 58, 25, '#341f4b', 5);
  strokeBox(ctx, x - 29, y, 58, 25, 5, C.pink, 2);
  for (const dx of [-19, 19]) line(ctx, x + dx, y + 3, x + dx, y + 21, 2, '#a35f9c');
  box(ctx, x - 3, y + 3, 6, 6, C.orange, 2);
  if (!carried) line(ctx, x - 22, y + 26, x + 22, y + 26, 2, '#1b2032');
}

function farewellObject(ctx, x, y, mug) {
  if (mug) {
    circle(ctx, x + 6, y, 4, C.lime);
    box(ctx, x - 6, y - 5, 12, 12, C.lime, 3);
  } else {
    box(ctx, x - 10, y - 7, 20, 14, C.cyan, 2);
    line(ctx, x - 6, y - 3, x + 5, y - 3, 2, '#324666');
    line(ctx, x - 6, y + 1, x + 3, y + 1, 2, '#324666');
  }
}

const rozlouceni = {
  dur: 9.0,
  poster: 6.23,
  draw(ctx, t) {
    chronicleStage(ctx, C.cyan);
    const depart = ease(seg(t, 6.65, 8.63));
    const robotX = lerp(410, 692, depart);
    const robotWave = t >= 4.24 && t < 5.26;
    const authorWipe = t >= 5.26 && t < 5.93;
    const authorWave = t >= 5.93 && t < 6.65;

    box(ctx, 537, 82, 65, 130, '#11192b', 6);
    strokeBox(ctx, 537, 82, 65, 130, 6, C.cyan, 2);
    txt(ctx, 'VÝCHOD', 569, 67, 13, C.cyan);
    line(ctx, 558, 153, 582, 153, 2, C.cyan);
    line(ctx, 582, 153, 576, 147, 2, C.cyan);
    line(ctx, 582, 153, 576, 159, 2, C.cyan);

    const human = person(ctx, { x: 139, y: GROUND, h: 94, color: C.lime, facing: 1,
      armF: authorWipe ? [151, 123 + 6 * ease(seg(t, 5.45, 5.85))] :
        authorWave ? [176 + Math.sin(t * 18) * 7, 116] : undefined });
    if (t >= 5.17 && t < 5.93) {
      const tear = seg(t, 5.29, 5.77);
      const [x, y] = [human.head[0] + 8, human.head[1] + 4 + tear * 14];
      line(ctx, x + 1, y - 5, x, y, 3, C.cyan);
      circle(ctx, x, y, 3, C.cyan, true);
    }
    txt(ctx, 'AUTORKA', 139, 227, 12, C.lime);

    // Packing table stays behind when the android leaves.
    box(ctx, 234, 176, 132, 8, '#5d5477', 3);
    box(ctx, 244, 182, 5, 29, '#43415f', 2);
    box(ctx, 352, 182, 5, 29, '#43415f', 2);
    const packed = t >= 2.82 ? 2 : t >= 1.64 ? 1 : 0;
    const lid = ease(seg(t, 2.95, 3.64));
    const lift = ease(seg(t, 3.77, 4.14));
    const carry = t >= 4.14;
    const leftCarry = [robotX - 36, 166];
    let left = [robotX - 32, 173];
    if (t >= .34 && t < 2.82) {
      const mug = t >= 1.67;
      const start = mug ? 1.67 : .34;
      const pick = start + .39;
      const handoff = mug ? 2.82 : 1.64;
      const origin = mug ? 304 : 278;
      if (t < pick) left = [lerp(376, origin, ease(seg(t, start, pick))), 168];
      else {
        const move = ease(seg(t, pick, handoff));
        left = [lerp(origin, 330, move), 168 - Math.sin(Math.PI * move) * 39 - move * 12];
        farewellObject(ctx, left[0], left[1], mug);
      }
    } else if (t >= 2.82 && t < 3.77) {
      left = [330, lerp(117, 141, lid)];
    } else if (t >= 3.77) {
      left = [lerp(330, leftCarry[0], lift), lerp(141, leftCarry[1], lift) - Math.sin(Math.PI * lift) * 29];
    }
    if (t < .73) farewellObject(ctx, 278, 168, false);
    if (t < 2.06) farewellObject(ctx, 304, 168, true);
    const right = robotWave ? [robotX + 42 + Math.sin(t * 21) * 10, 99] :
      t > 5.9 && t < 6.65 ? [robotX + 31, 123] : null;
    ratingAndroid(ctx, robotX, C.cyan, depart > 0 && depart < 1 ? t * 24 : null, null, null,
      { left, right });
    farewellSuitcase(ctx, lift ? left[0] : 330, lift ? left[1] + 10 : 151, lid, packed, carry);

    if (t < 2.92) speech(ctx, 'Na to nejsem naprogramovaná.', 309, 52, 290, C.cyan);
    else if (robotWave) speech(ctx, 'Tak ahoj!', 410, 52, 145, C.cyan);
    else if (authorWave) speech(ctx, 'Ahoj…', 139, 71, 135, C.lime);
  }
};

const SCENES = { firma, doom, napad, dcera, armada, slozite, layastones, layakolo, sonnet, milokosik, rozlouceni };

/* ---------- engine ---------- */

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function initFigure(fig) {
  const scene = SCENES[fig.dataset.scene];
  const canvas = fig.querySelector('canvas');
  if (!scene || !canvas) {
    fig.remove();
    return;
  }
  const ctx = canvas.getContext('2d');
  let t = scene.poster ?? scene.dur;
  let raf = 0;
  let start = 0;
  let started = false;
  let finished = true;

  function size() {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(r.width * dpr);
    const h = Math.round(r.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return true;
  }

  function paint(time) {
    if (!size()) return;
    ctx.setTransform(canvas.width / STAGE_W, 0, 0, canvas.height / STAGE_H, 0, 0);
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    scene.draw(ctx, time);
  }

  function frame(now) {
    t = Math.min(scene.dur, (now - start) / 1000);
    paint(t);
    if (t >= scene.dur) {
      raf = 0;
      playing = false;
      finished = true;
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  let playing = false;

  function play() {
    if (reduced) return;
    cancelAnimationFrame(raf);
    start = performance.now();
    playing = true;
    finished = false;
    raf = requestAnimationFrame(frame);
  }

  function pause() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    playing = false;
  }

  function resume() {
    if (reduced || playing || finished || !started) return;
    start = performance.now() - t * 1000;
    playing = true;
    raf = requestAnimationFrame(frame);
  }

  function replay() {
    if (reduced) {
      paint(scene.poster ?? scene.dur);
      return;
    }
    started = true;
    play();
  }

  // static final frame for reduced motion, poster frame otherwise
  paint(t);
  if (reduced) fig.classList.add('is-in');

  fig.addEventListener('click', replay);
  fig.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      replay();
    }
  });

  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.intersectionRatio >= 0.4 && !started) {
          started = true;
          fig.classList.add('is-in');
          play();
        } else if (entry.intersectionRatio === 0) {
          pause();
        } else if (entry.intersectionRatio > 0) {
          resume();
        }
      }
    }, { threshold: [0, 0.4, 0.75] });
    io.observe(fig);
  } else if (!reduced) {
    fig.classList.add('is-in');
    started = true;
  }

  if (scene === doom) doomArt.addEventListener('load', () => paint(t));
  window.addEventListener('resize', () => paint(t));
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => paint(t));
  }
}

document.querySelectorAll('figure.article-scene[data-scene]:not([data-scene="hodnoceni"])').forEach(initFigure);

function initRating(section) {
  const fig = section.querySelector('figure[data-scene="hodnoceni"]');
  const canvas = fig?.querySelector('canvas');
  const ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const results = section.querySelector('.chronicle-rating-result');
  const controls = section.querySelector('.chronicle-rating-stars');
  const buttons = Array.from(controls.querySelectorAll('button'));
  let frame = 0, vote = 0, t = 0;
  function paint() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(width * dpr), h = Math.round(height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
    }
    ctx.setTransform(w / STAGE_W, 0, 0, h / STAGE_H, 0, 0);
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    hodnoceni.draw(ctx, t, vote);
  }
  const lines = [
    '',
    'Jedna? Motivační oddělení právě svolalo mimořádnou poradu.',
    'Dvě? Tohle do pětihvězdičkového formuláře nevejde.',
    'Tři? Oddělení žádá přepočítat hvězdičky. Všechny.',
    'Čtyři? „Ne, ne, ne! Tudy cesta nevede!“ Tento web se nedá hodnotit.',
    'Pět. Výborně! Jiné tlačítko nám při školení neukázali.'
  ];
  for (const button of buttons) {
    button.setAttribute('aria-pressed','false');
    button.addEventListener('click', () => {
      vote = Number(button.dataset.chronicleStar);
      for (const b of buttons) b.setAttribute('aria-pressed',String(b === button));
      results.textContent = lines[vote];
      cancelAnimationFrame(frame);
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        t = hodnoceni.dur;
        paint();
        return;
      }
      t = 0;
      paint();
      const start = performance.now();
      function animate(now) {
        t = Math.min(hodnoceni.dur, Math.max(0, (now - start) / 1000));
        paint();
        if (t < hodnoceni.dur) frame = requestAnimationFrame(animate);
      }
      frame = requestAnimationFrame(animate);
    });
  }
  controls.hidden = false;
  window.addEventListener('resize', paint);
  paint();
}

document.querySelectorAll('.chronicle-rating').forEach(initRating);
