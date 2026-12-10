// Efekty pro náhled Crimson Valkýry.
// Výchozí efekty a výstřely odpovídají mapě z NexVerse Asset Enginu (clipVfxStyle / clipShotStyle),
// takže klipy, které efekty mají, je mají i tady. Uživatel je může přidat, odebrat i vrátit.
const MODEL_KEY = "Crimson_Valkyrie_Straight_Blonde";
const STORAGE_KEY = "morfiai-valkyra-fx-v1";
export const FX_EFFECTS = [
  ["", "Bez efektu"],
  ["magic", "Kouzlo · runy a energie"],
  ["aura", "Záře · rudá aura"],
  ["impact", "Dopad · prach a rázová vlna"],
  ["epic", "Epické kombo · vše najednou"],
  ["death", "Rozpad · temná energie"],
];
export const FX_SHOTS = [
  ["", "Bez výstřelu"],
  ["fireball", "Ohnivá koule z rukou"],
  ["rune", "Runa z rukou"],
];
// stejné výchozí hodnoty, jaké má model v asset enginu
const DEFAULT_EFFECTS = {
  Mon_BlackDragon31_Btl_Atk01_2: "impact",
  Mon_BlackDragon31_Btl_Int01_2: "aura",
  Mon_BlackDragon31_Btl_Skl04_2: "epic",
  Mon_BlackDragon31_Btl_Skl05_2: "epic",
  Mon_BlackDragon31_Btl_Skl06_2: "impact",
  Mon_BlackDragon31_Btl_Skl07_2: "impact",
  Mon_BlackDragon31_Btl_Skl08_2: "epic",
  Mon_BlackDragon31_Dmg_Die01_2: "death",
  T10_07_11_BD_2: "magic",
  T10_07_SKL_BD_2: "epic",
  t10_09_bd_cine02_2: "aura",
  t10_09_bd_cine03_2: "magic",
};
const DEFAULT_SHOTS = {
  Mon_BlackDragon31_Btl_Skl01_2: "rune",
  Mon_BlackDragon31_Btl_Skl02_2: "fireball",
  Mon_BlackDragon31_Btl_Skl03_2: "rune",
  Mon_BlackDragon31_Btl_Skl06_2: "fireball",
  Mon_BlackDragon31_Btl_Skl07_2: "fireball",
  T10_07_11_BD_2: "rune",
  T10_07_12_2_BD_2: "fireball",
  t10_09_bd_cine03_2: "rune",
};
const COLORS = {
  crimson: [255, 30, 60],
  ember: [255, 90, 31],
  gold: [255, 178, 74],
  hot: [255, 240, 216],
  rose: [255, 61, 138],
  dust: [163, 148, 130],
  dark: [120, 20, 40],
};
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function store() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}
function saveStore(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {}
}
function effectFor(name, overrides) {
  if (overrides[`${name}|effect`] !== undefined) return overrides[`${name}|effect`];
  return DEFAULT_EFFECTS[name] || "";
}
function shotFor(name, overrides) {
  if (overrides[`${name}|shot`] !== undefined) return overrides[`${name}|shot`];
  return DEFAULT_SHOTS[name] || "";
}

/** Částicová vrstva nad model-viewerem. Kreslí na 2D canvas, takže nezávisí na interní scéně prohlížeče. */
class FxLayer {
  constructor(slot) {
    this.canvas = document.createElement("canvas");
    this.canvas.className = "nex-fx-layer";
    this.canvas.setAttribute("aria-hidden", "true");
    slot.appendChild(this.canvas);
    this.ctx = this.canvas.getContext("2d");
    this.parts = [];
    this.rings = [];
    this.beams = [];
    this.glows = [];
    this.scale = 1;
    this.width = 1;
    this.height = 1;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.resize();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(slot);
  }
  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.width = Math.max(1, Math.round(rect.width));
    this.height = Math.max(1, Math.round(rect.height));
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }
  rgb(color, alpha) {
    return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
  }
  spark(x, y, options = {}) {
    const color = options.color || COLORS.ember;
    this.parts.push({
      x, y,
      vx: options.vx ?? rand(-40, 40),
      vy: options.vy ?? rand(-90, -30),
      gravity: options.gravity ?? 60,
      drag: options.drag ?? 1.6,
      age: 0,
      life: options.life ?? rand(0.4, 0.9),
      size: options.size ?? rand(1.5, 3.4),
      color,
      hot: options.hot || color,
      kind: options.kind || "spark",
    });
  }
  ring(x, y, options = {}) {
    this.rings.push({
      x, y,
      age: 0,
      life: options.life ?? 0.55,
      radius: options.radius ?? 6,
      grow: options.grow ?? 190,
      width: options.width ?? 3,
      color: options.color || COLORS.crimson,
      flat: options.flat ?? 0.34,
    });
  }
  rise(x, y, count, options = {}) {
    for (let i = 0; i < count; i += 1) {
      this.spark(x + rand(-18, 18), y + rand(-6, 6), {
        vx: rand(-14, 14),
        vy: rand(-46, -16),
        gravity: -10,
        life: rand(0.8, 1.6),
        size: rand(1.2, 2.6),
        color: options.color || COLORS.ember,
        hot: COLORS.hot,
      });
    }
  }
  dust(x, y, count, power = 1) {
    for (let i = 0; i < count; i += 1) {
      const angle = rand(-Math.PI, 0);
      const speed = rand(40, 150) * power;
      this.spark(x, y, {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.6,
        gravity: 140,
        drag: 2.2,
        life: rand(0.5, 1.2),
        size: rand(2, 5),
        color: pick([COLORS.dust, COLORS.ember]),
      });
    }
  }
  glow(x, y, rx, ry, color, alpha, width = 2) {
    this.glows.push({ x, y, rx, ry, color, alpha, width });
  }
  beam(from, to, options = {}) {
    this.beams.push({ from, to, age: 0, life: options.life ?? 0.5, color: options.color || COLORS.crimson, width: options.width ?? 4 });
  }
  clear() {
    this.parts.length = 0;
    this.rings.length = 0;
    this.beams.length = 0;
    this.ctx.clearRect(0, 0, this.width, this.height);
  }
  update(dt) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = "lighter";
    for (const glow of this.glows) {
      ctx.strokeStyle = this.rgb(glow.color, glow.alpha);
      ctx.lineWidth = glow.width;
      ctx.beginPath();
      ctx.ellipse(glow.x, glow.y, glow.rx, glow.ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = this.rgb(COLORS.hot, glow.alpha * 0.35);
      ctx.lineWidth = Math.max(1, glow.width * 0.5);
      ctx.beginPath();
      ctx.ellipse(glow.x, glow.y, glow.rx * 0.7, glow.ry * 0.7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    this.glows.length = 0;
    for (let i = this.parts.length - 1; i >= 0; i -= 1) {
      const p = this.parts[i];
      p.age += dt;
      if (p.age >= p.life) { this.parts.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.vx -= p.vx * p.drag * dt;
      p.vy -= p.vy * p.drag * dt * 0.35;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const k = 1 - p.age / p.life;
      const r = p.size * (0.5 + k * 0.9);
      const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3);
      gradient.addColorStop(0, this.rgb(p.hot, 0.95 * k));
      gradient.addColorStop(0.45, this.rgb(p.color, 0.55 * k));
      gradient.addColorStop(1, this.rgb(p.color, 0));
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const ring = this.rings[i];
      ring.age += dt;
      if (ring.age >= ring.life) { this.rings.splice(i, 1); continue; }
      const k = ring.age / ring.life;
      const radius = ring.radius + ring.grow * k;
      const alpha = (1 - k) * 0.9;
      ctx.strokeStyle = this.rgb(ring.color, alpha);
      ctx.lineWidth = ring.width * (1 - k * 0.6);
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, radius, radius * ring.flat, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (k < 0.5) {
        ctx.strokeStyle = this.rgb(COLORS.hot, alpha * 0.5);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(ring.x, ring.y, radius * 0.62, radius * ring.flat * 0.62, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    for (let i = this.beams.length - 1; i >= 0; i -= 1) {
      const beam = this.beams[i];
      beam.age += dt;
      if (beam.age >= beam.life) { this.beams.splice(i, 1); continue; }
      const k = beam.age / beam.life;
      const gradient = ctx.createLinearGradient(beam.from.x, beam.from.y, beam.to.x, beam.to.y);
      gradient.addColorStop(0, this.rgb(beam.color, 0.85 * (1 - k)));
      gradient.addColorStop(1, this.rgb(COLORS.hot, 0.15 * (1 - k)));
      ctx.strokeStyle = gradient;
      ctx.lineWidth = beam.width * (1 - k * 0.5);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(beam.from.x, beam.from.y);
      ctx.lineTo(beam.to.x, beam.to.y);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  dispose() {
    this.observer.disconnect();
    this.canvas.remove();
  }
}

export function attachValkyraFx({ wrap, api, model }) {
  const slot = wrap.querySelector(".nex-model-slot") || wrap;
  const controls = document.createElement("div");
  controls.className = "nex-fx-controls";
  controls.innerHTML =
    '<label>Efekt animace <select aria-label="Efekt animace"></select></label>' +
    '<label>Výstřel z rukou <select aria-label="Výstřel z rukou"></select></label>' +
    '<button type="button" class="nex-fx-reset" aria-label="Vrátit výchozí efekty">Výchozí</button>';
  const animationControls = wrap.querySelector(".nex-animation-controls");
  if (animationControls) wrap.insertBefore(controls, animationControls);
  else wrap.appendChild(controls);

  const effectSelect = controls.querySelector('[aria-label="Efekt animace"]');
  const shotSelect = controls.querySelector('[aria-label="Výstřel z rukou"]');
  const resetButton = controls.querySelector(".nex-fx-reset");
  const fill = (select, options) => select.replaceChildren(...options.map(([value, text]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    return option;
  }));
  fill(effectSelect, FX_EFFECTS);
  fill(shotSelect, FX_SHOTS);

  const layer = new FxLayer(slot);
  let scene = null;
  let raf = 0;
  let disposed = false;
  let lastFrame = 0;
  let overrides = store();
  let state = { name: "", effect: "", shot: "" };
  let fired = new Set();
  let clipTime = -1;
  let clock = 0;
  const anchors = { pelvis: null, ground: null, handR: null, handL: null, head: null };
  const tmp = {};

  function publish() {
    effectSelect.value = state.effect;
    shotSelect.value = state.shot;
    wrap.dataset.fxEffect = state.effect;
    wrap.dataset.fxShot = state.shot;
    wrap.dataset.fxClip = state.name;
    controls.dataset.fxActive = state.effect || state.shot ? "on" : "off";
  }
  function sync(name) {
    state = { name, effect: effectFor(name, overrides), shot: shotFor(name, overrides) };
    fired = new Set();
    publish();
  }

  function bone(name) {
    if (!scene?.model) return null;
    if (!scene.__bones) scene.__bones = new Map();
    if (!scene.__bones.has(name)) {
      let found = null;
      scene.model.traverse((object) => {
        if (!found && object.name && object.name.toLowerCase() === name.toLowerCase()) found = object;
      });
      scene.__bones.set(name, found);
    }
    return scene.__bones.get(name);
  }
  function project(object, yOffset = 0) {
    const camera = scene?.camera;
    if (!object || !camera || !object.getWorldPosition) return null;
    const vector = object.position.clone();
    object.getWorldPosition(vector);
    vector.y += yOffset;
    vector.project(camera);
    if (vector.z < -1 || vector.z > 1) return null;
    return {
      x: (vector.x * 0.5 + 0.5) * layer.width,
      y: (-vector.y * 0.5 + 0.5) * layer.height,
    };
  }
  function updateAnchors() {
    const pelvis = bone("Pelvis") || bone("Hips") || bone("root");
    anchors.pelvis = project(pelvis);
    anchors.handR = project(bone("Hand_R")) || anchors.pelvis;
    anchors.handL = project(bone("Hand_L")) || anchors.pelvis;
    anchors.head = project(bone("Head")) || anchors.pelvis;
    const footL = project(bone("ball_l") || bone("Foot_L"));
    const footR = project(bone("ball_r") || bone("Foot_R"));
    anchors.ground = footL && footR
      ? { x: (footL.x + footR.x) / 2, y: (footL.y + footR.y) / 2 }
      : footL || footR || anchors.pelvis;
  }

  function fireEffect(effect, action, duration) {
    const t = action.time / Math.max(0.1, duration);
    const ground = anchors.ground;
    const pelvis = anchors.pelvis;
    const s = layer.scale;
    if (!ground || !pelvis) return;
    if (effect === "impact") {
      if (t < 0.42 || fired.has("impact")) return;
      fired.add("impact");
      layer.ring(ground.x, ground.y, { radius: 6 * s, grow: 120 * s, width: 3.2 * s, color: COLORS.crimson, life: 0.7 });
      layer.ring(ground.x, ground.y, { radius: 3 * s, grow: 70 * s, width: 1.6 * s, color: COLORS.gold, life: 0.5 });
      layer.dust(ground.x, ground.y, 30, 1.05 * s);
      layer.rise(ground.x, ground.y - 6 * s, 16, { color: COLORS.ember });
    } else if (effect === "epic") {
      if (t > 0.28 && !fired.has("epic1")) {
        fired.add("epic1");
        layer.ring(ground.x, ground.y, { radius: 5 * s, grow: 135 * s, width: 4 * s, color: COLORS.rose, life: 0.75 });
        layer.rise(pelvis.x, pelvis.y, 26, { color: COLORS.gold });
      }
      if (t > 0.62 && !fired.has("epic2")) {
        fired.add("epic2");
        layer.ring(ground.x, ground.y, { radius: 4 * s, grow: 160 * s, width: 2.4 * s, color: COLORS.gold, life: 0.8 });
        layer.dust(ground.x, ground.y, 24, 1.25 * s);
        layer.rise(pelvis.x, pelvis.y - 30, 22, { color: COLORS.crimson });
      }
    } else if (effect === "magic") {
      if (t > 0.22 && !fired.has("magic")) {
        fired.add("magic");
        layer.ring(ground.x, ground.y, { radius: 14 * s, grow: 55 * s, width: 1.6 * s, color: COLORS.rose, life: 1.4 });
        layer.ring(ground.x, ground.y, { radius: 24 * s, grow: 42 * s, width: 1, color: COLORS.gold, life: 1.6 });
      }
      if (Math.random() < 0.35) layer.rise(ground.x, ground.y, 1, { color: pick([COLORS.rose, COLORS.gold]) });
    } else if (effect === "death") {
      if (t > 0.3 && !fired.has("death")) {
        fired.add("death");
        layer.dust(ground.x, ground.y, 26, 0.8 * s);
        for (let i = 0; i < 26; i += 1) {
          layer.spark(pelvis.x + rand(-30, 30), pelvis.y + rand(-60, 20), {
            vx: rand(-16, 16), vy: rand(18, 60), gravity: -20, drag: 0.6,
            life: rand(0.9, 1.8), size: rand(1.4, 3), color: COLORS.dark, hot: COLORS.crimson,
          });
        }
      }
    } else if (effect === "aura") {
      if (Math.random() < 0.5) layer.rise(ground.x + rand(-40, 40), ground.y, 1, { color: pick([COLORS.crimson, COLORS.ember]) });
    }
  }
  function fireShot(shot) {
    const hand = shot === "fireball" ? anchors.handR : anchors.handL;
    const s = layer.scale;
    if (!hand) return;
    const target = { x: hand.x + rand(-40, 40), y: hand.y - rand(30, 70) };
    layer.beam(hand, target, { color: shot === "fireball" ? COLORS.ember : COLORS.rose, width: 5 * s, life: 0.55 });
    for (let i = 0; i < 22; i += 1) {
      layer.spark(hand.x, hand.y, {
        vx: (target.x - hand.x) * rand(0.6, 1.4) + rand(-20, 20),
        vy: (target.y - hand.y) * rand(0.6, 1.4) + rand(-20, 20),
        gravity: -10, drag: 0.6, life: rand(0.35, 0.7), size: rand(1.8, 4),
        color: shot === "fireball" ? pick([COLORS.ember, COLORS.gold]) : pick([COLORS.rose, COLORS.gold]),
      });
    }
    layer.ring(hand.x, hand.y, { radius: 3 * s, grow: 32 * s, width: 1.6 * s, color: shot === "fireball" ? COLORS.ember : COLORS.rose, life: 0.45, flat: 1 });
  }

  function tick(now) {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    const dt = lastFrame ? Math.min(0.05, Math.max(0, (now - lastFrame) / 1000)) : 1 / 60;
    lastFrame = now;
    clock += dt;
    const action = scene?.currentAnimationAction;
    if (!action) {
      layer.update(dt);
      return;
    }
    const name = action.getClip?.().name || "";
    if (name !== state.name) sync(name);
    updateAnchors();
    const duration = action.getClip?.().duration || 1;
    const bodyHeight = anchors.head && anchors.ground ? Math.abs(anchors.head.y - anchors.ground.y) : 240;
    layer.scale = Math.max(0.55, Math.min(2.2, bodyHeight / 240));
    // nový průchod klipu (smyčka) → efekty mohou vystřelit znovu
    if (action.time < clipTime - 0.05) fired = new Set();
    clipTime = action.time;
    if (state.effect) fireEffect(state.effect, action, duration);
    if (state.shot && !action.paused && action.time >= duration * 0.45 && !fired.has("shot")) {
      fired.add("shot");
      fireShot(state.shot);
    }
    // trvalá aura: jemný dýchající prstenec u nohou
    if (state.effect === "aura" && anchors.ground) {
      const pulse = 0.4 + 0.16 * Math.sin(clock * 2.4);
      const auraR = (26 + pulse * 6) * layer.scale;
      layer.glow(anchors.ground.x, anchors.ground.y, auraR, auraR * 0.32, COLORS.crimson, 0.28 + pulse * 0.32, 1.8);
      layer.glow(anchors.ground.x, anchors.ground.y, auraR * 0.55, auraR * 0.55 * 0.32, COLORS.gold, 0.18 + pulse * 0.18, 1.1);
    }
    layer.update(dt);
    if (!model.paused) scene.queueRender?.();
  }

  function attachScene() {
    try {
      scene = api.getFacialScene(model);
    } catch {
      scene = null;
    }
    if (!scene?.camera || !scene?.model) {
      wrap.dataset.fxState = "unavailable";
      return false;
    }
    wrap.dataset.fxState = "ready";
    return true;
  }

  effectSelect.addEventListener("change", () => {
    overrides = store();
    overrides[`${state.name}|effect`] = effectSelect.value;
    saveStore(overrides);
    state.effect = effectSelect.value;
    fired = new Set();
    publish();
  });
  shotSelect.addEventListener("change", () => {
    overrides = store();
    overrides[`${state.name}|shot`] = shotSelect.value;
    saveStore(overrides);
    state.shot = shotSelect.value;
    fired = new Set();
    publish();
  });
  resetButton.addEventListener("click", () => {
    overrides = store();
    delete overrides[`${state.name}|effect`];
    delete overrides[`${state.name}|shot`];
    saveStore(overrides);
    sync(state.name);
  });

  if (attachScene()) raf = requestAnimationFrame(tick);

  return () => {
    disposed = true;
    if (raf) cancelAnimationFrame(raf);
    layer.dispose();
    controls.remove();
    wrap.dataset.fxState = "off";
    delete wrap.dataset.fxEffect;
    delete wrap.dataset.fxShot;
    delete wrap.dataset.fxClip;
  };
}
