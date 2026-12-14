/* Animated story scenes for the "Firma, která se napsala sama" article.
   Each scene is a deterministic canvas mini-animation that plays once when the
   reader scrolls it into view. Clicking (or pressing Enter) replays it. */

const STAGE_W = 640;
const STAGE_H = 260;
const GROUND = 212;
const SCENE_BLACK = '#050505';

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
  ctx.scale(facing * r, r);
  const move = sway / r;
  const gold = ctx.createLinearGradient(-1.85, .3, 1, -.65);
  gold.addColorStop(0, '#9d592f');
  gold.addColorStop(.28, '#c8873c');
  gold.addColorStop(.60, '#f2cb76');
  gold.addColorStop(.82, '#ffeab5');
  gold.addColorStop(1, '#eab05e');

  // Top volume and two loose waves sit behind the face and the eye.
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(.88, -.50);
  ctx.bezierCurveTo(.47, -1.32, -.69, -1.47, -1.22, -.82);
  ctx.bezierCurveTo(-1.83, -.10, -1.04, .72, -1.40, 1.18);
  ctx.bezierCurveTo(-1.72, 1.67, -1.86 + move, 2.26, -1.28 + move, 2.63);
  ctx.bezierCurveTo(-1.48 + move, 2.13, -.64 + move, 2.23, -.76, 1.40);
  ctx.bezierCurveTo(-.58, 1.69, -.24 + move, 1.84, -.32 + move, 2.16);
  ctx.bezierCurveTo(.16 + move, 1.68, -.42, 1.08, -.34, .57);
  ctx.bezierCurveTo(-.21, .03, .79, -.08, .88, -.50);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#794333';
  ctx.lineWidth = .075;
  ctx.stroke();

  for (const [tint, a, b] of [['#fff0bd', -.57, -1.32], ['#f2bd6d', -.82, -1.60], ['#b17340', -.34, -.95]]) {
    ctx.beginPath();
    ctx.moveTo(a, -.91);
    ctx.bezierCurveTo(b, -.59, b + .49, .43, b + .20, .97);
    ctx.bezierCurveTo(b - .12, 1.54, b + .16 + move, 1.91, b + .05 + move, 2.15);
    ctx.strokeStyle = tint;
    ctx.lineWidth = .085;
    ctx.stroke();
  }
  ctx.restore();
}

function blondeFringe(ctx, x, y, r, facing) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * r, r);
  const sweep = ctx.createLinearGradient(-.92, -.16, .64, -.75);
  sweep.addColorStop(0, '#c98945');
  sweep.addColorStop(.52, '#f6cf84');
  sweep.addColorStop(1, '#ffecc0');
  ctx.beginPath();
  ctx.moveTo(.80, -.54);
  ctx.bezierCurveTo(.50, -.67, .35, -.76, .13, -.74);
  ctx.bezierCurveTo(-.18, -.41, -.50, -.39, -.75, -.27);
  ctx.quadraticCurveTo(-.90, -.12, -.77, .23);
  ctx.bezierCurveTo(-1.06, -.06, -1.17, -.52, -.86, -.84);
  ctx.bezierCurveTo(-.37, -1.37, .44, -1.10, .80, -.54);
  ctx.fillStyle = sweep;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(.08, -.88);
  ctx.bezierCurveTo(-.22, -.63, -.51, -.62, -.78, -.40);
  ctx.strokeStyle = '#fff3ce';
  ctx.lineWidth = .085;
  ctx.stroke();
  ctx.restore();
}

// Signature author outfit, shared by standing and custom seated author poses.
const CHRONICLE_JACKET = '#141a31';
const CHRONICLE_TRIM = '#76eadb';
function chronicleUniform(ctx, hip, shoulder, h, color = CHRONICLE_TRIM) {
  const scale = h / 82;
  const dx = hip[0] - shoulder[0], dy = hip[1] - shoulder[1];
  const length = Math.hypot(dx, dy) / scale;
  ctx.save();
  ctx.translate(...shoulder);
  ctx.rotate(-Math.atan2(dx, dy));
  ctx.scale(scale, scale);
  projectPolygon(ctx, [[-13,1],[-8,-5],[-4,-3],[4,-3],[8,-5],[13,1],
    [10,11],[8,length-7],[12,length+4],[4,length+5],[0,length+1],
    [-4,length+5],[-12,length+4],[-8,length-7],[-10,11]], CHRONICLE_JACKET, '#7182aa');
  projectPolygon(ctx, [[-7,-3],[0,9],[7,-3]], '#e6e9f9');
  for (const dir of [-1, 1]) {
    line(ctx, dir * 8, 0, dir * 4, 8, 1.8, color);
    line(ctx, dir * 4, 8, dir * 6, 11, 1.6, '#7587a8');
    line(ctx, dir * 6, 11, 0, 17, 1.2, '#7587a8');
  }
  line(ctx, -8, length - 5, 8, length - 5, 2.4, '#697ba1');
  box(ctx, -2.7, length - 7, 5.4, 4, color, 1);
  box(ctx, 5, 14, 4, 2, color, 1);
  ctx.restore();
}

function chronicleHeel(ctx, x, y, facing, h, color = CHRONICLE_TRIM, angle = 0) {
  const scale = h / 82;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(facing * scale, scale);
  projectPolygon(ctx, [[-3,-8],[2,-7],[5,-4],[11,-2],[12,0],[4,0],[0,-4],[-2,0],[-4,0]],
    '#15192f', '#9cadd1');
  line(ctx, 5, -2, 10, -1.6, 1.4, color);
  ctx.restore();
}

/* Draws a stick person standing at (x, groundY). Returns joint anchors so a
   scene can attach props (pencil, cup, label) to the figure. */
function person(ctx, o) {
  const h = o.h || 80;
  const x = o.x;
  const y = o.y;
  const f = o.facing || 1;
  const col = o.color || C.cyan;
  const limbC = o.author ? CHRONICLE_JACKET : o.limbColor || col;
  const w = o.limbW || Math.max(3, h * (o.author ? .080 : .055));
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

  // Dimmer rear sleeve and trouser leg sit behind the jacket.
  const saveA = ctx.globalAlpha;
  const shoeLift = o.author ? h * .055 : 0;
  const leg = i => {
    const [fx, fy] = feet[i];
    if (o.author) limb(ctx, hip[0], hip[1], fx, fy - shoeLift, legU, legL, kb, w + 2.3, '#6581a2');
    limb(ctx, hip[0], hip[1], fx, fy - shoeLift, legU, legL, kb, w, limbC);
    if (o.author) chronicleHeel(ctx, fx, fy, f, h);
  };
  const arm = hand => {
    if (o.author) limb(ctx, sh[0], sh[1], hand[0], hand[1], armU, armL, eb, w + 2, '#6581a2');
    limb(ctx, sh[0], sh[1], hand[0], hand[1], armU, armL, eb, w, limbC);
    if (o.author) circle(ctx, ...hand, Math.max(2, h * .027), '#e6e9f9', true);
  };
  ctx.globalAlpha = A * 0.55;
  leg(1);
  arm(handB);
  ctx.globalAlpha = A;
  if (!o.author) line(ctx, hip[0], hip[1], sh[0], sh[1], w * 1.15, col);
  leg(0);
  if (o.author) chronicleUniform(ctx, hip, sh, h);
  arm(handF);
  // head
  if (o.head === 'house') {
    buildingHead(ctx, head[0], head[1] + headR, headR * 2.6, col, C.lime, o.front);
  } else if (o.head !== 'none') {
    blonde(ctx, ...head, headR, f, Math.sin(o.legPhase || 0) * 3);
    circle(ctx, head[0], head[1], headR * .83, o.author ? '#f5c69d' : col, true);
    blondeFringe(ctx, ...head, headR, f);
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

function coffeeRoom(ctx) {
  box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
  glow(ctx, 454, 119, 161, '#346ae6', .22);
  glow(ctx, 152, 165, 152, '#c63b9c', .14);
  box(ctx, 45, 28, 132, 103, '#0a0e20', 8);
  strokeBox(ctx, 45, 28, 132, 103, 8, '#303a5c', 2);
  strokeBox(ctx, 50, 33, 122, 93, 5, '#141d38', 1);
  circle(ctx, 144, 59, 12, '#a18ebd', true);
  circle(ctx, 150, 55, 11, '#0a0e20', true);
  for (let i=0;i<14;i++) circle(ctx, 57+(i*37)%109, 39+(i*19)%53, i%4===0 ? 1.05 : .65, '#948ac5', true);
  for (let i=0;i<10;i++) {
    const x=52+i*12, bh=9+(i*19)%26;
    box(ctx, x, 125-bh, 10, bh, '#191b37', 1);
    if(i%2===0) box(ctx, x+3, 118-bh, 2, 3, '#4c4a71', 1);
  }
  line(ctx, 111, 32, 111, 126, 2, '#212a48');
  line(ctx, 48, 86, 175, 86, 2, '#212a48');
  line(ctx, 36, 132, 186, 132, 3, '#302941');
  for (const [x,y] of [[57,178],[88,171],[105,174],[604,61],[588,46]]) circle(ctx, x, y, 1, '#685d9c', true);
  line(ctx, 21, GROUND + 1, 620, GROUND + 1, 1, '#232a48');
  box(ctx, 132, 214, 444, 18, '#131730', 8);
  line(ctx, 174, 231, 530, 231, 1, '#354268');
}

function coffeeFurniture(ctx) {
  // A low shelf supports the cup, physically separate from the raised feet.
  box(ctx, 228, 172, 65, 6, '#2b2640', 2);
  line(ctx, 233, 172, 268, 172, 1.5, '#7b5194');
  line(ctx, 245, 178, 242, GROUND, 4, '#323954');
  line(ctx, 278, 177, 280, GROUND, 4, '#323954');
  // Velvet chair and solid desk.
  box(ctx, 168, 129, 25, 55, '#281e3d', 9);
  strokeBox(ctx, 169, 130, 23, 53, 8, '#83578e', 1.3);
  box(ctx, 177, 170, 61, 10, '#34294a', 5);
  line(ctx, 179, 172, 234, 172, 1.4, '#a467a9');
  line(ctx, 181, 178, 178, GROUND, 4.5, '#38405e');
  line(ctx, 226, 179, 232, GROUND, 4.5, '#38405e');
  box(ctx, 272, 169, 314, 10, '#333653', 3);
  line(ctx, 275, 170, 584, 170, 2, '#495775');
  line(ctx, 288, 180, 286, GROUND, 6, '#252d45');
  line(ctx, 572, 180, 574, GROUND, 6, '#252d45');
  line(ctx, 294, 180, 571, 180, 1.8, '#162039');
  line(ctx, 483, 176, 579, 176, 1, '#8861bc');
  // Screen-side lamp is warm; the rest of the desk stays cool and neon.
  glow(ctx, 567, 121, 61, '#ff9d59', .17);
  line(ctx, 574, 162, 568, 119, 2, '#c38c64');
  line(ctx, 568, 119, 559, 109, 2, '#c38c64');
  projectPolygon(ctx, [[551,102],[564,104],[574,119],[548,120]], '#3d2c41', '#af7f65');
  line(ctx, 550, 119, 573, 118, 2, '#ffc490');
  box(ctx, 561, 162, 25, 5, '#3a3551', 3);
}

function coffeeMonitor(ctx, t) {
  const x = 349, y = 44, w = 207, h = 113;
  glow(ctx, x+w*.5, y+h*.47, 105, '#5f55e7', .22);
  box(ctx, x, y, w, h, '#171b31', 7);
  strokeBox(ctx, x, y, w, h, 7, '#646080', 2);
  box(ctx, x+5, y+5, w-10, h-11, '#101327', 3);
  if (doomArt.complete && doomArt.naturalWidth) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x+6, y+6, w-12, 86);
    ctx.clip();
    ctx.drawImage(doomArt, x+6, y+6, w-12, 88);
    ctx.restore();
  } else {
    txt(ctx, 'DOOM', x+w/2, y+43, 26, '#ff8368');
  }
  const prog = ease(seg(t, .48, 5.35));
  box(ctx, x+5, y+81, w-10, 26, '#111323', 2);
  txt(ctx, prog < 1 ? 'NAČÍTÁM… ' + Math.floor(prog*100) + ' %' : 'PŘIPRAVENO HRÁT', x+w/2, y+90, 12, C.white);
  box(ctx, x+15, y+100, w-30, 2.8, '#344057', 2);
  box(ctx, x+15, y+100, prog*(w-30), 2.8, prog === 1 ? C.lime : '#ffae6a', 2);
  box(ctx, x+95, y+h, 17, 7, '#414968', 2);
  box(ctx, x+82, 164, 44, 4, '#38405c', 2);
  box(ctx, 306, 163, 99, 5, '#222840', 2);
  for(let i=0;i<15;i++) line(ctx,310+i*6,164,313+i*6,164,1.1,'#737ba2');
  box(ctx, 407, 161, 11, 6, '#2c3352', 3);
  line(ctx, 410, 163, 415, 163, 1, C.cyan);
}

/** The mug center, not the wrist, is animated. Handle movement follows its tilt. */
function coffeeMug(ctx, x, y, angle, t, sip) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const glaze = ctx.createLinearGradient(-13, 0, 13, 0);
  glaze.addColorStop(0, '#531b49');
  glaze.addColorStop(.36, '#a83d73');
  glaze.addColorStop(.67, '#672454');
  glaze.addColorStop(1, '#34193b');
  ctx.strokeStyle = '#d577a0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(11, -7);
  ctx.bezierCurveTo(23, -10, 23, 8, 11, 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-13, -9);
  ctx.quadraticCurveTo(-12, 14, -5, 14);
  ctx.quadraticCurveTo(0, 16, 5, 14);
  ctx.quadraticCurveTo(12, 14, 13, -9);
  ctx.closePath();
  ctx.fillStyle = glaze;
  ctx.fill();
  ctx.strokeStyle = '#f399bc';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -9.5, 13, 5.3, 0, 0, Math.PI*2);
  ctx.fillStyle = '#f5bc99';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -9.15, 11.1, 3.65, 0, 0, Math.PI*2);
  ctx.fillStyle = '#47212b';
  ctx.fill();
  ctx.strokeStyle = '#f4bb8e';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.ellipse(-1.3, -9.3 + Math.sin(t*5)*.24, 5.6, 1.65, .04, .16, Math.PI*1.72);
  ctx.stroke();
  line(ctx, -8.7, -3, -7.5, 8, 1.55, '#db78a4');
  line(ctx, -3.2, 8, -.4, 4, 1.2, '#ffd088');
  line(ctx, -.3, 4, 2.6, 8, 1.2, '#ffd088');
  ctx.restore();
  // Steam rises vertically even when the cup tips.
  ctx.save();
  ctx.lineWidth = 1.55;
  ctx.lineCap = 'round';
  for(let k=0;k<3;k++){
    const age = (t*.58+k*.31)%1, p = ease(age);
    const sx = x+(k-1)*5.5+Math.sin(k*2+t*2.7)*1.7;
    const sy = y-16-29*p;
    ctx.globalAlpha = Math.sin(age*Math.PI)*(.67-sip*.29);
    ctx.strokeStyle = k===1 ? '#ffd4b1' : '#f5e5fb';
    ctx.beginPath();
    ctx.moveTo(sx,sy);
    ctx.bezierCurveTo(sx+7,sy-7,sx-8,sy-12,sx+.8,sy-20);
    ctx.stroke();
  }
  ctx.restore();
}

// Seated pattern pieces: the jacket is centered on the moving torso, not on the chair.
function coffeeJacket(ctx, hip, sh) {
  const dx=hip[0]-sh[0], dy=hip[1]-sh[1], n=Math.hypot(dx,dy);
  ctx.save();
  ctx.translate(...sh);
  ctx.rotate(-Math.atan2(dx,dy));
  projectPolygon(ctx,[[-10,1],[-6,-4],[6,-4],[11,1],[9,9],[7,n-5],[10,n+1],
    [1,n+3],[-1,n+1],[-10,n+2],[-8,n-6],[-9,9]],'#161d35','#627493');
  projectPolygon(ctx,[[-5,-3],[0,9],[5,-3]],'#cbd8ee');
  line(ctx,-7,0,-4,7,1.3,'#77c5c6');
  line(ctx,7,0,4,8,1.5,'#77c5c6');
  line(ctx,4,8,6,10,1.25,'#627b93');
  line(ctx,6,10,1,16,1.25,'#627b93');
  line(ctx,0,15,-.5,n-3,1.05,'#495f83');
  line(ctx,-6,n-5,6,n-5,1.8,'#697c9e');
  box(ctx,-2,n-6,4,2.5,'#7bd4c8',.6);
  line(ctx,4,13,7,13,1.3,'#7bd4c8');
  ctx.restore();
}

function coffeeTailoredJoint(ctx, start, bend, end, far) {
  for(const [w,color] of [[far?9.1:10.1,far?'#354861':'#607797'],[far?7.3:8.1,far?'#161c30':'#202943']]){
    line(ctx,...start,...bend,w,color);
    line(ctx,...bend,...end,w-1.6,color);
  }
  if(!far) line(ctx,bend[0]+1.6,bend[1]-1,end[0]+.5,end[1]-1,1,'#506480');
}

function coffeeHeel(ctx, x, y, angle, far) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  const outline=far?'#5c6384':'#8592ad';
  projectPolygon(ctx,[[-5,-3],[2,-3],[5,1],[9,3],[16,5],[18,7],[17,8],[10,8],
    [5,6],[1,3],[-1,3],[-2,8],[-4,8],[-4,2]],far?'#15182b':'#242941',outline);
  line(ctx,-3,7,-4,8,.95,outline);
  line(ctx,8,4,14,6,1.25,far?'#78638e':'#d684ba');
  ctx.restore();
}

const doom = {
  dur: 8,
  poster: 6.03,
  draw(ctx, t) {
    coffeeRoom(ctx);
    coffeeFurniture(ctx);
    coffeeMonitor(ctx,t);
    const rise = ease(seg(t, .32, 1.72));
    const airborne = Math.sin(Math.PI*rise);
    // Raise the shoes before moving them over the desk edge.
    const lift = ease(seg(rise,0,.48));
    const forward = ease(seg(rise,.38,1));
    const hip = [214+4*rise, 167];
    const sh = [lerp(210, 202, rise), lerp(137, 139, rise)];
    const head = [sh[0]-3, sh[1]-17];
    // Plant both heels on their surface when the move finishes (floor y=212, desk y=169).
    const backFoot = [lerp(226,292,forward),lerp(GROUND-8,161,lift)-airborne*9];
    const foreFoot = [lerp(250,318,forward),lerp(GROUND-8,161,lift)-airborne*12];
    const heelAngle = -.23*airborne;
    coffeeTailoredJoint(ctx,[hip[0]-3,hip[1]], [lerp(239,254,rise),lerp(173,157,rise)],backFoot,true);
    coffeeHeel(ctx,...backFoot,heelAngle,true);
    coffeeTailoredJoint(ctx,hip,[lerp(248,265,rise),lerp(177,154,rise)],foreFoot,false);
    coffeeHeel(ctx,...foreFoot,heelAngle,false);
    coffeeTailoredJoint(ctx,[sh[0]-5,sh[1]+4],[sh[0]-12,sh[1]+23],[sh[0]+3,169],true);
    coffeeJacket(ctx,hip,sh);
    blonde(ctx, ...head, 12, 1);
    circle(ctx, ...head, 10.1, '#f5c69d', true);
    if(typeof blondeFringe === 'function') blondeFringe(ctx,...head,12,1);
    line(ctx, head[0]+4,head[1]-1,head[0]+8,head[1]-1,2.1,'#101728');
    const pickup = ease(seg(t, 1.52, 2.84)) * (1 - ease(seg(t, 4.66, 5.73)));
    const sip = ease(seg(t, 2.39, 3.06)) * (1 - ease(seg(t, 4.28, 5.04)));
    const tap = ease(seg(t, .64, 1.52)) * (1 - ease(seg(t, 5.77, 6.57)));
    const cup = [lerp(252,head[0]+25,pickup),lerp(156,head[1]+13,pickup)];
    const tilt = -.39*sip;
    const gx = cup[0]+17*Math.cos(tilt), gy = cup[1]+17*Math.sin(tilt);
    const hand = [lerp(sh[0]+18,gx,tap),lerp(167,gy,tap)];
    // A compact bent sleeve with an actual cuff, rather than a long exposed neon line.
    const elbow = [sh[0]+7+tap*8,sh[1]+24-pickup*6];
    coffeeTailoredJoint(ctx,[sh[0]+7,sh[1]+3],elbow,hand,false);
    line(ctx,hand[0]-3,hand[1]-1,hand[0]-2,hand[1]+1.3,1.25,'#81cabf');
    glow(ctx,cup[0],cup[1]-17,37,'#d94c80',.15);
    coffeeMug(ctx,...cup,tilt,t,sip);
    circle(ctx, hand[0], hand[1], 3, '#f5c69d', true);
    if(sip>.7) {
      ctx.globalAlpha=(sip-.7)*3.3;
      circle(ctx,head[0]+7,head[1]+5,1.25,'#101728',true);
      ctx.globalAlpha=1;
    }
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
    person(ctx, { author: true, x: 54, y: GROUND, h: 84, color: C.pink,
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
    person(ctx, { author: true, x: 144, y: GROUND, h: 90, color: C.pink, lean: .16,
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

/* ---------- scene: NexVerse, from a concept to motion ---------- */

function nvrPoly(ctx, pts, fill, outline, weight = 1) {
  ctx.beginPath();
  pts.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();
  ctx.fillStyle=fill;ctx.fill();
  if (outline) {
    ctx.strokeStyle=outline;ctx.lineWidth=weight;ctx.lineJoin='round';ctx.stroke();
  }
}

function nvrGlow(ctx,x,y,r,color,alpha) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  ctx.save();ctx.globalAlpha*=alpha;ctx.fillStyle=g;
  ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
}

// Power stroke, then a slower, folded return. Tip sampling trails the shoulder.
const NVR_WING_KEYS = [
  [0,.82,.85,0], [.12,.61,1.04,.42], [.28,-.48,1.12,1],
  [.40,-.68,1.03,.56], [.57,-.25,.78,.12], [.77,.49,.72,0], [1,.82,.85,0]
];
function nvrWingStroke(t, lag=0) {
  const phase=((t-lag)%1+1)%1;
  const i=NVR_WING_KEYS.findIndex(k=>k[0]>phase);
  const a=NVR_WING_KEYS[i-1],b=NVR_WING_KEYS[i];
  const p=ease(seg(phase,a[0],b[0]));
  const lift=ease(seg(phase,.17,.37))*(1-ease(seg(phase,.45,.82)));
  return {sweep:lerp(a[1],b[1],p), spread:lerp(a[2],b[2],p), load:lerp(a[3],b[3],p), lift};
}
function nvrWing(ctx,side,sweep,rig,tip=sweep,spread=1,load=0,torso=0) {
  ctx.save();ctx.scale(side,1);ctx.translate(0,torso);
  // Preserve the shoulder joint. Fold the outer span and let the tip trail the leading edge.
  const pt=(x,y,billow=0)=>{
    const span=clamp((x-13)/96,0,1.1), root=span*span;
    return [13+(x-13)*lerp(1,spread,Math.pow(span,.55)),
      y-sweep*(47+67*Math.max(0,-sweep))*span-(tip-sweep)*42*root+load*billow*span];
  };
  const a=pt(13,-102),b=pt(43,-133),c=pt(83,-140),d=pt(109,-111);
  const tipRim=pt(102,-91,9), lower=pt(82,-76,12),mid=pt(62,-91,9),last=pt(45,-75,6),shoulder=pt(29,-86,4);
  const m=ctx.createLinearGradient(22,-149,83,-69);
  m.addColorStop(0,'#1b152d');m.addColorStop(.54,`rgb(${Math.round(72+31*load)},${Math.round(43+22*load)},${Math.round(102+3*load)})`);m.addColorStop(1,'#0f2743');
  ctx.beginPath();ctx.moveTo(...a);ctx.quadraticCurveTo(...pt(22,-122),...b);
  ctx.quadraticCurveTo(...pt(64,-152),...c);ctx.quadraticCurveTo(...pt(107,-143),...d);
  ctx.quadraticCurveTo(...pt(91,-116,1),...tipRim);
  ctx.quadraticCurveTo(...pt(84,-111,3),...lower);
  ctx.quadraticCurveTo(...pt(77,-99,5),...mid);ctx.quadraticCurveTo(...pt(57,-87,5),...last);
  ctx.quadraticCurveTo(...pt(38,-99,2),...shoulder);ctx.closePath();
  ctx.fillStyle=m;ctx.fill();ctx.strokeStyle='#c087cd';ctx.lineWidth=1.35;ctx.stroke();
  for (const [q,r] of [[b,last],[b,mid],[c,lower],[c,tipRim],[a,shoulder]]) {
    ctx.beginPath();ctx.moveTo(...q);ctx.quadraticCurveTo((q[0]+r[0])*.48+10,(q[1]+r[1])*.5-7-load*5,...r);
    ctx.strokeStyle='#b981be';ctx.lineWidth=.85;ctx.stroke();
  }
  ctx.beginPath();ctx.moveTo(...a);ctx.quadraticCurveTo(...pt(22,-122),...b);
  ctx.quadraticCurveTo(...pt(64,-152),...c);ctx.strokeStyle='#ead0ea';ctx.lineWidth=1.2+load*.65;ctx.stroke();
  if (rig>0) {
    ctx.save();ctx.globalAlpha*=rig;
    for(const [q,r] of [[a,b],[b,c],[c,d],[b,mid],[c,lower]]) {
      line(ctx,...q,...r,2.1,'#613c50');line(ctx,...q,...r,1,'#ffcb71');
    }
    for(const [x,y] of [a,b,c,d,mid,lower]){
      nvrGlow(ctx,x,y,7,'#ffc365',.55);
      circle(ctx,x,y,2.4,'#fff0ae',true);
      circle(ctx,x,y,.95,'#54314a',true);
    }
    ctx.restore();
  }
  ctx.restore();
}

function nvrCharacter(ctx,x,y,s,{sweep=0,pose=0,rig=0,wingRig=0,land=0,lean=0,
  wings=null,drive=0}={}) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.rotate(lean);
  const flying=pose, tuck=land*5.5;
  for(const [i,side] of [[0,-1],[1,1]]){
    const w=wings?.[i]??{sweep:sweep+side*.055,tip:sweep,spread:1,load:0};
    nvrWing(ctx,side,w.sweep,wingRig*(i===0?.87:1),w.tip,w.spread,w.load,tuck);
  }
  const dark='#171c35', silver='#8185a6', border='#be9ed3', pink='#eb8fec', blue='#5ae3ef';
  const pelvis=[0,-57+tuck], neck=[0,-106+tuck], sternum=[0,-93+tuck], waist=[0,-72+tuck], head=[0,-124+tuck];
  const leftK=[-14-6*flying,-28+7*flying+tuck*.4-drive*5],
    rightK=[13+5*flying,-27-5*flying+tuck*.4-drive*3];
  const leftA=[-16-3*flying-drive*3,-3+11*flying-drive*4],
    rightA=[14+2*flying+drive*2,-3+4*flying-drive*3];
  const ls=[-15,-99+tuck],rs=[15,-99+tuck], le=[-27-9*flying,-76+9*flying+tuck],re=[26+9*flying,-76+13*flying+tuck];
  const lw=[-24-11*flying,-58+10*flying+tuck],rw=[24+11*flying,-58+10*flying+tuck];
  const cloth=ctx.createLinearGradient(-28,-88,27,-16);
  cloth.addColorStop(0,'#553e67');cloth.addColorStop(.42,'#392b58');cloth.addColorStop(1,'#1a1734');
  nvrPoly(ctx,[[-15,-87+tuck],[15,-87+tuck],[23,-21+8*flying],[17,-27], [4,-22+9*flying],[-14,-24],[-28,-16+12*flying]],cloth,'#996cae',1);
  line(ctx,-16,-80+tuck,-24,-23+12*flying,1.1,'#ba80c0');
  line(ctx,14,-78+tuck,21,-24+9*flying,1.15,'#744887');
  const paintLeg=(q,k,a,f)=>{
    line(ctx,...q,...k,11,dark);line(ctx,...k,...a,9.3,dark);
    line(ctx,q[0]+f,q[1],k[0]+f,k[1],4,'#4e547e');
    line(ctx,k[0]+f*.6,k[1]+2,a[0]+f*.6,a[1]-1,3.8,'#76768b');
    nvrPoly(ctx,[[k[0]-5,k[1]-3],[k[0]+3,k[1]-5],[k[0]+6,k[1]+2],[k[0],k[1]+7],[k[0]-6,k[1]+2]],'#7784a6',border,.9);
    nvrPoly(ctx,[[a[0]-5,a[1]-9],[a[0]+4,a[1]-9],[a[0]+4,a[1]-3],[a[0]+8*f,a[1]+3],[a[0]-4*f,a[1]+3],[a[0]-5,a[1]-1]],'#2a3152','#a49bbe',.95);
  };
  paintLeg([-7,pelvis[1]],leftK,leftA,-1);
  paintLeg([7,pelvis[1]],rightK,rightA,1);
  const paintArm=(q,k,a,f)=>{
    line(ctx,...q,...k,9,dark);line(ctx,...k,...a,8,dark);
    line(ctx,q[0]+f*2,q[1]+2,k[0]+f*2,k[1],4.6,'#62698c');
    line(ctx,k[0]+f*1.6,k[1]+1,a[0]+f*1.6,a[1],4,'#8294a8');
    nvrPoly(ctx,[[q[0]-7,q[1]-3],[q[0]+1,q[1]-8],[q[0]+7,q[1]-1],[q[0]+4,q[1]+6],[q[0]-4,q[1]+8]],'#687493',border,1);
    circle(ctx,...a,4,'#4b546f',true);
    line(ctx,a[0]-2,a[1]-2,a[0]+3,a[1]-3,.75,'#adbacf');
  };
  paintArm(ls,le,lw,-1);paintArm(rs,re,rw,1);
  ctx.save();ctx.translate(0,tuck);
  line(ctx,0,-103,0,-84,12,'#452e49');
  nvrPoly(ctx,[[-17,-99],[-8,-105],[0,-102],[8,-105],[17,-99],[14,-84],[10,-76],[12,-64],[0,-58],[-12,-64],[-10,-76],[-14,-84]],'#414666',border,1.2);
  nvrPoly(ctx,[[-13,-96],[-7,-100],[0,-94],[7,-100],[13,-96],[11,-87],[0,-82],[-11,-87]],silver,'#d7c6db',.8);
  nvrPoly(ctx,[[-8,-81],[0,-77],[8,-81],[8,-72],[0,-68],[-8,-72]],'#747b99','#aaaaad',.75);
  nvrPoly(ctx,[[-15,-64],[15,-64],[13,-59],[4,-58],[0,-55],[-4,-58],[-13,-59]],'#ad83a2','#dfb2b4',.9);
  nvrPoly(ctx,[[-4,-61],[4,-61],[7,-54],[0,-50],[-7,-54]],'#344b69',blue,.85);
  nvrPoly(ctx,[[0,-97],[4,-93],[0,-87],[-4,-93]],pink,'#ffe7f9',.85);
  nvrGlow(ctx,0,-93,13,'#ed6eeb',.43);
  // Hood, stylized visor and hair keep the fantasy figure fully clothed.
  nvrPoly(ctx,[[-14,-114],[-12,-134],[-5,-144],[1,-146],[9,-141],[16,-131],[16,-114],[10,-105],[-10,-105]],'#241e3c','#bd94d7',1.25);
  nvrPoly(ctx,[[-9,-129],[-5,-134],[6,-133],[10,-128],[8,-116],[2,-111],[-3,-111],[-9,-118]],'#d2a8b7','#e7c7d6',.8);
  nvrPoly(ctx,[[-10,-131],[-1,-139],[9,-135],[12,-126],[4,-129],[-2,-127],[-10,-124]],'#e4cae5','#fff0ff',.85);
  nvrPoly(ctx,[[9,-129],[13,-126],[14,-112],[9,-108],[6,-115]],'#ccb4d5','#e7c8e8',.8);
  line(ctx,-7,-124,7,-124,1.8,'#342842');
  line(ctx,-5,-124,-2,-124,.9,blue);line(ctx,3,-124,6,-124,.9,blue);
  line(ctx,-1,-117,4,-117,.7,'#8e5e78');
  ctx.restore();
  if(rig>0) {
    ctx.save();ctx.globalAlpha*=rig;
    const bs=[[head,neck],[neck,sternum],[sternum,waist],[waist,pelvis],[ls,sternum],[sternum,rs],[ls,le],[le,lw],[rs,re],[re,rw],[pelvis,leftK],[leftK,leftA],[pelvis,rightK],[rightK,rightA]];
    for (const [a,b] of bs){
      line(ctx,...a,...b,3,'#163a56');line(ctx,...a,...b,1.1,'#67f6f7');
    }
    for(const [a,b] of [head,neck,sternum,waist,pelvis,ls,rs,le,re,lw,rw,leftK,rightK,leftA,rightA]){
      nvrGlow(ctx,a,b,7,'#71ffff',.46);circle(ctx,a,b,2.5,'#c7ffff',true);circle(ctx,a,b,1.03,'#24627a',true);
    }
    ctx.restore();
  }
  ctx.restore();
}

function nvrTitle(ctx, words, x, y, color) {
  ctx.font='700 15px '+MONO;
  const w=Math.ceil(ctx.measureText(words).width)+19;
  box(ctx,x,y-10,w,21,'#11101f',5);
  strokeBox(ctx,x+.5,y-9.5,w-1,20,5,color,1);
  txt(ctx,words,x+w/2,y+.6,15,color);
}

function nvrWorkshop(ctx,t) {
  box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
  box(ctx,30,43,580,191,'#0d0d0d',10);
  strokeBox(ctx,30,43,580,191,10,'#464061',1);
  const p=ease(seg(t,1.25,2.85)),r=ease(seg(t,2.62,3.72)),w=ease(seg(t,3.35,4.35));
  box(ctx,46,57,351,153,'#100e21',4);
  const gg=ctx.createRadialGradient(207,123,6,207,123,165);
  gg.addColorStop(0,'#231b2b');gg.addColorStop(.56,'#101014');gg.addColorStop(1,SCENE_BLACK);
  box(ctx,48,59,347,149,gg,4);
  ctx.save();ctx.globalAlpha*=.25* p;
  for(let i=61;i<395;i+=14)line(ctx,i,61,i,207,.6,'#8596c0');
  for(let i=62;i<207;i+=14)line(ctx,47,i,394,i,.6,'#8596c0');
  ctx.restore();
  line(ctx,50,207,394,207,1,'#60517b');
  const pulse=ease(seg(t,4.35,5.25)),beat=Math.sin((t-4.45)*5);
  nvrCharacter(ctx,202,199, .93 + .03*p,{sweep:pulse*beat*.62,pose:pulse*.28,rig:r*(1-.2*pulse),wingRig:w,lean:pulse*.05*beat});
  const entries=[['01','Návrh postavy','#de97e5'],['02','Kostra a klouby','#70eef0'],['03','Rozpohybování','#f5bd70']];
  entries.forEach(([num,label,c],i)=>{
    const y=77+i*44,on=i===0||(i===1?p>.38:pulse>.28);
    box(ctx,412,y-15,182,32,on?'#211d37':'#19172b',5);
    strokeBox(ctx,412,y-15,182,32,5,on?c:'#3e3558',1);
    txt(ctx,num,427,y,12,on?c:'#857e9a');
    txt(ctx,label,442,y,13,on?'#eff0ff':'#a19bbb','left');
  });
  const a=413+166*seg(t,0,5.4);
  line(ctx,413,204,579,204,2,'#494264');line(ctx,413,204,a,204,2,'#61e0e9');
  if(w>.45)txt(ctx,'Křídla mají vlastní klouby',219,222,12,'#ffe094');
  nvrTitle(ctx,'NexVerse · po vygenerování',30,21,'#7cebfa');
}

function nvrGame(ctx,t) {
  box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
  nvrGlow(ctx,359,132,165,'#9b69a2',.27);
  for(let i=0;i<32;i++){
    const x=(i*93+10)%637,y=(i*71+4)%161;
    circle(ctx,x,y,i%5===0?1.12:.64,i%5===0?'#ead3ee':'#7f7395',true);
  }
  nvrPoly(ctx,[[0,183],[55,140],[101,154],[145,117],[173,146],[210,113],[268,174],[293,151],[338,177],[389,119],[435,151],[456,129],[490,153],[537,131],[565,164],[620,122],[640,147],[640,224],[0,224]],'#292642');
  nvrPoly(ctx,[[0,187],[58,177],[100,196],[157,178],[201,193],[265,176],[327,190],[396,176],[448,194],[514,184],[554,172],[604,181],[640,171],[640,260],[0,260]],'#211d37');
  const floor=ctx.createLinearGradient(0,183,0,252);
  floor.addColorStop(0,'#1a1a1a');floor.addColorStop(1,'#0b0b0b');
  nvrPoly(ctx,[[48,234],[116,202],[235,190],[465,191],[581,210],[628,259],[8,259]],floor,'#56456a',1);
  for(const [a,b] of [[63,135],[110,153],[500,151],[553,129],[599,154]]) {
    nvrPoly(ctx,[[a-9,197],[a-6,b],[a+9,b-11],[a+15,197]],'#322949','#6d535f',.82);
    nvrPoly(ctx,[[a-6,b+1],[a+10,b-8],[a+14,b+1],[a-4,b+8]],'#65516f','#97798b',.72);
    for(let i=0;i<4;i++)line(ctx,a-3,b+18+i*9,a+(i%2?7:10),b+15+i*9,.65,'#805f76');
  }
  const contact=9.42;
  const up=ease(seg(t,6.03,7.27)),down=ease(seg(t,7.98,contact));
  const fly=up*(1-down);
  const flight=(t-5.84)/1.07;
  const drive=nvrWingStroke(flight);
  const active=ease(seg(t,5.71,6.06))*(1-ease(seg(t,8.70,9.34)));
  const flare=ease(seg(t,8.43,9.02))*(1-ease(seg(t,contact,10.32)));
  const settle=ease(seg(t,contact,10.50));
  const wings=[-.022,.022].map((lag,i)=>{
    const root=nvrWingStroke(flight,lag),tip=nvrWingStroke(flight,lag+.115);
    const rest=lerp(.13,.25,flare)-.20*settle;
    return {sweep:lerp(rest,root.sweep,active),tip:lerp(rest,tip.sweep,active),
      spread:lerp(lerp(.84-.16*settle,1.04,flare),root.spread,active)*(i===0?.97:1),
      load:root.load*active};
  });
  const xc=lerp(240,322,ease(seg(t,5.89,8.72)));
  const yc=216-(53+8*drive.lift*active)*fly;
  const ring=ease(seg(t,5.92,7.12))*(1-.26*ease(seg(t,9.35,10.7)));
  nvrGlow(ctx,322,218,87,'#946bf3',.21*ring);
  ctx.save();ctx.translate(322,216);ctx.scale(1,.27);
  ctx.globalAlpha*=.88*ring;
  for(const [rad,c] of [[75,'#a37dff'],[63,'#e4adf2'],[47,'#7643a8']]) {
    ctx.beginPath();ctx.arc(0,0,rad,0,Math.PI*2);ctx.strokeStyle=c;ctx.lineWidth=1.75;ctx.stroke();
  }
  for(let i=0;i<12;i++){
    ctx.save();ctx.rotate(i*Math.PI/6+t*.07);
    line(ctx,54,0,61,0,1.7,'#ffd9fc');
    line(ctx,55,-4,59,0,1.25,'#ffc1fc');
    line(ctx,57,0,55,4,1.25,'#c5adff');
    ctx.restore();
  }
  ctx.restore();
  // A hint of air under a loaded downstroke. No wind on the recovery.
  const wind=drive.load*active*fly;
  if(wind>.16){
    ctx.save();ctx.globalAlpha*=.34*wind;
    for (const side of [-1,1]) for (let i=0;i<3;i++){
      const ax=xc+side*(42+18*i), ay=yc-64+i*6+drive.lift*7;
      ctx.beginPath();ctx.moveTo(ax,ay);
      ctx.quadraticCurveTo(ax+side*(11+i*2),ay+9,ax+side*(13+i*3),ay+17);
      ctx.strokeStyle=i===1?'#e7b5ee':'#a994cf';ctx.lineWidth=1.15;ctx.stroke();
    }
    ctx.restore();
  }
  const prepare=.62*ease(seg(t,5.53,5.85))*(1-ease(seg(t,6.00,6.23)));
  const hit=.85*Math.sin(seg(t,contact,10.06)*Math.PI);
  const fall=ease(seg(t,contact,10.72));
  nvrCharacter(ctx,xc,yc,.99-fly*.18,{wings,pose:fly,
    drive:drive.lift*fly*active,land:prepare+hit,
    lean:fly*(.09*drive.load*active-.045+.035*Math.sin(t*2.7))});
  if(fall>0&&fall<1) {
    for(let i=0;i<20;i++){
      const sign=i%2?1:-1,d=.25+((i*37)%85)/100;
      const x=xc+sign*(8+73*fall)*d,y=215-(7+34*Math.sin(fall*Math.PI))*d+((i%5)-2);
      nvrGlow(ctx,x,y,6+6*fall,i%4===0?'#dca27d':'#dda4cd',.30*(1-fall));
      ctx.save();ctx.globalAlpha*=(1-fall)*.62;
      circle(ctx,x,y,1.1+d*.7,'#e6bfdb',true);ctx.restore();
    }
  }
  nvrTitle(ctx,t<contact?'Ve scéně · let':'Ve scéně · měkké přistání',30,21,'#ffc47b');
}

const nexverserig = {
  dur: 10.9,
  poster: 4.18,
  draw(ctx,t) {
    const cut=ease(seg(t,5.2,5.9));
    if(cut<1)nvrWorkshop(ctx,t);
    if(cut>0){
      ctx.save();ctx.globalAlpha=cut;nvrGame(ctx,t);ctx.restore();
    }
  }
};

const ARMADA_UNITS = [
  // Armor profile, face sensor, antenna, frame width, chest insignia, status glow.
  { name:'Qwen', shell:0, visor:0, crown:1, width:24, core:0, glow:C.violet },
  { name:'Gemma', shell:1, visor:1, crown:0, width:21, core:1, glow:C.cyan },
  { name:'Pi', shell:2, visor:2, crown:2, width:19, core:2, glow:C.lime },
  { name:'Codex', shell:3, visor:3, crown:3, width:25, core:3, glow:C.pink },
  { name:'Claude', shell:4, visor:4, crown:4, width:23, core:4, glow:C.orange },
  { name:'Hermes', shell:5, visor:5, crown:5, width:22, core:5, glow:'#ffc45a' },
  { name:'DeepSeek', shell:6, visor:6, crown:6, width:26, core:6, glow:C.cyan },
  { name:'Argon', shell:7, visor:7, crown:1, width:24, core:7, glow:C.violet },
  { name:'Gemini', shell:8, visor:8, crown:7, width:21, core:8, glow:C.pink },
  { name:'Nemotron', shell:9, visor:9, crown:3, width:27, core:9, glow:C.orange }
];

const ARMADA_HELMS = [
 [[-17,-14],[10,-14],[17,-7],[17,7],[9,14],[-10,14],[-17,6]],
 [[-15,-8],[-9,-15],[8,-15],[15,-8],[17,2],[8,14],[-8,14],[-17,2]],
 [[-12,-11],[-5,-15],[5,-15],[12,-11],[15,1],[9,12],[-9,12],[-15,1]],
 [[-18,-11],[-12,-15],[12,-15],[18,-11],[18,8],[12,14],[-12,14],[-18,8]],
 [[-11,-15],[11,-15],[16,-9],[17,2],[10,10],[5,15],[-5,15],[-10,10],[-17,2],[-16,-9]],
 [[-8,-15],[8,-15],[15,-8],[21,-4],[15,5],[9,14],[-9,14],[-15,5],[-21,-4],[-15,-8]],
 [[-19,-8],[-13,-14],[13,-14],[19,-8],[16,8],[8,15],[-8,15],[-16,8]],
 [[-9,-14],[9,-14],[18,-6],[13,10],[0,16],[-13,10],[-18,-6]],
 [[0,-17],[13,-10],[17,4],[12,12],[-12,12],[-17,4],[-13,-10]],
 [[-19,-10],[-10,-15],[10,-15],[19,-10],[17,10],[10,15],[-10,15],[-17,10]]
];

function armadaPlate(ctx, points, fill, rim, thickness = 1.4) {
  ctx.beginPath();
  points.forEach(([x, y], i) => { if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (rim) {
    ctx.strokeStyle = rim;
    ctx.lineWidth = thickness;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function armadaLimb(ctx, a, b, d, col, isLeg = false) {
  const piece = (from, to, w) => {
    line(ctx, ...from, ...to, w + 4, '#09111e');
    line(ctx, ...from, ...to, w + 1, '#4d6176');
    line(ctx, ...from, ...to, w - 1, '#263442');
    line(ctx, from[0] - 1.7, from[1] - .4, to[0] - 1.7, to[1] - .4, 1, '#8496a8');
  };
  piece(a, b, isLeg ? 8 : 6);
  piece(b, d, isLeg ? 7 : 6);
  circle(ctx, ...b, isLeg ? 5 : 4.5, '#08121d');
  circle(ctx, ...b, 1.8, col, true);
}

function armadaOptics(ctx, variant, col) {
  const light=(a,b,c,d,w=2)=>line(ctx,a,b,c,d,w,col);
  const lens=(x,y,r)=>circle(ctx,x,y,r,col,true);
  switch (variant) {
    case 0: light(-11,-1,-3,-1,3); light(3,-1,11,-1,3); break;
    case 1: light(-10,-3,-5,2,2.4); light(-5,2,5,2,2.4); light(5,2,10,-3,2.4); break;
    case 2: lens(0,-1,4.2); circle(ctx,0,-1,1.35,'#f7ffff'); break;
    case 3: light(-12,-2,12,-2,3.8); light(-10,3,-4,3,1.3); light(4,3,10,3,1.3); break;
    case 4: light(-10,2,-5,-2,2.4); light(5,-2,10,2,2.4); light(-3,4,3,4,1); break;
    case 5: lens(-8,-1,3); lens(8,-1,3); light(-4,5,4,5,1.3); break;
    case 6: [-8,0,8].forEach((x,i)=>light(x,-4+i,x,2+i,2.2)); break;
    case 7: armadaPlate(ctx,[[0,-5],[6,-1],[0,3],[-6,-1]],col); light(-10,0,-8,0); light(8,0,10,0); break;
    case 8: light(-11,-1,-3,-3,2.2); light(3,-3,11,-1,2.2); light(0,-2,0,4,2.2); break;
    case 9: light(-11,-3,-3,-3,3); light(3,-3,11,-3,3); light(-7,3,7,3,1.5); break;
  }
}

function armadaAndroid(ctx, x, phase, salute, alpha, unit) {
  const {shell, visor, crown, width:w, core, glow} = unit;
  const moving=phase !== null;
  const stride=moving?Math.sin(phase):0;
  const bounce=moving?Math.abs(Math.cos(phase))*2:0;
  ctx.save();
  ctx.translate(x,GROUND);ctx.scale(.90,.77);
  ctx.globalAlpha=alpha;

  // Boot contact glow, dark alloy thigh plates and visibly mechanical joints.
  ctx.beginPath();ctx.ellipse(0,1,w*.86,3.6,0,0,2*Math.PI);ctx.fillStyle='rgba(8,12,24,.75)';ctx.fill();
  line(ctx,-w*.46,1,w*.46,1,1,glow);
  [-1,1].forEach(s=>{
    const footX=s*10+s*stride*8;
    const footY=-Math.max(0, s*stride)*3;
    armadaLimb(ctx,[s*7,-31-bounce],[s*9+s*stride*3,-16],[footX,footY-3],glow,true);
    armadaPlate(ctx,[[footX-5,footY-5],[footX+4,footY-5],[footX+8,footY],[footX-7,footY]],'#202d3f','#7d8ca2',1);
  });

  // Arms hinge at exposed shoulder, elbow and wrist servo joints.
  [-1,1].forEach(s=>{
    const a=[s*(w*.73),-57-bounce];
    const hand=s===1
      ?[lerp(w-3,13,salute),lerp(-38,-81,salute)-bounce]
      :[-w+3,-36-bounce+stride*2.5];
    const elbow=[s*(w-.2),s===1?lerp(-45,-61,salute)-bounce:-45-bounce];
    armadaLimb(ctx,a,elbow,hand,glow);
    box(ctx,hand[0]-3.2,hand[1]-3.5,6.4,6.8,'#62788a',1.8);
    line(ctx,hand[0]-1.5,hand[1]-2,hand[0]-1.5,hand[1]+2,1.15,'#121e2c');
  });

  ctx.translate(0,-bounce);
  const shoulder=w*.83, waist=11.5+(shell%3)*1.5;
  armadaPlate(ctx,[[-shoulder,-60],[-w*.57,-67],[w*.57,-67],[shoulder,-60],[waist,-37],[0,-31],[-waist,-37]],'#172638','#8899af');
  for(const s of [-1,1]){
    const x0=s*shoulder;
    const lifted=(core%3)*2.1;
    armadaPlate(ctx,[[x0-s*7,-62-lifted],[x0+s*1,-64],[x0+s*5,-58],[x0+s*2,-52],[x0-s*4,-54]],'#354659','#879bb2',1.15);
    line(ctx,x0-s*4,-60,x0+s*1,-58,1.4,glow);
  }
  line(ctx,-waist+2,-41,waist-2,-41,1.2,'#9babc0');
  if(core===0||core===3||core===7){
    armadaPlate(ctx,[[0,-62],[7,-57],[0,-49],[-7,-57]],'#0b1725',glow,1.5);
    line(ctx,-2,-56,2,-56,2,glow);
  } else if(core===1||core===5){
    circle(ctx,0,-55,6.3,'#0b1725');
    circle(ctx,0,-55,3.8,glow,true);
    line(ctx,-12,-53,-7,-53,1.2,glow);
    line(ctx,7,-53,12,-53,1.2,glow);
  } else if(core===2||core===8){
    [-5,0,5].forEach((x,i)=>box(ctx,x-1.6,-58+(i%2)*2,3.2,7,glow,1));
  } else {
    box(ctx,-8,-60,16,10,'#0b1725',2);
    line(ctx,-5,-56,5,-56,2.3,glow);
    line(ctx,-4,-53,1,-53,1.1,C.white);
  }

  // Ten distinct helmets. Shape, optics and crown vary independently of color.
  ctx.translate(0,-81);
  box(ctx,-5,9,10,10,'#111d29',1);
  line(ctx,-4,15,4,15,1.6,'#7c91a6');
  const antenna=(x,y,u,z)=>{line(ctx,x,y,u,z,1.4,'#a4b3ce');circle(ctx,u,z,2.15,glow,true)};
  if(crown===1) antenna(-11,-11,-16,-21);
  if(crown===2){antenna(-7,-11,-8,-20);antenna(7,-11,11,-18)}
  if(crown===3){antenna(13,-8,20,-16);line(ctx,13,-8,14,-3,1.4,glow)}
  if(crown===4){line(ctx,-14,-5,-18,-9,3.3,glow);line(ctx,14,-5,18,-9,3.3,glow)}
  if(crown===5){antenna(0,-13,0,-21);line(ctx,-17,-4,-21,-1,2.4,glow);line(ctx,17,-4,21,-1,2.4,glow)}
  if(crown===6){line(ctx,-9,-14,8,-17,2.9,'#a4b3ce');line(ctx,-4,-17,4,-18,1.2,glow)}
  if(crown===7){antenna(-11,-9,-16,-17);antenna(11,-9,16,-17)}
  armadaPlate(ctx,ARMADA_HELMS[shell],'#34465b','#b0bfd0',1.45);
  armadaPlate(ctx,[[-12,-6],[12,-6],[13,3],[8,7],[-8,7],[-13,3]],'#080f1c','#1d2b3c',1);
  armadaOptics(ctx,visor,glow);
  line(ctx,-5,10,5,10,1.5,shell%2?'#9aabcd':glow);
  ctx.restore();
}


const armada = {
  dur: 7.2,
  draw(ctx, t) {
    skyline(ctx);
    ground(ctx);
    // Raised command-deck lane for the back rank.
    armadaPlate(ctx, [[19,107],[487,107],[482,114],[26,114]], '#16273b', '#455773', 1);
    line(ctx, 22, 107, 484, 107, 1, 'rgba(0,247,248,.44)');
    ARMADA_UNITS.forEach((unit, i) => {
      const rank = Math.floor(i / 5);
      const p = ease(seg(t, .25 + i * .21, 1.6 + i * .21));
      const x = lerp(-42, 58 + (i % 5) * 99, p);
      const salute = seg(t, 4.4 + i * .12, 4.7 + i * .12);
      ctx.save();
      ctx.translate(0, rank ? 0 : -104);
      armadaAndroid(ctx, x, p > 0 && p < 1 ? t * 14 + i : null, ease(salute), p, unit);
      ctx.globalAlpha = p;
      box(ctx, x - 36, GROUND + 4, 72, 19, '#0f1827', 5);
      line(ctx, x - 29, GROUND + 21, x + 29, GROUND + 21, 1.2, unit.glow);
      txt(ctx, unit.name, x, GROUND + 13, 13, C.white);
      ctx.restore();
    });

    const x = lerp(667, 575, ease(seg(t, 2.6, 4)));
    const pose = ease(seg(t, 4, 4.5));
    person(ctx, { x, y: GROUND - 4, h: 94, facing: -1, author:true, color: C.pink,
      lean: -.06, legPhase: t > 2.6 && t < 4 ? t * 12 : null,
      armF: [x - lerp(19, 43, pose), lerp(164, 141, pose)] });
  }
};

/* ---------- scene: z dílny do rozsvíceného města ---------- */

function hobiPoly(ctx, points, fill, outline, weight = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = weight;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function hobiLamp(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
}

function hobiTag(ctx, label, x, y, color, align = 'center') {
  ctx.font = '700 14px ' + MONO;
  const w = Math.ceil(ctx.measureText(label).width) + 22;
  const at = align === 'left' ? x : x - w / 2;
  box(ctx, at, y - 11, w, 22, '#11171d', 5);
  strokeBox(ctx, at + .5, y - 10.5, w - 1, 21, 5, color, 1);
  txt(ctx, label, at + w / 2, y + .5, 14, color);
}

function hobiMound(ctx, x, y, s, lit) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const grad = ctx.createLinearGradient(0, -49, 0, 0);
  grad.addColorStop(0, '#a0ae55');grad.addColorStop(.54, '#677d46');grad.addColorStop(1, '#283d36');
  ctx.beginPath();
  ctx.moveTo(-54, 0); ctx.bezierCurveTo(-44, -3, -43, -45, -12, -48);
  ctx.bezierCurveTo(25, -56, 38, -26, 55, 0); ctx.closePath();
  ctx.fillStyle = grad; ctx.fill(); ctx.strokeStyle = '#b7bd7b';ctx.lineWidth = 1.1;ctx.stroke();
  // Filament layers show up on the contour of the actual printed part.
  for (let j = 0;j < 7;j++) {
    const z = -42 + j * 4.7, k = 17 + j * 4.6;
    ctx.beginPath();ctx.moveTo(-k,z+3);ctx.quadraticCurveTo(-8,z-3,k,z+2);
    ctx.strokeStyle = 'rgba(255,230,151,.29)';ctx.lineWidth = .75;ctx.stroke();
  }
  hobiPoly(ctx,[[-15,-4],[15,-4],[28,0],[22,4],[-29,4]],'#a97c4c','#603f30');
  circle(ctx,-6,-19,16,'#433526',true);
  circle(ctx,-6,-19,13.2,'#345e50',true);
  for (let j=0;j<4;j++) line(ctx,-13+j*4.5,-29,-13+j*4.5,-9, .8,'#79a076');
  circle(ctx,0,-18,2.1,'#e6bb68',true);
  circle(ctx,24,-20,7,'#4e3827',true);
  circle(ctx,24,-20,4.6,lit?'#ffe39a':'#ab8d62',true);
  if(lit)hobiLamp(ctx,25,-20,13,'#ffb956',.54);
  line(ctx,24,-23,24,-17,.75,'#724d34');
  line(ctx,21,-20,27,-20,.75,'#724d34');
  for(const [a,b] of [[-41,-6],[-33,-3],[31,-8],[43,-5],[-25,-42]]) {
    line(ctx,a,b,a+2,b-5,1.2,'#c7c97e');
    line(ctx,a,b,a-1,b-4,.9,'#94af62');
  }
  ctx.restore();
}

function hobiWoodTree(ctx,x,y,s,lit) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const bark='#a06d42', light='#e0b780', dark='#4d3529';
  hobiPoly(ctx,[[-10,1],[-5,-45],[-1,-63],[3,-47],[8,1]],bark,dark,1.1);
  for(let i=0;i<5;i++) {
    ctx.beginPath();ctx.moveTo(-5+i*2.7,-8);
    ctx.quadraticCurveTo(-6+i*3,-25,-2+i,-52);
    ctx.strokeStyle=i%2?dark:'#c79361';ctx.lineWidth=.8;ctx.stroke();
  }
  for(const [a,b,r] of [[-21,-52,18],[20,-55,19],[0,-72,23],[-5,-57,23]]) {
    hobiPoly(ctx,[[a-r,b+3],[a-r*.72,b-r*.32],[a-r*.25,b-r*.66],[a+r*.36,b-r*.7],[a+r*.84,b-r*.26],[a+r,b+5],[a+r*.45,b+13],[a-r*.64,b+12]],'#6c794b','#c4a16e',.9);
  }
  for(let i=0;i<11;i++) {
    const a=-32+i*6.4;const b=-61-12*Math.cos((i-5)/4);
    line(ctx,a,b,a+7,b-4,.8,'#a9a065');
    line(ctx,a,b,a+7,b+2,.65,'#92814e');
  }
  hobiPoly(ctx,[[-23,-33],[14,-33],[23,-28],[-22,-27]],light,dark,1.2);
  hobiPoly(ctx,[[-16,-32],[-16,-48],[7,-52],[16,-47],[16,-31]],'#c79966',dark,1);
  hobiPoly(ctx,[[-20,-47],[-4,-61],[19,-48],[11,-43],[-17,-44]],'#8f533a','#563629',1.2);
  line(ctx,-6,-59,13,-46,.8,'#d7a978');
  box(ctx,-8,-44,7,9,lit?'#ffe094':'#5f412e',1);
  box(ctx,5,-43,5,8,lit?'#ffe094':'#6a4530',1);
  line(ctx,-22,-28,20,-28,1,'#f3bf85');
  line(ctx,13,-28,32,-8,2,'#bd8e62');
  line(ctx,15,-26,34,-7,1.2,dark);
  for(let i=0;i<6;i++)line(ctx,16+i*2.52,-25+i*2.7,20+i*2.52,-25+i*2.7,.85,light);
  if (lit) hobiLamp(ctx,0,-41,18,'#ffb75a',.57);
  ctx.restore();
}

function hobiWorkshop(ctx,t) {
  box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
  box(ctx,18,40,262,109,'#241f30',10);
  strokeBox(ctx,18,40,262,109,10,'#4a4458',1);
  for(let y=52;y<145;y+=10)for(let x=28;x<273;x+=10)circle(ctx,x,y,.81,'#61516b',true);
  line(ctx,49,61,64,96,3,'#9b95ae');line(ctx,48,61,58,56,4,'#da9a68');
  line(ctx,83,67,84,108,5,'#9cb9bb');line(ctx,79,73,71,65,2,'#8eaaab');line(ctx,88,73,95,66,2,'#8eaaab');
  strokeBox(ctx,119,66,45,21,3,'#b6988f',1.3);
  line(ctx,127,76,151,76,2,'#b6988f');
  box(ctx,286,52,331,102,'#201e2a',6);strokeBox(ctx,286,52,331,102,6,'#544447',1.2);
  for(let i=0;i<10;i++)line(ctx,291,60+i*10,609,60+i*10,.8,'#38303c');
  for(let i=0;i<7;i++)line(ctx,300+i*49,55,300+i*49,154,.8,'#38303c');
  const lamp=ctx.createLinearGradient(270,63,316,185);
  lamp.addColorStop(0,'rgba(255,183,102,.40)');lamp.addColorStop(1,'rgba(255,184,100,0)');
  hobiPoly(ctx,[[256,61],[294,62],[372,184],[176,184]],lamp);
  line(ctx,227,152,221,84,4,'#8b8d9f');line(ctx,221,84,267,59,4,'#a0a1ae');
  hobiPoly(ctx,[[251,56],[280,52],[299,65],[253,73]],'#b2a1a0','#523e47');
  line(ctx,253,73,299,65,2,'#ffce87');
  hobiLamp(ctx,285,163,86,'#eeb068',.14);
  box(ctx,24,181,594,23,'#875741',4);box(ctx,24,181,594,6,'#c59167',3);
  box(ctx,36,201,12,35,'#513a35',2);box(ctx,588,201,12,35,'#513a35',2);
  for(let i=0;i<5;i++)line(ctx,58,190+i*2.5,578-(i%3)*18,190+i*2.5,.65,'#a57459');
  const touch=ease(seg(t,.20,1.5));
  const ax=184+3*Math.sin(t*2), py=155+2*Math.sin(t*3);
  person(ctx,{x:ax,y:230,h:111,author:true,color:'#5bdfca',limbColor:'#8ce8df',lean:.53,
      stance:15,crouch:5,armF:[lerp(230,260,touch),lerp(145,py,touch)],armB:[244,172],armBend:-1});
  box(ctx,253,172,78,8,'#173d3b',2);strokeBox(ctx,253,172,78,8,2,'#7dbb86',1);
  for(let i=0;i<8;i++){circle(ctx,262+i*8,175.5,1.45,'#ffd289',true);line(ctx,265+i*8,174,268+i*8,178,.65,'#89b88f')}
  const sx=lerp(225,255,touch), sy=lerp(142,151,touch);
  ctx.beginPath();ctx.moveTo(sx+7,sy+3);ctx.bezierCurveTo(sx-20,sy+9,351,213,363,170);
  ctx.strokeStyle='#e0746b';ctx.lineWidth=1.35;ctx.stroke();
  line(ctx,sx,sy,sx+17,sy+11,5,'#6a637a');
  line(ctx,sx+16,sy+10,sx+29,sy+22,2.2,'#e4d4bd');
  box(ctx,346,146,34,32,'#483844',4);strokeBox(ctx,346,146,34,32,4,'#a98b97',1);
  circle(ctx,355,157,2.4,'#ff9877',true);circle(ctx,370,167,4.7,'#776773',true);
  const a=ease(seg(t,1.2,1.6))*(1-ease(seg(t,3.8,4.4)));
  hobiLamp(ctx,285,175,25,'#ffc869',a*(.36+.08*Math.sin(t*13)));
  if(a>.01) {
    ctx.save();ctx.globalAlpha*=a;
    circle(ctx,285,175,2.1,'#ffdf95',true);
    for(let i=0;i<7;i++){
      const d=(t*.83+i*.147)%1, a0=3.45+i*.44;
      const x=285+Math.cos(a0)*d*24,y=175+Math.sin(a0)*d*28+d*d*9;
      line(ctx,x,y,x-Math.cos(a0)*3,y-Math.sin(a0)*3,1,'#ffc37f');
    }
    ctx.restore();
  }
  const reveals=ease(seg(t,1.5,2.8));
  ctx.save();ctx.globalAlpha*=reveals;
  hobiMound(ctx,443,177,1.03,false);hobiWoodTree(ctx,563,176,1.05,false);
  hobiTag(ctx,'3D tisk',439,76,'#bfe7a1');
  hobiTag(ctx,'Gravírované dřevo',533,42,'#e4b785');
  ctx.restore();
  hobiTag(ctx,'V dílně · pájení',22,19,'#ffce9a','left');
}

const hobiHomes=[
  [115,116,24,32],[137,106,23,37],[162,104,30,51],[193,105,24,32],[217,111,31,34],
  [253,99,20,39],[277,104,29,53],[305,109,22,29],[338,103,26,39],[362,110,23,43],
  [398,106,27,42],[428,108,25,31],[453,112,29,46],[484,115,23,32],[510,117,29,41],
  [118,138,26,32],[147,130,30,42],[212,132,27,40],[253,128,26,33],[283,135,32,54],
  [314,133,25,41],[339,139,23,33],[392,139,27,48],[418,143,22,36],[488,151,26,50],
  [176,157,26,37],[205,155,28,47],[232,154,26,40],[278,157,30,30],[311,158,29,39],
  [345,165,27,39],[373,165,24,31],[403,169,30,38]
];

function hobiBuilding(ctx,x,y,w,h,i,lights) {
  const color=['#776979','#89666b','#64777f','#787b69','#786891'][i%5];
  const roof=['#ab7369','#9e654f','#5b627d','#9c7951','#7973a5'][i%5];
  const wallY=y-h, d=6;
  hobiPoly(ctx,[[x+w,wallY+5],[x+w+d,wallY-1],[x+w+d,y-6],[x+w,y]],'#353441','#161b26');
  box(ctx,x,wallY+5,w,h-5,color,1);
  hobiPoly(ctx,[[x-3,wallY+7],[x+w*.49,wallY-9],[x+w+3,wallY+7]],roof,'#d5a28a',.66);
  hobiPoly(ctx,[[x+w*.49,wallY-9],[x+w*.49+d,wallY-14],[x+w+d,wallY+1],[x+w+3,wallY+7]],'#665965','#b38277',.6);
  line(ctx,x+.7,y-1,x+w-1,y-1,1,'#242333');
  const rows=h>39?3:2;
  for(let a=0;a<rows;a++)for(let b=0;b<2;b++) {
    const u=x+w*(b?.59:.22),v=wallY+13+a*9;
    const on=lights>((i*13+a*11+b*7)%29)/35;
    box(ctx,u,v,3.5,5,on?'#ffe1a0':'#363743',.7);
    if(on&&((i+a+b)%3===0))hobiLamp(ctx,u+1,v+2,8,'#ffb755',.48);
  }
  box(ctx,x+w*.44,y-9,w*.15,8,lights>.45?'#bb8b63':'#463d43',1);
}

function hobiRail(ctx,x,y,rx,ry) {
  for(let i=0;i<88;i++){
    const a=2*Math.PI*i/88,s=Math.sin(a),c=Math.cos(a);
    line(ctx,x+(rx-7)*c,y+(ry-3)*s,x+(rx+7)*c,y+(ry+3)*s,2,'#926d5b');
  }
  for(const k of [-3,3]) {
    ctx.beginPath();ctx.ellipse(x,y,rx+k,ry+k*.37,0,0,2*Math.PI);
    ctx.strokeStyle=k>0?'#cbc4b3':'#d39971';ctx.lineWidth=1.7;ctx.stroke();
  }
}

function hobiTrain(ctx,t,cx,cy,rx,ry,lights,front) {
  const phi=5.1+(t-6.2)*1.13;
  for(let i=3;i>=0;i--){
    const a=phi-i*.16;
    if ((Math.sin(a)>.10)!==front) continue;
    const x=cx+rx*Math.cos(a),y=cy+ry*Math.sin(a);
    const dir=Math.atan2(ry*Math.cos(a),-rx*Math.sin(a));
    ctx.save();ctx.translate(x,y);ctx.rotate(dir);
    if(i===0&&lights>.3){
      const cone=ctx.createLinearGradient(12,0,70,0);
      cone.addColorStop(0,'rgba(255,225,129,.35)');cone.addColorStop(1,'rgba(255,225,129,0)');
      hobiPoly(ctx,[[13,-2],[67,-14],[76,12],[13,1]],cone);
    }
    line(ctx,-13,4,13,4,2,'#1e2030');
    for(const k of [-9,9]){circle(ctx,k,4,3.4,'#0c1820',true);circle(ctx,k,4,1.1,'#bda98f',true)}
    if(i===0){
      box(ctx,-14,-8,24,11,'#aa5148',2);box(ctx,2,-12,13,14,'#dc7461',3);
      box(ctx,-14,-13,11,12,'#784753',2);box(ctx,-13,-16,11,3,'#e39a77',1);
      box(ctx,8,-17,4,6,'#67545a',1);
      circle(ctx,15,-5,2.4,'#fff0ab',true);
      box(ctx,-11,-11,5,4,'#ffdc9a',1);
    }else{
      box(ctx,-14,-9,28,12,i===2?'#475f6d':'#67724e',2);
      line(ctx,-12,-9,12,-9,1,'#cdad8b');
      for(const k of [-9,-3,3,9])box(ctx,k,-6,3.1,4,lights>.3?'#ffd391':'#60636e',.65);
    }
    if(i>0)line(ctx,-14,2,-18,2,1,'#b09780');
    ctx.restore();
  }
}

function hobiCity(ctx,t,inset) {
  box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
  hobiLamp(ctx,358,125,236,'#55476b',.31);
  for(let i=0;i<36;i++) {
    const x=(17+i*103)%624+8,y=(11+i*23)%74+3;
    circle(ctx,x,y,i%7===0?1.1:.6,i%5===0?'#dacdc4':'#766d86',true);
  }
  hobiPoly(ctx,[[0,99],[49,63],[91,82],[124,58],[175,88],[222,64],[284,88],[306,72],[367,97],[410,68],[474,86],[510,57],[572,83],[610,67],[640,95],[640,138],[0,138]],'#242d40');
  const lights=ease(seg(t,5.25,8.35));
  ctx.save();ctx.translate(320,149);ctx.scale(1-inset*.10,1-inset*.10);ctx.translate(-320,-149);
  hobiPoly(ctx,[[28,141],[96,98],[544,98],[610,145],[593,232],[49,232]],'#795645','#b18561',1.3);
  hobiPoly(ctx,[[49,211],[593,211],[593,232],[49,232]],'#4e3a35','#a77556',1.5);
  for(let i=0;i<4;i++)line(ctx,52,216+i*4,587,216+i*4,.76,'#765646');
  hobiPoly(ctx,[[29,141],[96,98],[544,98],[610,145],[591,210],[51,210]],'#334a43','#b68e64',1.4);
  hobiPoly(ctx,[[36,140],[106,102],[544,102],[600,145],[589,206],[54,206]],'#46574b');
  for(let i=0;i<8;i++) {
    const q=65+i*64;
    hobiPoly(ctx,[[q,159],[q+15,118],[q+48,120],[q+64,150],[q+55,177],[q+8,177]],i%2?'#536857':'#5d6d59');
  }
  ctx.beginPath();ctx.moveTo(361,109);ctx.bezierCurveTo(343,123,437,139,439,166);
  ctx.bezierCurveTo(444,181,496,192,551,191);
  ctx.strokeStyle='#263f51';ctx.lineWidth=14;ctx.stroke();
  ctx.strokeStyle='#55a1a8';ctx.lineWidth=9.5;ctx.stroke();
  ctx.strokeStyle='#7db9b6';ctx.lineWidth=1;ctx.stroke();
  hobiRail(ctx,322,164,255,37);
  // A deliberately visible wooden bridge across the miniature river.
  for(const x of [442,451,460,469])line(ctx,x,176,x,187,1.7,'#9e7a5a');
  line(ctx,440,178,475,179,3,'#c9a373');line(ctx,441,175,474,176,1.7,'#d9b786');
  hobiTrain(ctx,t,322,164,255,37,lights,false);
  for(let i=0;i<hobiHomes.length;i++){
    const [x,y,w,h]=hobiHomes[i];hobiBuilding(ctx,x,y,w,h,i,lights);
  }
  hobiMound(ctx,116,176,1.15,lights>.55);
  hobiMound(ctx,163,178,.72,lights>.55);
  hobiWoodTree(ctx,537,174,1.23,lights>.46);
  hobiWoodTree(ctx,570,171,.72,lights>.46);
  for(let i=0;i<11;i++){
    const x=63+i*50+(i%2)*6,y=191+(i%3)*3;
    line(ctx,x,y,x,y-9,1.25,'#927d66');
    if(lights>i*.069){hobiLamp(ctx,x,y-9,10,'#ffc277',.43);circle(ctx,x,y-9,1.45,'#ffdfa0',true)}
  }
  hobiTrain(ctx,t,322,164,255,37,lights,true);
  box(ctx,69,219,45,10,'#272933',2);strokeBox(ctx,69,219,45,10,2,'#b28068',.8);
  box(ctx,73,221,10,5,lights>.4?'#99dfa0':'#506158',1);
  for(let i=0;i<5;i++)circle(ctx,87+i*5,224,.8,'#aa7464',true);
  line(ctx,115,224,142,224,1.1,'#d47d7c');line(ctx,142,224,150,233,1.1,'#d47d7c');
  ctx.restore();
  hobiTag(ctx,'Z dílny · město na hraní',21,20,'#ffcf91','left');
  hobiTag(ctx,'Hobitín',114,244,'#bce3a0');
  hobiTag(ctx,'Elfí svět',534,244,'#e0c394');
}

const hobitin = {
  dur: 11,
  poster: 9.1,
  draw(ctx, t) {
    const reveal=ease(seg(t,4.0,5.62));
    if(reveal<1)hobiWorkshop(ctx,t);
    if(reveal>0){
      ctx.save();ctx.globalAlpha=reveal;
      hobiCity(ctx,t,1-reveal);
      ctx.restore();
    }
  }
};

/* ---------- scene: five blocks become a neighborhood ---------- */

function ppaPoly(ctx, pts, fill, stroke, weight=1) {
  ctx.beginPath();
  pts.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.lineJoin='round';ctx.stroke();}
}

function ppaGlow(ctx,x,y,r,color,a) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  ctx.save();ctx.globalAlpha*=a;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);ctx.restore();
}

function ppaFlat(ctx,x,y,w,h,t,district,i) {
  const start=ease(seg(t,.55+i*.28,1.14+i*.28));
  if(!start)return;
  ctx.save();ctx.translate(x,y);ctx.scale(1,start);
  const c=ctx.createLinearGradient(0,-h,w,0);
  c.addColorStop(0,district>.5?'#545171':'#343847');c.addColorStop(1,district>.5?'#33374f':'#222534');
  ppaPoly(ctx,[[0,-h],[10,-h-8],[w+10,-h-8],[w,-h]],'#60546e','#7c7290',.85);
  ppaPoly(ctx,[[w,-h],[w+10,-h-8],[w+10,-8],[w,0]],'#26283e','#77718a',.9);
  box(ctx,0,-h,w,h,c,0);strokeBox(ctx,0,-h,w,h,0,district>.5?'#c38fd0':'#8c91a4',1);
  for(let k=7;k<h-7;k+=11) {
    line(ctx,2,-h+k+7,w-2,-h+k+7,.6,district>.55?'#9b789f':'#595b6b');
    for(let j=7;j<w-4;j+=10){
      const lively=(i*17+j*31+k*11)%24<district*22;
      box(ctx,j,-h+k,5,5,lively?'#ffcd90':district>.5?'#505574':'#656977',.8);
      if(lively && (k+j)%5===0)ppaGlow(ctx,j+2,-h+k+2,8,'#ffb579',.4);
      if(district>.62 && (k+j+i)%3===1)line(ctx,j-1,-h+k+7,j+6,-h+k+7,.75,'#cd95b7');
    }
    line(ctx,w+2,-h+k,w+8,-h+k-5,.6,'#65637b');
  }
  box(ctx,w*.46,-12,9,13,district>.5?'#a8839c':'#5f6372',1);
  if(district>.75)line(ctx,0,-h+1,w,-h+1,1.1,'#e3a9d8');
  ctx.restore();
}

function ppaVendor(ctx,x,y,show,t) {
  if(show<=0)return;
  ctx.save();ctx.globalAlpha*=show;ctx.translate(x,y);
  const feed=ease(seg(t,8.75,9.20))*(1-ease(seg(t,9.60,10.03)));
  box(ctx,0,-39,98,41,'#382541',5);
  strokeBox(ctx,0,-39,98,41,5,'#c38aa9',1.25);
  box(ctx,11,-31,75,25,'#4e3154',2);
  box(ctx,13,-30,70,6,'#291e34',1);
  for(let i=0;i<7;i++){
    box(ctx,15+9*i,-31,5,5,i%2?'#9da7a1':'#d18a81',1);
    box(ctx,16+9*i,-21,5,5,i%2?'#9ea2cd':'#edb380',1);
  }
  ppaPoly(ctx,[[-4,-37],[1,-50],[94,-50],[102,-37]],'#df9a95','#fcbaaa',1);
  for(let i=1;i<8;i++)ppaPoly(ctx,[[i*12-1,-50],[i*12+4,-50],[i*12+6,-37],[i*12+1,-37]],'#633d63');
  box(ctx,22,-62,56,15,'#2d2538',4);strokeBox(ctx,22,-62,56,15,4,'#ffc386',.85);
  txt(ctx,'OBCHOD',50,-54.4,11,'#ffd3a1');
  ppaGlow(ctx,47,-25,30,'#ffc884',.23);
  circle(ctx,62,-23,5,'#f2b396',true);
  box(ctx,58,-26,8,2,'#483246',1);
  line(ctx,61,-18,61,-7,7.6,'#7c8bab');
  line(ctx,64,-15,75+feed*13,-11+feed*6,2.1,'#fac1a5');
  line(ctx,58,-15,52,-9,2.1,'#fac1a5');
  box(ctx,0,-8,97,5,'#af786f',1);
  if(feed>.2){
    const prog=ease(seg(t,9.19,9.67)),xx=lerp(83,111,prog),yy=lerp(-8,-2,prog)-Math.sin(prog*Math.PI)*10;
    box(ctx,xx,yy,5,3,'#ffd49a',.6);
  }
  ctx.restore();
}

function ppaWalker(ctx,x,y,phase,col,flip=1,s=.78) {
  ctx.save();ctx.translate(x,y);ctx.scale(s*flip,s);
  const a=Math.sin(phase), b=Math.sin(phase+Math.PI);
  const h=Math.cos(phase*2)*.75;
  line(ctx,-3,-13,4*a-.6,Math.min(0,b*4),2.7,'#48364f');
  line(ctx,4,-13,4*b+1,Math.min(0,a*4),3.0,'#705a73');
  line(ctx,-1,-31+h,1,-12,7.0,col);
  line(ctx,1,-29+h,-3+5*a,-22,2.6,'#e7ae9c');
  line(ctx,3,-27+h,6+5*b,-20,2.5,'#dca08c');
  circle(ctx,1,-38+h,5,'#e3ad95',true);
  line(ctx,-4,-39+h,5,-41+h,2.1,'#514058');
  ctx.restore();
}

function ppaDog(ctx,x,y,t,s) {
  ctx.save();ctx.translate(x,y);ctx.scale(-s,s);
  const tail=Math.sin(t*7)*4.5;
  ctx.beginPath();ctx.moveTo(-15,-10);ctx.quadraticCurveTo(-19,-18,-24,-14+tail);
  ctx.strokeStyle='#d2a175';ctx.lineWidth=2.7;ctx.lineCap='round';ctx.stroke();
  const head=-15+Math.sin(t*5)*.8-3*ease(seg(t,9.05,9.45));
  line(ctx,-13,-5,-16,1,2.7,'#8e624f');line(ctx,8,-5,9,1,2.9,'#b17f66');
  ctx.beginPath();ctx.ellipse(-4,-8,13.7,6,0,0,Math.PI*2);ctx.fillStyle='#be886c';ctx.fill();ctx.strokeStyle='#e2b190';ctx.lineWidth=1;ctx.stroke();
  circle(ctx,9,head,7,'#c99176',true);box(ctx,11,head+1,9,6,'#efbf9c',2);
  ppaPoly(ctx,[[4,head-3],[7,head-6],[9,head-5],[9,head+5],[5,head+3]],'#916456','#a57463',.55);
  circle(ctx,12,head-.7,1.05,'#372d3e',true);circle(ctx,20,head+2,1.45,'#4c3445',true);
  line(ctx,5,head+5,12,head+5,1.45,'#74d5cf');
  ctx.restore();
}

function ppaCat(ctx,x,y,t,s) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ctx.beginPath();ctx.moveTo(-11,-5);ctx.bezierCurveTo(-26,-1,-26,-18,-17,-15+Math.sin(t*2.7)*3);
  ctx.strokeStyle='#c9a0c1';ctx.lineWidth=2.65;ctx.lineCap='round';ctx.stroke();
  ctx.beginPath();ctx.ellipse(-4,-5,9,6,0,0,Math.PI*2);ctx.fillStyle='#a982b3';ctx.fill();ctx.strokeStyle='#dabbda';ctx.lineWidth=1;ctx.stroke();
  const b=Math.sin(t*3)*.65;
  circle(ctx,4,-13+b,6.1,'#c4a0ca',true);
  ppaPoly(ctx,[[-1,-16+b],[-1,-22+b],[3,-17+b],[8,-22+b],[9,-15+b]],'#c4a0ca','#e5b7d5',.7);
  circle(ctx,4,-13+b,.73,'#312b41',true);circle(ctx,8,-13+b,.73,'#312b41',true);
  line(ctx,8,-11+b,13,-10+b,.7,'#eabece');line(ctx,8,-9+b,13,-7+b,.7,'#eabece');
  ctx.restore();
}

function ppaPanel(ctx,t,story) {
  box(ctx,22,47,181,187,'#17182b',9);
  strokeBox(ctx,22,47,181,187,9,'#4a4b70',1);
  box(ctx,35,59,155,64,'#201e38',7);
  strokeBox(ctx,35,59,155,64,7,'#84e8ec',1.05);
  txt(ctx,'ZADÁNÍ',47,70,10,'#70e1e9','left');
  txt(ctx,'Přidej do hry',112,91,16,'#f4ecfc');
  txt(ctx,'pět paneláků.',112,110,16,'#f4ecfc');
  const con=ease(seg(t,3.55,4.62));
  box(ctx,37,139,145,30,'#151a2e',5);
  strokeBox(ctx,37,139,145,30,5,story?'#d993c5':'#8c8bae',.8);
  const count=clamp(1+Math.floor((t-.90)/.28),0,5);
  txt(ctx,story?'Agent už mě zná.':count+' / 5 paneláků',108,154,12,story?'#f0a9d2':'#cfdef2');
  ctx.save();ctx.globalAlpha*=1-con;
  txt(ctx,'PŘEDTÍM · DOSLOVA',111,193,10,'#9b9fb9');
  ctx.restore();
  if(con>0) {
    ctx.save();ctx.globalAlpha*=con;
    box(ctx,39,180,28,21,'#39446a',4);strokeBox(ctx,39,180,28,21,4,'#8beced',1);
    line(ctx,53,179,53,174,1,'#87d9e8');circle(ctx,53,173,1.7,'#f3a5cf',true);
    for(const x of [47,60])circle(ctx,x,189,2.0,'#8ff5ef',true);
    const prompt=t<5.55?'A obyvatelé…':t<6.85?'A obchod…':t<8.60?'A prodavač…':t<9.85?'A pes…':'A kočka!';
    txt(ctx,prompt,78,190,13,'#ffe0ab','left');
    const chain=clamp(Math.floor((t-4.1)/1.07),0,6);
    for(let i=0;i<6;i++)box(ctx,42+i*24,219,18,3,i<=chain?'#db93be':'#38324f',1);
    ctx.restore();
  }
}

function ppaNeighborhood(ctx,t,story) {
  box(ctx,214,47,407,187,'#171829',8);
  strokeBox(ctx,214,47,407,187,8,story?'#906d9c':'#515171',1);
  const g=ctx.createLinearGradient(0,50,0,225);
  g.addColorStop(0,story?'#211a3a':'#202235');g.addColorStop(1,story?'#41314a':'#242536');
  ctx.save();ctx.beginPath();ctx.roundRect(217,50,401,181,7);ctx.clip();
  box(ctx,217,50,401,181,g,0);
  if(story){
    ppaGlow(ctx,448,141,166,'#a16daa',story*.16);
    for(let i=0;i<18;i++)circle(ctx,229+(i*109)%383,58+(i*53)%65,i%7===0?1.0:.63,'#a794b0',true);
  }else{
    for(let x=232;x<616;x+=18)line(ctx,x,77,x,196,.66,'#454761');
    for(let y=78;y<198;y+=18)line(ctx,217,y,617,y,.66,'#454761');
  }
  const pos=[243,316,389,462,535];
  const h=[63,72,64,77,69];
  const base=171;
  box(ctx,217,base,400,58,story?'#554356':'#313344',0);
  line(ctx,217,base,618,base,1,story?'#9a7590':'#80819d');
  for(let i=0;i<5;i++)ppaFlat(ctx,pos[i],base,44,h[i],t,story,i);
  if(story<.35) {
    for(let i=0;i<5;i++){
      const a=ease(seg(t,.66+i*.28,1.14+i*.28));
      if(a<=0)continue;
      ctx.save();ctx.globalAlpha*=a;circle(ctx,pos[i]+22,194,10,'#32364e',true);
      txt(ctx,String(i+1),pos[i]+22,194,11,'#d2d7e8');ctx.restore();
    }
  } else {
    const inf=ease(seg(t,4.15,5.45));
    ctx.save();ctx.globalAlpha*=inf;
    box(ctx,217,178,403,19,'#785568',0);box(ctx,217,197,403,34,'#322b45',0);
    line(ctx,218,197,618,197,1.1,'#c297aa');line(ctx,218,228,618,228,1,'#8c6684');
    for(let x=217;x<618;x+=29)line(ctx,x,213,x+16,213,1.3,'#9e7a90');
    for(let i=0;i<6;i++)line(ctx,473+i*5,199,473+i*5,225,2.2,'#b6a2af');
    for(const x of [239,370,504,601]){
      line(ctx,x,188,x,160,1.8,'#ba9dac');line(ctx,x,160,x+9,160,2,'#ba9dac');
      ppaGlow(ctx,x+9,162,20,'#ffc984',.41);circle(ctx,x+9,162,1.9,'#ffe7b0',true);
    }
    const crowd=ease(seg(t,4.82,5.9));
    if(crowd){
      ctx.save();ctx.globalAlpha*=crowd;
      const v=seg(t,5.0,10.5);
      ppaWalker(ctx,lerp(247,373,v),194,t*6,'#9dc5a6');
      ppaWalker(ctx,lerp(593,524,v),195,t*6.2,'#93b7d6',-1,.72);
      ppaWalker(ctx,lerp(439,545,v),222,t*6.6,'#d6a0ad',1,.84);
      ctx.restore();
    }
    ppaVendor(ctx,389,194,ease(seg(t,5.65,6.75)),t);
    const buyer=ease(seg(t,6.75,7.45));
    if(buyer){
      ctx.save();ctx.globalAlpha*=buyer;
      ppaWalker(ctx,lerp(490,409,ease(seg(t,7.1,8.5))),196,t<8.5?t*7:0,'#a99bd0',-1,.78);
      ctx.restore();
    }
    const dog=ease(seg(t,7.8,8.7)),cat=ease(seg(t,9.2,9.8));
    if(dog){
      ctx.save();ctx.globalAlpha*=dog;
      ppaDog(ctx,516+lerp(16,0,dog),192,t,1.14);
      ctx.restore();
    }
    if(cat){
      ctx.save();ctx.globalAlpha*=cat;ppaCat(ctx,561,192,t,1.27);ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
  if(story>.6)txt(ctx,'POTOM · UŽ JE Z TOHO CELÁ ČTVRŤ',419,62,11,'#f3c4df');
  else txt(ctx,'PŘEDTÍM · PĚT PANELÁKŮ',418,62,11,'#aebaee');
}

const slozite = {
  dur: 11.35,
  poster: 10.55,
  draw(ctx, t) {
    box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
    ppaGlow(ctx,484,93,136,'#414465',.24);
    const story=ease(seg(t,3.6,4.8));
    ppaPanel(ctx,t,story>.52);
    ppaNeighborhood(ctx,t,story);
    txt(ctx,'KDYŽ JEDNODUCHÉ ZADÁNÍ NABOBTNÁ',320,25,15,'#c5edfa');
    if(t>10.25)txt(ctx,'"Přidej budovy" už neberu na lehkou váhu.',320,246,11,'#ffd39e');
  }
};


/* ---------- Chronicle additions ---------- */

function speech(ctx, text, x, y, w, color) {
  box(ctx, x - w / 2, y - 18, w, 36, '#0b0b0b', 10);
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

// An easy, one-time bloom only for five stars; the final frame stays still.
function ratingFireworks(ctx, t) {
  for (const [x, y, radius, color, start] of [
    [106, 69, 51, C.pink, 2.45], [557, 59, 52, C.cyan, 2.66], [502, 82, 26, C.lime, 2.88]
  ]) {
    const p = ease(seg(t, start, start + .78));
    if (p <= 0) continue;
    ctx.save();
    ctx.globalAlpha = .67 * p;
    for (let i = 0; i < 13; i++) {
      const angle = i * Math.PI * 2 / 13;
      const end = radius * p * (.74 + (i % 3) * .13);
      const inner = end * .54;
      const ux = Math.cos(angle), uy = Math.sin(angle);
      line(ctx, x + ux * inner, y + uy * inner, x + ux * end, y + uy * end, 2.2, color);
      if (i % 3 === 0) circle(ctx, x + ux * (end + 4), y + uy * (end + 4), 2, color, true);
    }
    ctx.restore();
  }
}

const hodnoceni = {
  dur: 4.7,
  draw(ctx, t, vote = 0) {
    chronicleStage(ctx, vote === 5 ? C.lime : C.pink);
    const walk = vote ? ease(seg(t, 1.10, 2.45)) : 0;
    const showPoint = vote && t >= 2.45;
    const cheer = vote === 5 && showPoint;
    if (cheer) ratingFireworks(ctx, t);
    box(ctx, 177, 24, 286, 77, '#080808', 11);
    strokeBox(ctx, 177, 24, 286, 77, 11, C.cyan, 1.4);
    txt(ctx, 'FORMULÁŘ 05/05', 320, 44, 13, C.cyan);
    if (showPoint) circle(ctx, 404, 74, 20, C.lime, false);
    for (let i = 0; i < 5; i++) {
      star(ctx, 236 + i * 42, 74, i < vote || !vote || (i === 4 && showPoint) ? '#ffe086' : '#59617a');
    }

    const placard = vote > 0 && vote < 5 && showPoint;
    person(ctx, { author: true, x: 101, y: GROUND, h: 82, color: C.lime, facing: 1,
      armF: placard ? [143, 166] : cheer ? [126, 117 - Math.sin(t * 7) * 5] : undefined,
      armB: cheer ? [77, 117 + Math.sin(t * 7) * 5] : undefined });
    if (cheer) speech(ctx, 'DĚKUJU!', 106, 92, 110, C.lime);
    txt(ctx, 'AUTORKA', 101, GROUND + 18, 12, C.lime);
    if (placard) {
      line(ctx, 143, 138, 143, 204, 4, '#aeb6d9');
      box(ctx, 142, 128, 234, 48, '#221630', 7);
      strokeBox(ctx, 142, 128, 234, 48, 7, C.pink, 2);
      txt(ctx, 'NE, NE, NE!', 259, 142, 19, '#ffd1f2');
      txt(ctx, 'TUDY CESTA NEVEDE!', 259, 161, 17, '#ffd1f2');
      circle(ctx, 143, 166, 3.2, '#fff0de', true);
    }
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

/* ---------- scene: two worlds on one horizon ---------- */

function mvsPoly(ctx, pts, fill, stroke = null, weight = 1) {
  ctx.beginPath();
  pts.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  if (stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.lineJoin='round';ctx.stroke();}
}

function mvsGlow(ctx,x,y,r,color,alpha) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  ctx.save();ctx.globalAlpha*=alpha;ctx.fillStyle=g;
  ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
}

function mvsLabel(ctx,s,x,y,color) {
  ctx.font='700 14px '+MONO;
  const w=Math.ceil(ctx.measureText(s).width)+19;
  box(ctx,x,y-11,w,22,'#140f21',5);
  strokeBox(ctx,x+.5,y-10.5,w-1,21,5,color,1);
  txt(ctx,s,x+w/2,y,14,color);
}

function mvsTower(ctx,x,y,w,h,tint,trim,tim) {
  const top=y-h,d=11;
  const wall=ctx.createLinearGradient(x,top,x+w,y);
  wall.addColorStop(0,'#1c203c');wall.addColorStop(1,tint);
  mvsPoly(ctx,[[x+w,top],[x+w+d,top-8],[x+w+d,y-11],[x+w,y]],'#17192e',trim,.85);
  box(ctx,x,top,w,h,wall,0);strokeBox(ctx,x,top,w,h,0,trim,1);
  mvsPoly(ctx,[[x,top],[x+d,top-8],[x+w+d,top-8],[x+w,top]],'#363553',trim,.9);
  for(let i=8;i<h-8;i+=9) {
    line(ctx,x+3,top+i,x+w-3,top+i,.55,'#625880');
    for(let j=6;j<w-3;j+=8) {
      const on=(i*17+j*31+Math.round(y))%63>22;const flash=1+(tim>9 && (i+j)%4===0 ? .8 : 0);
      if(on)box(ctx,x+j,top+i+2,2.4*flash,3.8,(i+j)%4 ? trim : '#cbb4ed',.5);
    }
    line(ctx,x+w+2,top+i,x+w+10,top+i-6,.5,'#615475');
  }
  for(const k of [.28,.71])line(ctx,x+w*k,top+2,x+w*k,y-2,.65,'#696288');
  for(const k of [1,3])line(ctx,x+k,top+2,x+k,y-2,k===1?.9:.5,trim);
  for(const k of [0,1]) {
    const xx=x+w*k;
    mvsGlow(ctx,xx,top,10,trim,.18);
    circle(ctx,xx,top,1.3,trim,true);
  }
}

function mvsFrame(ctx,x,y,w,h,trim) {
  const d=10;
  line(ctx,x,y,x,y-h,1.8,trim);line(ctx,x+w,y,x+w,y-h,1.8,trim);
  line(ctx,x+w+d,y-9,x+w+d,y-h-9,1,trim);
  for(let k=0;k<=h;k+=9) {
    line(ctx,x,y-k,x+w,y-k,1.5,trim);
    line(ctx,x+w,y-k,x+w+d,y-k-9,1.2,trim);
    if(k+9<=h)line(ctx,x,y-k,x+w,y-k-9,.55,'#554a68');
  }
}

function mvsCrane(ctx,{x,feet,top,l,r,hoistX,hoistY,color,cargo=0,glint=0,small=false}) {
  const w=small?8:11,M=small?3.5:5.5,dark='#382b3e';
  box(ctx,x-w-2,feet-4,w*2+4,7,'#36364b',2);
  for(const k of [-.5,.5])line(ctx,x+w*k,top+5,x+w*k,feet,2.3,color);
  for(let y=top+10;y<feet-9;y+=9) {
    line(ctx,x-w*.5,y,x+w*.5,y+8,.9,color);
    line(ctx,x+w*.5,y,x-w*.5,y+8,.8,dark);
  }
  line(ctx,l,top,r,top,2.5,color);line(ctx,l,top+M,r,top+M,1.7,color);
  for(let j=l;j<r-6;j+=8)line(ctx,j,top,j+7,top+M,.8,color);
  line(ctx,x,top,x,top-19,2,color);
  line(ctx,x,top-19,r-3,top,.9,'#b08677');line(ctx,x,top-19,l,top,.82,'#b08677');
  box(ctx,x-w*.5,top+M+1,w+7,7,'#855950',1);
  box(ctx,x+w*.5+3,top+M+2,4,4,'#a8e7df',.6);
  box(ctx,l+1,top+M,14,7,'#584449',1);
  box(ctx,hoistX-4,top+M-2,8,4,'#53374e',1);
  line(ctx,hoistX,top+M,hoistX,hoistY-9,.95,'#ead2b3');
  line(ctx,hoistX-3,hoistY-9,hoistX+3,hoistY-9,1.1,'#ffb683');
  if(cargo) {
    const w0=cargo===1?45:24,dy=hoistY;
    line(ctx,hoistX,dy-9,hoistX-w0/2+2,dy,1,'#ead1b1');
    line(ctx,hoistX,dy-9,hoistX+w0/2-2,dy,1,'#ead1b1');
    box(ctx,hoistX-w0/2,dy,w0,9,'#513755',1);
    strokeBox(ctx,hoistX-w0/2,dy,w0,9,1,color,1);
    for(let j=3;j<w0-3;j+=6)line(ctx,hoistX-w0/2+j,dy+2,hoistX-w0/2+j+3,dy+7,.78,color);
    if(glint) {
        mvsGlow(ctx,hoistX,dy+6,21,'#ffd18a',glint*.49);
      for(let i=0;i<5;i++){
          const a=i/4*Math.PI;
          circle(ctx,hoistX+Math.cos(a)*12*glint,dy+8-Math.sin(a)*9*glint,1,color,true);
      }
    }
  } else {
    ctx.beginPath();ctx.arc(hoistX,hoistY-8,3,0,Math.PI*1.6);ctx.strokeStyle=color;ctx.lineWidth=1.1;ctx.stroke();
  }
}

function mvsHouse(ctx,x,y,s,flip=0) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const a=flip?'#946c61':'#a98470';
  mvsPoly(ctx,[[0,0],[0,-30],[38,-30],[38,0]],a,'#523c46',1);
  mvsPoly(ctx,[[38,0],[38,-30],[50,-36],[50,-5]],'#6d4e50','#513545',1);
  mvsPoly(ctx,[[-4,-27],[19,-53],[43,-28]],flip?'#715270':'#7b565b','#ca987f',1.8);
  mvsPoly(ctx,[[19,-53],[36,-52],[54,-34],[43,-28]],'#523c58','#946b68',1);
  box(ctx,29,-52,5,12,'#76545c',.75);
  for(let i=0;i<4;i++)line(ctx,5+i*9,-28,5+i*9,0,1.55,'#4e303a');
  line(ctx,0,-13,38,-13,1.35,'#51343f');
  for(let i=0;i<2;i++){
    line(ctx,4+i*19,-28,15+i*19,-15,1.5,'#51343f');
    line(ctx,4+i*19,-15,15+i*19,-28,1.5,'#51343f');
    box(ctx,7+i*19,-23,6,6,'#ffd88e',1);
  }
  box(ctx,14,-12,9,13,'#553c43',1);circle(ctx,20,-6,1,'#cfa57e',true);
  mvsGlow(ctx,10,-20,11,'#ffbc78',.26);
  ctx.restore();
}

function mvsCastle(ctx,x,y) {
  const stone='#594e64',light='#9e8589';
  box(ctx,x,y-38,83,38,stone,1);
  for(let j=0;j<83;j+=12)box(ctx,x+j,y-48,6,11,stone,1);
  for(const [a,w,h] of [[-3,16,58],[67,17,68],[25,24,80]]) {
    box(ctx,x+a,y-h,w,h,'#6a576a',1);
    for(let j=0;j<w;j+=6)box(ctx,x+a+j,y-h-5,3.5,6,'#817084',.4);
    for(let j=9;j<h-9;j+=12)line(ctx,x+a,y-h+j,x+a+w,y-h+j,.55,light);
    box(ctx,x+a+w/2-1.6,y-h+10,3.2,8,'#fbd08f',.75);
    box(ctx,x+a+w/2-1.6,y-h+26,3.2,7,'#4a3e52',.7);
  }
  box(ctx,x+16,y-18,15,20,'#3b344a',4);
  line(ctx,x+36,y-84,x+36,y-109,1.1,'#d7a09c');
  mvsPoly(ctx,[[x+36,y-107],[x+56,y-105],[x+52,y-100],[x+36,y-99]],'#bf7890','#e6a49c',.7);
}

function mvsHorse(ctx,x,y,scale,phase,flip,fawn) {
  ctx.save();ctx.translate(x,y);ctx.scale(scale*flip,scale);
  const dark=fawn?'#603f46':'#4a3b4e';
  const skin=fawn?'#b47a5f':'#9e7a70';
  const shine=fawn?'#fec699':'#e5bcb1';
  const bob=Math.cos(phase*2)*.9;
  ctx.beginPath();ctx.ellipse(0,0,34,4,0,0,Math.PI*2);ctx.fillStyle='#252031';ctx.fill();
  const leg=(root,delta,behind) => {
    const wig=Math.sin(phase+delta), raise=Math.max(0,Math.cos(phase+delta))*8.6;
    const end=[root+wig*10+.4,-raise], knee=[root+wig*6.7-1,-12-raise*.34];
    const color=behind?dark:skin;
    line(ctx,root,-22+bob,...knee,4,color);line(ctx,...knee,...end,3.4,color);
    line(ctx,end[0]-1,end[1],end[0]+2,end[1],2,'#322b3c');
  };
  leg(-13,Math.PI*.75,true);leg(16,Math.PI*1.75,true);
  ctx.beginPath();ctx.moveTo(-22,-29+bob);ctx.quadraticCurveTo(-33,-25+bob,-34,-15+Math.sin(phase)*4);
  ctx.strokeStyle=dark;ctx.lineWidth=4;ctx.lineCap='round';ctx.stroke();
  mvsPoly(ctx,[[-24,-26+bob],[-18,-35+bob],[3,-35+bob],[16,-32+bob],[21,-25+bob],[15,-18+bob],[-12,-18+bob],[-23,-21+bob]],skin,shine,1);
  leg(-16,0,false);leg(13,Math.PI,false);
  const headY=-43+bob+Math.sin(phase*.5)*.8;
  mvsPoly(ctx,[[9,-29+bob],[12,headY+5],[20,headY-4],[25,headY+1],[24,-22+bob],[18,-17+bob]],skin,shine,1);
  mvsPoly(ctx,[[18,headY-3],[21,headY-10],[25,headY-3],[27,headY-8],[28,headY-1],[36,headY+5],[34,headY+11],[28,headY+11],[20,headY+6]],skin,shine,.95);
  line(ctx,20,headY-1,13,-32+bob,2.4,dark);
  circle(ctx,26,headY+.5,1.2,'#2c2837',true);
  circle(ctx,33,headY+7,.72,dark,true);
  ctx.restore();
}

const mrakodrapyavesnice={
  dur: 10.4,
  poster: 4.05,
  draw(ctx,t) {
    box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
    mvsGlow(ctx,522,90,137,'#b06783',.2);
    mvsGlow(ctx,151,108,145,'#395e9e',.09);
    for(let i=0;i<35;i++) {
      const x=(i*109+11)%632,y=(i*79+14)%125;
      circle(ctx,x,y,i%6===0?1:.6,i%5===0?'#d7c3e3':'#75678d',true);
    }
    circle(ctx,556,63,19,'#9b7897',true);circle(ctx,564,59,19,'#221d37',true);
    mvsPoly(ctx,[[0,168],[47,143],[85,157],[131,126],[176,154],[215,131],[277,158],[329,140],[364,148],[400,124],[438,144],[479,119],[529,159],[575,132],[640,147],[640,213],[0,213]],'#30273f');
    mvsPoly(ctx,[[0,213],[82,184],[164,179],[255,172],[331,176],[373,165],[439,174],[513,162],[591,172],[640,187],[640,260],[0,260]],'#373044');
    mvsPoly(ctx,[[0,223],[171,207],[265,207],[335,193],[419,202],[499,190],[640,207],[640,260],[0,260]],'#433748');
    mvsPoly(ctx,[[0,231],[73,216],[167,215],[238,218],[327,216],[392,221],[466,215],[548,220],[640,223],[640,247],[548,239],[460,235],[376,239],[321,235],[235,236],[147,233],[68,237],[0,248]],'#7a524c');
    line(ctx,4,230,108,215,.9,'#b18473');line(ctx,342,216,460,215,.85,'#ae826e');line(ctx,517,218,637,223,.85,'#b28372');
    const pac=ease(seg(t,.8,2.65)),swing=ease(seg(t,2.65,5.25)),drop=ease(seg(t,5.28,7.46));
    const j=ease(seg(t,1.15,3.8)),k=ease(seg(t,3.9,5.63)),land=ease(seg(t,7.2,8.8));
    mvsTower(ctx,21,200,40,113,'#373153','#73a3d8',t);
    mvsTower(ctx,54,208,45,139,'#443152','#b081cd',t);
    mvsTower(ctx,120,204,49,126,'#392b56','#9972dd',t);
    mvsFrame(ctx,120,79,49,29,'#896ec7');
    if(t>=7.46)mvsTower(ctx,122,78,45,10,'#69466c','#ed9ee5',t);
    mvsTower(ctx,203,205,45,153,'#233c57','#7ee5ea',t);
    mvsTower(ctx,253,208,57,128,'#2d345a','#8e97e8',t);
    mvsFrame(ctx,255,81,53,20,'#9283da');
    if(t>=8.8)mvsTower(ctx,271,82,24,10,'#40507a','#abdfee',t);
    const firstX=lerp(64,144,swing),firstY=lerp(lerp(137,65,pac),68,drop);
    const secondX=lerp(320,283,k),secondY=lerp(lerp(148,69,j),72,land);
    mvsCrane(ctx,{x:108,feet:214,top:51,l:47,r:188,hoistX:firstX,
      hoistY:t>=7.46 ? lerp(68,59,ease(seg(t,7.46,9.8))) : firstY,color:'#ffc58d',cargo:t<7.46?1:0,
      glint:Math.sin(seg(t,7.08,7.53)*Math.PI)});
    mvsCrane(ctx,{x:264,feet:213,top:56,l:226,r:329,hoistX:secondX,hoistY:secondY,color:'#f7a58d',cargo:t<8.8?2:0,small:true});
    mvsPoly(ctx,[[388,185],[428,160],[451,151],[466,142],[552,142],[574,151],[612,170],[638,193],[581,203],[447,192]],'#514053','#725463',1);
    mvsPoly(ctx,[[423,174],[462,155],[478,154],[522,155],[574,162],[611,179],[573,181],[506,168],[462,175]],'#60495a');
    ctx.beginPath();ctx.moveTo(491,144);ctx.quadraticCurveTo(481,154,490,161);
    ctx.quadraticCurveTo(507,169,501,191);ctx.strokeStyle='#967161';ctx.lineWidth=2.1;ctx.stroke();
    mvsCastle(ctx,467,143);
    for(const [x,y,s] of [[362,181,.83],[408,178,.79],[451,184,.62],[553,173,.76],[592,182,.77],[385,205,.90],[428,197,.82],[530,201,.88],[576,203,.95]])mvsHouse(ctx,x,y,s,x%2);
    for(const [x,y] of [[346,200],[360,198],[491,204],[511,201],[620,208]]) {
      line(ctx,x,y,x,y-13,1.4,'#a88a78');
      mvsGlow(ctx,x,y-14,11,'#ffd98c',.38);circle(ctx,x,y-13,1.6,'#ffdb98',true);
    }
    for(let i=0;i<12;i++){
      const x=339+i*24,y=239+(i%3)*1.8;
      line(ctx,x,y,x-2,y-7,1.05,'#ad7f73');
      line(ctx,x,y,x+2,y-5,.9,'#ad7f73');
    }
    mvsHorse(ctx,lerp(615,365,seg(t,0,10.4)),213,.72,t*7.0,-1,false);
    mvsHorse(ctx,lerp(362,599,seg(t,0,10.4)),236,.99,t*7.5,1,true);
    mvsLabel(ctx,'Stavba mrakodrapů',19,21,'#ffbc8f');
    mvsLabel(ctx,'Středověká vesnice',414,21,'#ffd6a2');
  }
};

const layastones = {
  dur: 10.1,
  draw(ctx,t) {
    box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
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
  chronicleHeel(ctx,439,202,1,87);
  line(ctx,414,177,433,180,10,figure);
  line(ctx,433,180,436,209,8,figure);
  chronicleHeel(ctx,436,210,1,87);
  chronicleUniform(ctx,[414,173],[415,141],87);
  blonde(ctx,416,123,12,1,1);
  circle(ctx,416,123,10,'#f5c69d',true);
  blondeFringe(ctx,416,123,12,1);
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

    box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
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

function miloDoomDesk(ctx, t, playing) {
  const x = 33, y = 93;
  box(ctx,x-8,168,113,6,'#323044',2);
  line(ctx,x,175,x-4,212,3,'#57475b');
  line(ctx,x+96,175,x+101,212,3,'#57475b');
  box(ctx,x,y,93,61,'#111116',5);
  strokeBox(ctx,x,y,93,61,5,playing?C.orange:'#635869',1.8);
  box(ctx,x+6,y+6,81,48,playing?'#180a0a':'#080808',3);
  line(ctx,x+46,155,x+46,162,4,'#625169');
  box(ctx,x+30,162,34,4,'#625169',2);
  box(ctx,x+53,166,35,3,playing?C.lime:'#6d6271',1);
  if (!playing) {txt(ctx,'PC',x+46,y+31,13,'#83798d');return;}
  const phase=t*11;
  line(ctx,x+7,y+50,x+39+Math.sin(phase)*4,y+29,1.5,'#803238');
  line(ctx,x+86,y+50,x+53+Math.sin(phase)*4,y+29,1.5,'#803238');
  box(ctx,x+7,y+40,79,13,'#311113',2);
  txt(ctx,'DOOM',x+46,y+25,15,C.orange);
  if(Math.sin(phase)>.12){circle(ctx,x+46,y+47,5,'#ffb35a',true);circle(ctx,x+46,y+47,2,'#fff2b0',true);}
}

function basketGrocery(ctx, i, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(scale,scale);
  if (i===0) {
    box(ctx,-4,-7,8,14,'#dcf7ff',1);
    line(ctx,-4,-1,4,-1,2,C.cyan);
    line(ctx,-3,-9,3,-9,2,'#dcf7ff');
  } else if (i===1) {
    circle(ctx,0,0,5,'#ff626e',true);
    line(ctx,1,-5,4,-7,1.5,C.lime);
  } else if (i===2) {
    box(ctx,-6,-3,12,7,'#e7a65a',3);
    line(ctx,-2,-2,-1,1,1,'#ffe1a0');
    line(ctx,2,-2,3,1,1,'#ffe1a0');
  } else {
    box(ctx,-3,-7,6,14,'#77c457',3);
    line(ctx,0,-4,0,4,1,'#c7ee9c');
  }
  ctx.restore();
}

const milokosik = {
  dur: 10.1,
  poster: 8.65,
  draw(ctx,t) {
    chronicleStage(ctx,C.lime);
    const handoff=ease(seg(t,1.1,2.25));
    const retreat=ease(seg(t,3.0,4.55));
    const m=259-retreat*90, g=425;
    const b=lerp(300,g-48,handoff);
    const atDesk=t>=4.5;
    const sliding=retreat>0&&retreat<1;
    const handY=GROUND-49;
    miloDoomDesk(ctx,t,atDesk);
    if(retreat){
      ctx.save();
      ctx.translate(m*2,0);
      ctx.scale(-1,1);
      const hand=[m+34+Math.sin(t*21)*3,atDesk?GROUND-45:GROUND-31];
      shoppingMilo(ctx,m,hand,t,sliding);
      ctx.restore();
    }else{
      shoppingMilo(ctx,m,[b,handY],t,false);
    }
    shoppingChat(ctx,g,[g-48,handY],t);
    txt(ctx,'MILO',m,232,13,C.lime);
    txt(ctx,'CHATGPT',g,232,13,C.pink);
    for(let i=0;i<5;i++){
      const alpha=ease(seg(t,2.15+i*.13,2.45+i*.13))*(1-.55*seg(t,5.8,8.7));
      if(alpha<=0)continue;
      ctx.save();ctx.globalAlpha*=alpha;
      txt(ctx,'?',g-52+i*26,47+(i%2)*18+Math.sin(t*6+i)*4,19+(i%3)*3,C.pink);
      ctx.restore();
    }
    const items=[['MLÉKO',0],['JABLKO',1],['PEČIVO',2],['OKURKA',3]];
    if(t>4.45){
      box(ctx,496,120,110,68,'#101010',6);
      strokeBox(ctx,496,120,110,68,6,'#514555',1);
      line(ctx,506,157,596,157,1.4,'#65596c');
      for(let i=0;i<4;i++){
        const start=4.75+i*.91, p=seg(t,start,start+.68), f=ease(p);
        if(p>=1)continue;
        const sx=514+i*23, sy=148;
        const x=lerp(sx,b-15+i*10,f),y=lerp(sy,GROUND-34,f)-38*Math.sin(Math.PI*p);
        basketGrocery(ctx,i,x,y,1);
        if(p>0) robotArm(ctx,[g+17,GROUND-79],[g+28,GROUND-66],[x,y],C.pink,1);
      }
    }
    box(ctx,b-25,GROUND-44,50,24,'#17100b',3);
    strokeBox(ctx,b-25,GROUND-44,50,24,3,C.orange,2.5);
    line(ctx,b-13,GROUND-49,b+11,GROUND-49,3,C.orange);
    line(ctx,b-13,GROUND-49,b-20,GROUND-44,2,C.orange);
    line(ctx,b+11,GROUND-49,b+19,GROUND-44,2,C.orange);
    for(let i=0;i<4;i++)if(t>=5.43+i*.91)basketGrocery(ctx,i,b-15+i*10,GROUND-34,.85);
    for(const j of [-19,-8,3,14])line(ctx,b+j,GROUND-28,b+j,GROUND-23,1.35,C.orange);
    if(t>.38 && t<2.88)speech(ctx,'NA TADY, JEN NA CHVILKU TO PODRŽ.',295,34,340,C.lime);
    if(t>=3 && t<4.6)txt(ctx,'DOOM ČEKÁ!',146,66,14,C.lime);
    if(t>8.6)speech(ctx,'POČKAT… JÁ UŽ NAKUPUJU?',405,21,266,C.pink);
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

    const human = person(ctx, { author: true, x: 139, y: GROUND, h: 94, color: C.lime, facing: 1,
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

// Chronicle: a finished project lasts exactly until the next good idea.
const ZATIM_LIST = [
  '01  Zpřesnit automatický rig',
  '02  Sladit mimiku s kamerou',
  '03  Zapojit druhý počítač',
  '04  Vyladit export scén',
  '05  Přidat další ukázky',
  '06  Sepsat další seznam',
  '07  A ještě jedna drobnost…'
];

const projektyzatim = {
  dur: 8.6,
  draw(ctx, t) {
    chronicleStage(ctx, C.violet);
    const idea = ease(seg(t, 1.28, 1.85));
    const crossed = ease(seg(t, 2.45, 3.17));
    const write = seg(t, 3.2, 7.8);
    const roll = easeOut(seg(t, 3.05, 8.02));
    const keys = t > 3.1 && t < 7.9 ? Math.sin(t * 37) * 4 : 0;
    const track = Math.max(0, write * 15 - 8);
    const paperBottom = 107 + 111 * roll;
    const eye = 145 + idea * 5;

    // The author goes from leaning back to hovering over the keyboard.
    box(ctx, 142, 185, 110, 8, '#5b5677', 3);
    box(ctx, 155, 192, 5, 23, '#45536b', 1);
    box(ctx, 229, 192, 5, 23, '#45536b', 1);
    box(ctx, 175, 177, 42, 7, '#c2b9e8', 3);
    strokeBox(ctx, 218, 132, 38, 40, 4, '#a3a9d2', 2);
    box(ctx, 222, 136, 30, 31, '#192946', 2);
    for (let i = 0; i < 3; i++) line(ctx, 227, 143 + 8 * i, 244 - i * 4, 143 + 8 * i, 2, C.cyan);
    line(ctx, 237, 171, 235, 184, 3, '#a3a9d2');
    person(ctx, { author: true, x: 118, y: GROUND, h: 96, color: C.lime,
      lean: -.05 + idea * .17,
      armF: idea > 0 && crossed === 0 ? [171, eye - 21 * idea] : [190, 177 + keys],
      armB: [idea > 0 ? 168 : 130, 179 - keys] });
    txt(ctx, 'AUTORKA', 117, 230, 14, C.lime);

    // Glassy paper roll; new lines keep pushing older entries through the window.
    box(ctx, 283, 32, 326, paperBottom - 32, '#191c36', 13);
    strokeBox(ctx, 283, 32, 326, paperBottom - 32, 13, '#8574cf', 2);
    txt(ctx, 'STAV PROJEKTŮ', 445, 53, 14, C.cyan);
    txt(ctx, 'DOKONČENO', 445, 81, 33, C.lime);
    if (crossed) line(ctx, 337, 75, lerp(337, 552, crossed), lerp(75, 88, crossed), 5, C.pink);

    if (roll > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(298, 104, 294, paperBottom - 104);
      ctx.clip();
      const last = Math.min(ZATIM_LIST.length, Math.ceil(write * ZATIM_LIST.length));
      for (let i = 0; i < last; i++) {
        const label = ZATIM_LIST[i];
        const shown = clamp(Math.ceil((write * ZATIM_LIST.length - i) * (label.length + 4)), 0, label.length);
        const row = 120 + 15.1 * i - track;
        txt(ctx, label.slice(0, shown), 309, row, 17, i === 6 ? C.pink : C.white, 'left');
      }
      ctx.restore();
      box(ctx, 288, paperBottom - 4, 316, 12, '#2e2c52', 6);
      strokeBox(ctx, 288, paperBottom - 4, 316, 12, 6, '#8574cf', 1.5);
      if (write > .68) txt(ctx, 'A TO JE PRVNÍ STRANA.', 445, 243, 17, C.cyan);
    }

    if (t < 1.3) speech(ctx, 'Hotovo!', 132, 63, 117, C.lime);
    else if (t < 3.37) {
      speech(ctx, 'Počkat. Já mám nápad!', 135, 63, 235, C.lime);
      bulb(ctx, 183, 110, 11, C.orange, idea);
    } else {
      speech(ctx, 'Jen jedna drobnost…', 134, 63, 235, C.lime);
    }
  }
};

/* ---------- scene: toast after the last chapter ---------- */
const TOAST_CONTACT = 3.25;
const TOAST_SKY = [
  [104, 68, 3.43, 68, C.pink, 0],
  [528, 72, 3.73, 71, C.cyan, 1],
  [327, 47, 4.12, 72, '#ffd381', 2],
  [518, 63, 5.57, 78, C.violet, 3],
  [148, 51, 5.91, 61, C.cyan, 4],
  [337, 58, 6.18, 83, C.pink, 5],
  [64, 101, 6.72, 43, '#ffd381', 6],
  [596, 105, 6.88, 42, '#ffd381', 7]
];

function toastBurst(ctx, t, [x, y, start, radius, color, index]) {
  const age = t - start;
  if (age < 0 || age > 2.45) return;
  const u = seg(age, 0, 1.48);
  const reach = 1 - Math.pow(1 - u, 2.2);
  const fade = ease(seg(age, 0, .13)) * (1 - ease(seg(age, 1.08, 2.45)));
  glow(ctx, x, y, radius * (0.35 + reach), color, fade * .17);
  for (let i = 0; i < 36; i++) {
    const theta = i * Math.PI / 18 + index * .37;
    const ring = i % 3 === 0;
    const k = .74 + .26 * (Math.sin(i * 84.9 + index * 6.7) * .5 + .5);
    const dist = reach * radius * (ring ? .58 : 1) * k;
    const sink = 13 * age * age;
    const endX = x + Math.cos(theta) * dist;
    const endY = y + Math.sin(theta) * dist + sink;
    const trail = Math.min(dist * .75, 4 + dist * .26);
    const fromX = x + Math.cos(theta) * (dist - trail);
    const fromY = y + Math.sin(theta) * (dist - trail) + sink - Math.min(7, 7 * age);
    ctx.globalAlpha = fade * (ring ? .57 : .88);
    line(ctx, fromX, fromY, endX, endY, ring ? 1.1 : 1.7, color);
    ctx.globalAlpha = fade * (.7 + .3 * Math.cos(i * 6.13 + age * 5));
    circle(ctx, endX, endY, ring ? 1.05 : 1.55, i % 4 === 0 ? C.white : color, true);
  }
  ctx.globalAlpha = fade;
  circle(ctx, x, y + 3 * age, 2.4 * (1 - .67 * reach), C.white, true);
  ctx.globalAlpha = 1;
}

// A transparent stemmed glass anchored at the gripping hand.
function toastGlass(ctx, x, y, tilt, color, lift) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  const rimY = -25;
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#effcff';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-11.6, rimY);
  ctx.lineTo(-8.6, -13);
  ctx.quadraticCurveTo(-7, -8, 0, -8);
  ctx.quadraticCurveTo(7, -8, 8.6, -13);
  ctx.lineTo(11.6, rimY);
  ctx.closePath();
  ctx.fillStyle = '#161a32';
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-8.9, -18.4 + lift);
  ctx.quadraticCurveTo(-1, -19 - lift * .45, 8.7, -18.4 - lift);
  ctx.quadraticCurveTo(8, -9, 0, -9);
  ctx.quadraticCurveTo(-7, -9, -8.9, -18.4 + lift);
  ctx.fillStyle = color;
  ctx.fill();
  line(ctx, 0, -8, 0, 4, 2, '#effcff');
  line(ctx, -5, 5, 5, 5, 2, '#effcff');
  line(ctx, -7, -22, -6.1, -19.3, 1.1, '#fff');
  ctx.restore();
}

function toastAndroid(ctx, x, y, hand, side, color, celebrate, t) {
  const shoulder = [x + side * 13, y - 67];
  const hip = [x, y - 33];
  const h = Math.sin(t * 3 + x) * celebrate * 1.8;
  const spare = [x - side * (26 + celebrate * 13), y - 42 - celebrate * 45];
  const elbow = ik(...shoulder, ...hand, 44, 44, side);
  const rear = ik(x - side * 11, y - 65, ...spare, 26, 26, -side);
  line(ctx, x - side * 11, y - 65, ...rear, 8, '#273149');
  line(ctx, ...rear, ...spare, 7, '#273149');
  circle(ctx, ...rear, 3.5, color, true);
  circle(ctx, ...spare, 4, color, true);
  for (const sh of [-8, 8]) {
    const foot = x + sh * 1.35;
    line(ctx, hip[0] + sh, hip[1], foot, y - 4, 8, '#26304a');
    line(ctx, foot - 6, y - 3, foot + 6, y - 3, 5, color);
  }
  box(ctx, x - 16, y - 72, 32, 41, '#101629', 8);
  strokeBox(ctx, x - 16, y - 72, 32, 41, 8, color, 2.6);
  box(ctx, x - 8, y - 60, 16, 11, '#202d47', 3);
  line(ctx, x - 5, y - 54, x - 1, y - 54, 2, color);
  circle(ctx, x + 5, y - 54, 1.7, color, true);
  line(ctx, x - 6, y - 34, x + 6, y - 34, 1.4, color);
  line(ctx, ...shoulder, ...elbow, 8, '#263149');
  line(ctx, ...elbow, ...hand, 7, '#394767');
  line(ctx, ...elbow, ...hand, 1.7, color);
  circle(ctx, ...elbow, 3.4, color, true);
  circle(ctx, ...shoulder, 3.5, color, true);
  box(ctx, x - 17, y - 111 + h, 34, 32, '#101629', 9);
  strokeBox(ctx, x - 17, y - 111 + h, 34, 32, 9, color, 2.6);
  box(ctx, x - 12, y - 104 + h, 24, 15, '#20273f', 6);
  line(ctx, x, y - 111 + h, x + side * 4, y - 121 + h, 1.8, color);
  circle(ctx, x + side * 4, y - 122 + h, 2.7, color, true);
  for (const d of [-5, 5]) {
    if (celebrate > .3) {
      line(ctx, x + d - 2, y - 96 + h, x + d, y - 99 + h, 1.6, color);
      line(ctx, x + d, y - 99 + h, x + d + 2, y - 96 + h, 1.6, color);
    } else circle(ctx, x + d + side * 1.3, y - 97 + h, 2, color, true);
  }
  line(ctx, x - 3, y - 85 + h, x + 3, y - 85 + h, 1.6, color);
}

const pripitek = {
  dur: 9.1,
  poster: 7.24,
  draw(ctx, t) {
    box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
    for (let i = 0; i < 39; i++) {
      const px = 20 + (i * 193) % 600, py = 13 + (i * 53) % 168;
      ctx.globalAlpha = .18 + .18 * ((i * 7) % 5) / 5;
      circle(ctx, px, py, i % 7 === 0 ? 1.5 : .65, i % 2 ? C.cyan : C.white, true);
    }
    ctx.globalAlpha = 1;
    for (const burst of TOAST_SKY) toastBurst(ctx, t, burst);
    skyline(ctx);
    ground(ctx);
    const join = ease(seg(t, 1.70, TOAST_CONTACT));
    const part = ease(seg(t, TOAST_CONTACT + .13, 4.62));
    const cheers = ease(seg(t, TOAST_CONTACT + .23, 4.72));
    const raise = ease(seg(t, .5, 1.70));
    const lean = join * (1 - part);
    const bob = Math.sin(t * 4.1) * cheers * 2;
    // Move the raised glasses below the figures' faces first, then pitch
    // both outlying rims into the center glass at exactly the contact height.
    const tip = ease(seg(join, .72, 1));
    const gripY = lerp(174, 145, raise) - 21 * (part + (1 - part) * tip);
    const left = [lerp(258, 318.5, lean), gripY - lean * 2.45 - part * 7 + bob];
    const mid = [lerp(328, 346, lean), gripY - part * 9 - bob];
    const right = [lerp(389, 373.5, lean), gripY - lean * 2.45 - part * 7 + bob];
    const hx = 290 + 11 * lean;
    const leftC = C.cyan, rightC = C.pink, humanC = C.lime;
    glow(ctx, 320, 204, 160, '#91236e', .19 + cheers * .12);
    toastAndroid(ctx, 228 + 10 * lean, GROUND, left, 1, leftC, cheers, t);
    toastAndroid(ctx, 421 - 7 * lean, GROUND, right, -1, rightC, cheers, t);
    const hero = person(ctx, { x: hx, y: GROUND, h: 116, author:true, color: humanC, lean: .065 + .08 * lean, facing: 1,
      armF: mid, armB: [hx - 16 - cheers * 16, GROUND - 42 - cheers * 57] });
    if (cheers > .03) {
      ctx.globalAlpha = cheers;
      ctx.strokeStyle = '#10152a';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.arc(hero.head[0] + 4.9, hero.head[1] + 1.3, 4.3, .15, Math.PI - .12);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    const clinkAge = t - TOAST_CONTACT;
    const wobble = clinkAge >= 0 && clinkAge < .75 ? Math.sin(clinkAge * 30) * (.75 - clinkAge) * .08 : 0;
    toastGlass(ctx, ...left, .18 * lean + wobble, '#9df8ff', wobble * 15);
    toastGlass(ctx, ...mid, -wobble, '#ffe397', -wobble * 12);
    toastGlass(ctx, ...right, -.18 * lean + wobble, '#ffb8ee', wobble * 10);
    for (const [hand, c] of [[left, leftC], [mid, humanC], [right, rightC]]) circle(ctx, hand[0], hand[1], 3.5, c, true);
    if (clinkAge >= 0 && clinkAge <= .62) {
      const alpha = 1 - ease(seg(clinkAge, .12, .62));
      const radius = 4 + easeOut(seg(clinkAge, 0, .62)) * 29;
      glow(ctx, 346, 100, radius * 2, '#fff4bd', alpha * .5);
      ctx.globalAlpha = alpha;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        line(ctx, 346 + Math.cos(a) * radius * .59, 100 + Math.sin(a) * radius * .59,
          346 + Math.cos(a) * radius, 100 + Math.sin(a) * radius, 2, '#fff4bd');
      }
      ctx.globalAlpha = 1;
    }
    if (cheers > 0) {
      ctx.globalAlpha = cheers;
      box(ctx, 153, 222, 334, 26, '#101425', 13);
      strokeBox(ctx, 153, 222, 334, 26, 13, '#66438e', 1);
      txt(ctx, 'Na to, co teprve vznikne!', 320, 235, 16, '#ffe6ad');
      ctx.globalAlpha = 1;
    }
  }
};

function crowdAndroid(ctx, x, y, s, color, variant, look) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const round = variant % 3 === 1;
  box(ctx, -13, -1, 26, 19, '#1b2540', 5);
  strokeBox(ctx, -13, -1, 26, 19, 5, color, 1.5);
  line(ctx, -17, 4, -19, 11, 3, color);
  line(ctx, 17, 4, 19, 11, 3, color);
  box(ctx, -19, -31, 38, 29, '#272854', round ? 13 : 6);
  strokeBox(ctx, -19, -31, 38, 29, round ? 13 : 6, color, 2);
  box(ctx, -14, -25, 28, 16, '#0f142d', 5);
  for (const dx of [-5, 5]) circle(ctx, dx + look, -17, 2.8, color, true);
  line(ctx, variant % 2 ? 8 : -8, -31, variant % 2 ? 12 : -12, -38, 1.7, color);
  circle(ctx, variant % 2 ? 12 : -12, -39, 2.7, color, true);
  ctx.restore();
}

function babyAndroid(ctx, x, y, hop) {
  ctx.save();
  ctx.translate(x, y - hop);
  const trim = '#7ce9ff', peach = '#ffae7a';
  // Small chassis and mittens; the helmet is intentionally oversized.
  box(ctx, -15, -13, 30, 21, '#282849', 8);
  strokeBox(ctx, -15, -13, 30, 21, 8, trim, 2);
  for (const d of [-1, 1]) {
    line(ctx, d * 14, -7, d * 20, -1, 3, trim);
    circle(ctx, d * 21, 0, 3, trim, true);
    box(ctx, d * 9 - 5, 6, 10, 5, trim, 2);
  }
  circle(ctx, 0, -31, 24, '#283052', true);
  circle(ctx, 0, -31, 24, trim, false);
  line(ctx, 1, -56, 1, -61, 2, trim);
  circle(ctx, 1, -63, 3.6, '#dfc1ff', true);
  box(ctx, -18, -43, 36, 25, '#121831', 10);
  for (const d of [-1, 1]) {
    circle(ctx, d * 8, -35, 3, trim, true);
    box(ctx, d * 12 - 2, -28, 4, 2, '#c682ff', 1);
  }
  // Familiar shield + round handle read as a pacifier even in the mobile-sized poster.
  box(ctx, -9, -27, 18, 8, peach, 4);
  circle(ctx, 0, -22, 5, '#a14882', true);
  circle(ctx, 0, -21, 6.5, '#ffd3ad', false);
  ctx.restore();
}

const androidimiminko = {
  dur: 7.6,
  draw(ctx, t) {
    chronicleStage(ctx, C.violet);
    const look = Math.sin(t * 3);
    const seek = ease(seg(t, .7, 3.45));
    const reveal = ease(seg(t, 3.56, 4.65));
    const robotColors = ['#7df1dc', '#e697ff', '#7eaaff', '#f4be8e'];
    const crowd = [
      {x: 46, y: 120, n: 9, step: 68, s: .88, a: .58},
      {x: 72, y: 155, n: 8, step: 70, s: .93, a: .68},
      {x: 39, y: 191, n: 9, step: 70, s: .98, a: .78},
    ];
    crowd.forEach((row, r) => {
      ctx.save();
      ctx.globalAlpha = row.a * (1 - .30 * reveal);
      for (let i = 0; i < row.n; i++) {
        const d = i + r * 2;
        crowdAndroid(ctx, row.x + i * row.step, row.y + Math.sin(t * 2 + d) * 2, row.s,
          robotColors[d % robotColors.length], d, look * 2);
      }
      ctx.restore();
    });
    box(ctx, 152, 15, 336, 50, '#15192f', 9);
    strokeBox(ctx, 152, 15, 336, 50, 9, C.violet, 1.6);
    txt(ctx, reveal > .76 ? 'NAŠLA JSEM JEŠTĚ JEDNOHO!' : t > .8 ? 'JE TU JEŠTĚ NĚKDO?' : 'VŠECHNY AI. SKORO.',
      320, 40, 20, reveal > .76 ? C.lime : C.white);

    const x = lerp(175, 340, seek);
    const lean = reveal * .27;
    person(ctx, { author: true, x, y: GROUND, h: 99, facing: 1, lean,
      legPhase: seek > 0 && seek < 1 ? t * 20 : null,
      armF: [x + lerp(21, 39, reveal), lerp(119 + 4 * look, 170, reveal)], armB: [x - 11, 177] });
    txt(ctx, 'AUTORKA', x, 232, 13, C.lime);

    if (reveal > 0) {
      const babyX = lerp(483, 428, reveal);
      const hop = Math.abs(Math.sin(reveal * Math.PI * 3)) * 11 * (1 - reveal);
      glow(ctx, babyX, 173, 47, '#90a9ff', .27 * reveal);
      ctx.save();
      ctx.globalAlpha = reveal;
      babyAndroid(ctx, babyX, 202, hop);
      if (reveal > .76) speech(ctx, 'BÍP.', 481, 119, 86, C.cyan);
      ctx.restore();
    }
  }
};

const SCENES = { firma, doom, napad, dcera, armada, slozite, layastones, layakolo, sonnet, milokosik, rozlouceni, projektyzatim, hobitin, pripitek, nexverserig, androidimiminko, mrakodrapyavesnice };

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
    box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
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
    box(ctx, 0, 0, STAGE_W, STAGE_H, SCENE_BLACK);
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
