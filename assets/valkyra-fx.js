// Efekty pro náhled Crimson Valkýry.
// Výchozí efekty a výstřely odpovídají mapě z NexVerse Asset Enginu (clipVfxStyle / clipShotStyle),
// takže klipy, které efekty mají, je mají i tady. Uživatel je může přidat, odebrat i vrátit.
//
// Vykreslení: strukturní prvky (runová kružnice na zemi, záře u rukou, rázové vlny, projektily)
// jdou do skutečné 3D scény model-vieweru – stejné textury, barvy a časování jako v asset enginu.
// Drobné částice (jiskry, prach, uhlíky) kreslí 2D vrstva nad modelem.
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
export const VAELITH_FX_CLIP_ORDER = Object.freeze([
  "Mon_BlackDragon31_Btl_Atk01_2",
  "Mon_BlackDragon31_Btl_Int01_2",
  "Mon_BlackDragon31_Btl_Skl01_2",
  "Mon_BlackDragon31_Btl_Skl02_2",
  "Mon_BlackDragon31_Btl_Skl03_2",
  "Mon_BlackDragon31_Btl_Skl04_2",
  "Mon_BlackDragon31_Btl_Skl05_2",
  "Mon_BlackDragon31_Btl_Skl06_2",
  "Mon_BlackDragon31_Btl_Skl07_2",
  "Mon_BlackDragon31_Btl_Skl08_2",
  "Mon_BlackDragon31_Dmg_Die01_2",
  "T10_07_11_BD_2",
  "T10_07_12_2_BD_2",
  "T10_07_SKL_BD_2",
  "t10_09_bd_cine02_2",
  "t10_09_bd_cine03_2",
]);

// barvy z asset enginu (paleta w)
const HEX = {
  crimson: 0xff1e3c,
  ember: 0xff5a1f,
  gold: 0xffb24a,
  hot: 0xfff0d8,
  rose: 0xff3d8a,
  shadow: 0x781428,
  deep: 0x3a0a14,
  violet: 0xb04ad8,
  dustDark: 0x6b6157,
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
// Use world space: the hand and ModelScene camera need not share a parent.
function fireballFlight(from, camera, size) {
  const target = camera.getWorldPosition(from.clone());
  const direction = target.sub(from);
  const distance = Math.sqrt(direction.lengthSq());
  if (!Number.isFinite(distance) || distance < .001) return null;
  const guard = Math.max((camera.near || .1)*4, size*3.4, distance*.25);
  const travel = Math.max(0, distance - guard);
  if (!travel) return null;
  return { direction: direction.normalize(), travel, life: .72 };
}
const ADDITIVE = 2;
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

/** Textury 1:1 jako v asset enginu (procedurální kreslení na canvas). */
function makeTextures(mod) {
  const make = (size, draw) => {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    draw(context, size);
    // aditivní míchání v enginu počítá s průhledností – barvu přednásobíme alfou,
    // aby okraje textury nebyly vidět jako světlé čtverce
    const image = context.getImageData(0, 0, size, size);
    const pixels = image.data;
    for (let i = 0; i < pixels.length; i += 4) {
      const alpha = pixels[i + 3] / 255;
      pixels[i] *= alpha;
      pixels[i + 1] *= alpha;
      pixels[i + 2] *= alpha;
    }
    context.putImageData(image, 0, 0);
    const texture = new mod.CanvasTexture(canvas);
    texture.colorSpace = "srgb";
    texture.needsUpdate = true;
    return texture;
  };
  const soft = make(128, (r, a) => {
    const g = r.createRadialGradient(a / 2, a / 2, 0, a / 2, a / 2, a / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,.75)");
    g.addColorStop(0.6, "rgba(255,255,255,.18)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    r.fillStyle = g;
    r.fillRect(0, 0, a, a);
  });
  const spark = make(64, (r, a) => {
    const g = r.createRadialGradient(a / 2, a / 2, 0, a / 2, a / 2, a / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.18, "rgba(255,255,255,.9)");
    g.addColorStop(0.45, "rgba(255,255,255,.15)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    r.fillStyle = g;
    r.fillRect(0, 0, a, a);
  });
  const smoke = make(128, (r, a) => {
    for (let i = 0; i < 22; i += 1) {
      const x = a / 2 + rand(-a * 0.2, a * 0.2);
      const y = a / 2 + rand(-a * 0.2, a * 0.2);
      const radius = rand(a * 0.14, a * 0.32);
      const g = r.createRadialGradient(x, y, 0, x, y, radius);
      g.addColorStop(0, "rgba(255,255,255,.22)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      r.fillStyle = g;
      r.fillRect(0, 0, a, a);
    }
  });
  const ring = make(256, (r, a) => {
    const g = r.createRadialGradient(a / 2, a / 2, a * 0.3, a / 2, a / 2, a / 2);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.55, "rgba(255,255,255,.15)");
    g.addColorStop(0.8, "rgba(255,255,255,1)");
    g.addColorStop(0.9, "rgba(255,255,255,.35)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    r.fillStyle = g;
    r.fillRect(0, 0, a, a);
  });
  const crack = make(512, (r, a) => {
    const o = a / 2;
    const glow = r.createRadialGradient(o, o, 0, o, o, o * 0.45);
    glow.addColorStop(0, "rgba(255,255,255,.55)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    r.fillStyle = glow;
    r.fillRect(0, 0, a, a);
    r.strokeStyle = "rgba(255,255,255,.95)";
    r.lineCap = "round";
    r.shadowColor = "white";
    r.shadowBlur = 10;
    const branch = (x, y, angle, len, width, depth) => {
      r.lineWidth = width;
      r.beginPath();
      r.moveTo(x, y);
      let px = x;
      let py = y;
      let a2 = angle;
      const steps = 7;
      for (let i = 0; i < steps; i += 1) {
        a2 += rand(-0.45, 0.45);
        px += Math.cos(a2) * len / steps;
        py += Math.sin(a2) * len / steps;
        r.lineTo(px, py);
        if (depth < 2 && Math.random() < 0.22) branch(px, py, a2 + rand(-1, 1), len * 0.45, width * 0.6, depth + 1);
      }
      r.stroke();
    };
    for (let i = 0; i < 11; i += 1) branch(o, o, i / 11 * Math.PI * 2 + rand(-0.2, 0.2), o * rand(0.55, 0.92), rand(3, 6), 0);
  });
  const runes = make(1024, (r, a) => {
    const o = a / 2;
    r.strokeStyle = "white";
    r.fillStyle = "white";
    r.shadowColor = "white";
    r.shadowBlur = 14;
    const circle = (radius, width) => {
      r.lineWidth = width;
      r.beginPath();
      r.arc(o, o, radius, 0, Math.PI * 2);
      r.stroke();
    };
    circle(o * 0.97, 7);
    circle(o * 0.9, 3);
    circle(o * 0.7, 4);
    circle(o * 0.64, 2);
    circle(o * 0.3, 3);
    for (let i = 0; i < 72; i += 1) {
      const angle = i / 72 * Math.PI * 2;
      const outer = o * 0.9;
      const inner = o * (i % 6 ? 0.86 : 0.8);
      r.lineWidth = i % 6 ? 2 : 4;
      r.beginPath();
      r.moveTo(o + Math.cos(angle) * outer, o + Math.sin(angle) * outer);
      r.lineTo(o + Math.cos(angle) * inner, o + Math.sin(angle) * inner);
      r.stroke();
    }
    r.lineWidth = 4;
    for (const offset of [0, Math.PI / 3]) {
      r.beginPath();
      for (let i = 0; i <= 3; i += 1) {
        const angle = offset + i / 3 * Math.PI * 2 - Math.PI / 2;
        const x = o + Math.cos(angle) * o * 0.7;
        const y = o + Math.sin(angle) * o * 0.7;
        if (i) r.lineTo(x, y);
        else r.moveTo(x, y);
      }
      r.stroke();
    }
    const count = 24;
    for (let i = 0; i < count; i += 1) {
      const angle = i / count * Math.PI * 2;
      r.save();
      r.translate(o + Math.cos(angle) * o * 0.78, o + Math.sin(angle) * o * 0.78);
      r.rotate(angle + Math.PI / 2);
      r.lineWidth = 3.5;
      r.beginPath();
      const size = o * 0.075;
      let x = rand(-size * 0.4, size * 0.4);
      let y = -size;
      r.moveTo(x, y);
      for (let k = 0; k < 4; k += 1) {
        x = rand(-size * 0.5, size * 0.5);
        y += size * 0.55;
        r.lineTo(x, y);
      }
      if (Math.random() < 0.6) {
        r.moveTo(-size * 0.4, rand(-size * 0.4, size * 0.4));
        r.lineTo(size * 0.4, rand(-size * 0.4, size * 0.4));
      }
      r.stroke();
      if (Math.random() < 0.4) {
        r.beginPath();
        r.arc(0, rand(-size * 0.6, size * 0.6), size * 0.12, 0, Math.PI * 2);
        r.fill();
      }
      r.restore();
    }
    const center = r.createRadialGradient(o, o, 0, o, o, o * 0.3);
    center.addColorStop(0, "rgba(255,255,255,.65)");
    center.addColorStop(1, "rgba(255,255,255,0)");
    r.fillStyle = center;
    r.beginPath();
    r.arc(o, o, o * 0.3, 0, Math.PI * 2);
    r.fill();
  });
  return { soft, spark, smoke, ring, crack, runes };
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
    this.smoke = [];
    this.beams = [];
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
  landingDust(x, y, power) {
    // Separate neutral smoke from additive sparks: low outward dust plus
    // slower, wider puffs that rise and settle like the desktop preview.
    const S = this.scale, n = Math.min(42, Math.round(18 + power*9));
    for (let i=0;i<n;i++) {
      const lifted = i % 3 === 0;
      const direction = i % 2 ? 1 : -1;
      this.smoke.push({
        x:x+direction*rand(5,lifted?38:56)*S,y:y+rand(-1,lifted?5:12)*S,age:0,
        vx:direction*rand(lifted?6:34,lifted?31:105)*S,
        vy:rand(lifted?-39:-12,lifted?-16:-2)*S,
        life:rand(lifted?1.55:1.15,lifted?2.45:1.9),
        size:rand(lifted?15:16,lifted?33:31)*S,aspect:lifted?1.20:1.80,
        color:i%2 ? COLORS.dust : [107,97,87],
      });
    }
    if(this.smoke.length>154)this.smoke.splice(0,this.smoke.length-154);
    this.dust(x,y,Math.round(9*power),S);
  }
  beam(from, to, options = {}) {
    this.beams.push({ from, to, age: 0, life: options.life ?? 0.5, color: options.color || COLORS.crimson, width: options.width ?? 4 });
  }
  clear() {
    this.parts.length = 0;
    this.smoke.length = 0;
    this.beams.length = 0;
    this.ctx.clearRect(0, 0, this.width, this.height);
  }
  update(dt) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.globalCompositeOperation = "source-over";
    for (let i=this.smoke.length-1;i>=0;i--) {
      const p=this.smoke[i];
      p.age+=dt;
      if(p.age>=p.life){this.smoke.splice(i,1);continue;}
      p.x+=p.vx*dt;p.y+=p.vy*dt;
      p.vx *= Math.exp(-1.9*dt);p.vy *= Math.exp(-.65*dt);
      const k=p.age/p.life,r=p.size*(.83+1.42*Math.sqrt(k));
      const a=.63*Math.min(1,.45+k/.05)*(1-k)**1.35;
      ctx.save();ctx.translate(p.x,p.y);ctx.scale(p.aspect,1);
      const g=ctx.createRadialGradient(0,0,r*.12,0,0,r);
      g.addColorStop(0,this.rgb(p.color,a));g.addColorStop(.52,this.rgb(p.color,a*.49));g.addColorStop(1,this.rgb(p.color,0));
      ctx.fillStyle=g;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
    }
    ctx.globalCompositeOperation = "lighter";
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

/**
 * Strukturní efekty ve skutečné 3D scéně model-vieweru.
 * Stejné textury, barvy, velikosti a časování jako createPreviewVfx v asset enginu.
 */
class SceneFx {
  constructor(scene, mod, height, groundY) {
    this.scene = scene;
    this.mod = mod;
    this.meshes = [];
    this.ripples = [];
    this.shots = [];
    const camera = scene.camera;
    const meshes = [];
    scene.traverse((object) => { if (object.isMesh) meshes.push(object); });
    const sample = meshes.find((m) => m.isSkinnedMesh) || meshes[0];
    if (!camera || !sample) throw new Error("scéna bez modelu");
    this.camera = camera;
    // model-viewer's transparent shadow floor otherwise writes foreground
    // depth across the whole quad, hiding real runes placed below the soles.
    // Keep scene depth testing for the armor and boots.
    this.shadowFloorMaterial = scene.shadow?.floor?.material;
    if (this.shadowFloorMaterial) {
      this.shadowDepthWrite = this.shadowFloorMaterial.depthWrite;
      this.shadowFloorMaterial.depthWrite = false;
    }

    // efekty na vlastní vrstvě: kamera je vidí, stínová kamera ne
    this.layer = 1;
    camera.layers.enable(this.layer);
    this.V3 = sample.position.constructor;
    this.Mesh = Object.getPrototypeOf(Object.getPrototypeOf(sample)).constructor;
    this.Geometry = Object.getPrototypeOf(sample.geometry).constructor;
    this.Attribute = sample.geometry.index.constructor;
    this.base = sample.material;
    this.tex = makeTextures(mod);
    this.unit = this.quad();
    this.ringOuter = this.add(this.plane(this.tex.runes, HEX.crimson, 5));
    this.ringInner = this.add(this.plane(this.tex.runes, HEX.gold, 5));
    this.groundGlow = this.add(this.plane(this.tex.soft, HEX.crimson, 4));
    this.hands = [0, 1].map(() => this.add(this.plane(this.tex.soft, HEX.crimson, 6)));
    this.ringOuter.material.emissiveIntensity = 2.45;
    this.ringInner.material.emissiveIntensity = 2.15;
    this.ringOuter.rotation.x = -Math.PI / 2;
    this.ringInner.rotation.x = -Math.PI / 2;
    this.groundGlow.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 8; i += 1) this.ripples.push(this.makeRipple());
    this.world = { pelvis: new this.V3(), head: new this.V3(), ground: new this.V3(), handL: new this.V3(), handR: new this.V3() };
    this.clock = 0;
    this.spin = 0;
    this.baseGroundY = Number.isFinite(groundY) ? groundY : 0;
    this.groundY = this.baseGroundY;
    this.height = height > 0 ? height : 1.7;
  }

  boundsOf(mesh) {
    const v = new this.V3();
    const min = new this.V3(Infinity, Infinity, Infinity);
    const max = new this.V3(-Infinity, -Infinity, -Infinity);
    const meshes = [];
    this.scene.traverse((object) => { if (object.isMesh) meshes.push(object); });
    for (const item of meshes) {
      item.updateWorldMatrix(true, false);
      const geometry = item.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const box = geometry.boundingBox;
      if (!box) continue;
      for (let i = 0; i < 8; i += 1) {
        v.set(
          i & 1 ? box.max.x : box.min.x,
          i & 2 ? box.max.y : box.min.y,
          i & 4 ? box.max.z : box.min.z,
        ).applyMatrix4(item.matrixWorld);
        min.min(v);
        max.max(v);
      }
    }
    return { min, max };
  }

  quad() {
    // kruhový kotouč místo čtverce – textury mají průhledné okraje a čtvercové hrany by byly vidět
    const segments = 96;
    const geometry = new this.Geometry();
    const A = this.Attribute;
    const positions = [0, 0, 0];
    const normals = [0, 0, 1];
    const uvs = [0.5, 0.5];
    for (let i = 0; i <= segments; i += 1) {
      const angle = i / segments * Math.PI * 2;
      const x = Math.cos(angle) * 0.5;
      const y = Math.sin(angle) * 0.5;
      positions.push(x, y, 0);
      normals.push(0, 0, 1);
      uvs.push(x + 0.5, y + 0.5);
    }
    const indices = [];
    for (let i = 1; i <= segments; i += 1) indices.push(0, i, i + 1);
    geometry.setAttribute("position", new A(new Float32Array(positions), 3));
    geometry.setAttribute("normal", new A(new Float32Array(normals), 3));
    geometry.setAttribute("uv", new A(new Float32Array(uvs), 2));
    geometry.setIndex(new A(new Uint16Array(indices), 1));
    return geometry;
  }
  material(texture, colorHex) {
    const material = this.base.clone();
    for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "alphaMap", "lightMap", "bumpMap", "displacementMap", "specularMap"]) {
      if (key in material) material[key] = null;
    }
    material.vertexColors = false;
    material.transparent = true;
    material.opacity = 0;
    material.depthWrite = false;
    material.side = 2;
    material.blending = ADDITIVE;
    material.toneMapped = false;
    material.color.setHex(0x000000);
    if (material.emissive) material.emissive.setHex(colorHex);
    if ("emissiveMap" in material) material.emissiveMap = texture;
    if ("emissiveIntensity" in material) material.emissiveIntensity = 1.15;
    if ("envMapIntensity" in material) material.envMapIntensity = 0;
    if ("metalness" in material) material.metalness = 0;
    if ("roughness" in material) material.roughness = 1;
    return material;
  }
  plane(texture, colorHex, order) {
    const mesh = new this.Mesh(this.unit, this.material(texture, colorHex));
    mesh.renderOrder = order;
    mesh.visible = false;
    mesh.frustumCulled = false;
    return mesh;
  }
  billboard(texture, colorHex, order) {
    return this.plane(texture, colorHex, order);
  }
  add(mesh) {
    mesh.layers.set(this.layer);
    this.scene.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }
  makeRipple() {
    const mesh = this.plane(this.tex.ring, HEX.crimson, 6);
    mesh.userData = { age: 0, life: 0, size0: 0, size1: 0, alpha: 0, active: false };
    return mesh;
  }
  fade(mesh, target, dt, rate = 3) {
    this.needsRender ||= Math.abs(target-mesh.material.opacity) > .005;
    mesh.material.opacity += (target - mesh.material.opacity) * Math.min(1, dt * rate);
    mesh.visible = mesh.material.opacity > 0.01;
  }
  billboardTo(mesh, position) {
    mesh.position.copy(position);
    mesh.quaternion.copy(this.camera.quaternion);
  }
  ripple(position, size0, size1, life, colorHex, texture = this.tex.ring, alpha = 1, flat = false) {
    let mesh = this.ripples.find((item) => !item.userData.active);
    if (!mesh) {
      mesh = this.makeRipple();
      this.ripples.push(mesh);
    }
    if (!this.meshes.includes(mesh)) this.add(mesh);
    const previous = mesh.material;
    mesh.material = this.material(texture, colorHex);
    if (previous && previous !== mesh.material) previous.dispose?.();
    mesh.material.opacity = alpha;
    mesh.userData = { age: 0, life, size0, size1, alpha, active: true, flat };
    if (flat) {
      mesh.position.copy(position);
      mesh.rotation.set(-Math.PI / 2, 0, 0);
    } else {
      this.billboardTo(mesh, position);
    }
    mesh.scale.setScalar(size0);
    mesh.visible = true;
  }
  soleSamples(model) {
    const sets = [];
    model.traverse(o => {
      if (!o.isSkinnedMesh || !o.getVertexPosition) return;
      const foot = new Set(o.skeleton.bones.flatMap((b,i) => /foot|ankle|toe|ball/i.test(b.name) && !/ik|pole|twist/i.test(b.name) ? [i] : []));
      const {position, skinIndex, skinWeight} = o.geometry.attributes;
      if (!foot.size || !position || !skinIndex || !skinWeight) return;
      const matches = [];
      for(let i=0;i<position.count;i++) {
        const ids=[skinIndex.getX(i),skinIndex.getY(i),skinIndex.getZ(i),skinIndex.getW(i)];
        const weights=[skinWeight.getX(i),skinWeight.getY(i),skinWeight.getZ(i),skinWeight.getW(i)];
        if(ids.reduce((v,k,j)=>v+(foot.has(k)?weights[j]:0),0)>.55) matches.push(i);
      }
      const step=Math.max(1,Math.floor(matches.length/192));
      if(matches.length)sets.push([o,matches.filter((_,k)=>k%step===0)]);
    });
    return sets;
  }
  floorOf(model) {
    const rest = this.scene.boundingBox?.min?.y;
    const target = this.scene.target;
    const reference = Number.isFinite(rest) && target?.localToWorld
      ? target.localToWorld(new this.V3(0,rest,0)).y
      : this.baseGroundY;
    if (!this.soles) this.soles=this.soleSamples(model);
    const v=new this.V3();
    let lower=Infinity;
    for(const [mesh,idx] of this.soles) {
      mesh.updateWorldMatrix(true,false);
      for(const i of idx) {
        mesh.getVertexPosition(i,v);
        lower = Math.min(lower,v.applyMatrix4(mesh.matrixWorld).y);
      }
    }
    // Never lift the ground plane with the character or through its footwear.
    // The thin margin offsets both stacked disc meshes above this floor.
    return Math.min(reference,lower) - this.height*.016;
  }
  /** Světové pozice kostí. */
  anchors(model) {
    const find = (names) => {
      let found = null;
      model.traverse((object) => {
        if (found || !object.name) return;
        if (names.some((name) => object.name.toLowerCase() === name)) found = object;
      });
      return found;
    };
    const pelvis = find(["pelvis", "hips", "root"]);
    const head = find(["head"]);
    const handL = find(["hand_l"]);
    const handR = find(["hand_r"]);
    const footL = find(["ball_l", "foot_l"]);
    const footR = find(["ball_r", "foot_r"]);
    const world = this.world;
    if (pelvis) pelvis.getWorldPosition(world.pelvis);
    if (head) head.getWorldPosition(world.head);
    if (handL) handL.getWorldPosition(world.handL);
    if (handR) handR.getWorldPosition(world.handR);
    if (footL) footL.getWorldPosition(world.ground);
    else if (footR) footR.getWorldPosition(world.ground);
    else world.ground.copy(world.pelvis);
    this.groundY = this.floorOf(model);
    world.ground.y = this.groundY;
    return world;
  }
  update(dt, style, shot, motionDt) {
    this.clock += motionDt;
    this.needsRender = false;
    const pulse = 0.75 + 0.25 * Math.sin(this.clock * 3.1);
    const world = this.world;
    const s = this.height || Math.max(0.2, Math.abs(world.head.y - world.ground.y)) || 1;
    const magic = style === "magic" || style === "epic";
    const aura = style === "aura" || style === "epic";
    const dead = style === "death";

    const groundY = world.ground.y + s * 0.004;
    this.ringOuter.position.set(world.pelvis.x, groundY, world.pelvis.z);
    this.ringInner.position.set(world.pelvis.x, groundY + s * 0.002, world.pelvis.z);
    this.spin += motionDt;
    this.ringOuter.rotation.set(-Math.PI / 2, 0, this.spin * 0.35);
    this.ringInner.rotation.set(-Math.PI / 2, 0, -this.spin * 0.8);
    this.ringOuter.scale.setScalar(s * 1.25);
    this.ringInner.scale.setScalar(s * 0.62);
    this.fade(this.ringOuter, magic ? 0.85 * pulse : 0, dt);
    this.fade(this.ringInner, magic ? 0.55 : 0, dt);

    this.groundGlow.position.set(world.pelvis.x, groundY, world.pelvis.z);
    this.groundGlow.scale.setScalar(s * 1.5);
    this.fade(this.groundGlow, (aura ? 0.28 : 0) * pulse + (dead ? 0.18 : 0), dt);
    this.groundGlow.material.emissive.setHex(dead ? HEX.shadow : HEX.crimson);

    const hands = [world.handL, world.handR];
    this.hands.forEach((mesh, index) => {
      this.billboardTo(mesh, hands[index]);
      mesh.scale.setScalar(s * (0.13 + 0.04 * Math.sin(this.clock * 9 + index * 2)));
      this.fade(mesh, magic ? 0.9 : 0, dt, 4);
    });

    for (const mesh of this.ripples) {
      const data = mesh.userData;
      if (!data.active) continue;
      data.age += motionDt;
      const k = data.age / data.life;
      if (k >= 1) {
        data.active = false;
        mesh.visible = false;
        continue;
      }
      const ease = 1 - Math.pow(1 - k, 3);
      mesh.scale.setScalar(data.size0 + (data.size1 - data.size0) * ease);
      mesh.material.opacity = data.alpha * (1 - k) * (k < 0.08 ? k / 0.08 : 1);
      if (data.flat) mesh.rotation.set(-Math.PI / 2, 0, this.clock * 0.6);
      else mesh.quaternion.copy(this.camera.quaternion);
    }

    for (let i = this.shots.length - 1; i >= 0; i -= 1) {
      const shot = this.shots[i];
      shot.age += motionDt;
      const k = shot.age / shot.life;
      if (k >= 1) {
        for (const mesh of shot.objs) {
          this.scene.remove(mesh);
          mesh.material.dispose();
          const idx = this.meshes.indexOf(mesh);
          if (idx !== -1) this.meshes.splice(idx,1);
        }
        this.shots.splice(i, 1);
        continue;
      }
      if (shot.type === "fireball") {
        // Accelerate toward the viewer but fade before the near plane.
        const progress = k * (.36 + .64*k);
        shot.pos.copy(shot.from).addScaledVector(shot.dir, shot.travel*progress);
      } else {
        shot.pos.addScaledVector(shot.dir, shot.speed * motionDt);
      }
      const fade = shot.type === "fireball"
        ? Math.min(1, k/.055) * (1 - Math.max(0,(k-.73)/.27)**2)
        : 1 - k * 0.85;
      for (const mesh of shot.objs) {
        this.billboardTo(mesh, shot.pos);
        mesh.material.opacity = (mesh.userData.baseOpacity || 1) * fade;
        mesh.visible = mesh.material.opacity > .01;
      }
      if (shot.type === "fireball") {
        const bloom = shot.size * (1 + k*.5);
        shot.objs[0].scale.setScalar(bloom*.72);
        shot.objs[1].scale.setScalar(bloom*1.52);
        shot.objs[2].scale.setScalar(bloom*2.7);
        shot.objs[3].scale.setScalar(bloom*1.24);
        shot.objs[3].rotateZ(shot.age*3.2);
        // Keep the tail behind the bright core on the actual 3D flight path.
        shot.objs[4].position.addScaledVector(shot.dir,-bloom*.62);
        shot.objs[4].scale.set(bloom*1.55,bloom*1.95,bloom);
      } else {
        shot.objs.forEach((mesh, index) => {
          mesh.rotation.set(0, 0, 0);
          mesh.quaternion.copy(this.camera.quaternion);
          mesh.rotateZ((index === 1 ? -1 : 1) * this.clock * 2.2);
        });
      }
      shot.trail += motionDt;
      if (shot.trail > 0.03) {
        shot.trail = 0;
        shot.emit(shot.pos, k);
      }
    }
  }
  /** Ohnivá koule / runa z rukou – stejné složení jako v enginu. */
  castShot(type, from, dir, size, emit) {
    const objs = [];
    let direction, travel, life;
    if (type === "fireball") {
      const flight = fireballFlight(from, this.camera, size);
      if (!flight) return;
      ({ direction, travel, life } = flight);
      const make = (texture, color, order, opacity) => {
        const m = this.add(this.billboard(texture, color, order));
        m.userData.baseOpacity = opacity;
        m.scale.setScalar(size);
        m.material.depthTest = true;
        return m;
      };
      objs.push(
        make(this.tex.spark, HEX.hot, 30, 1),
        make(this.tex.soft, HEX.gold, 29, 1),
        make(this.tex.soft, HEX.crimson, 26, .85),
        make(this.tex.ring, HEX.ember, 28, .9),
        make(this.tex.spark, HEX.ember, 25, .65),
      );
    } else {
      const disc = this.add(this.billboard(this.tex.runes, HEX.crimson, 25));
      disc.material.emissiveIntensity = 2.2;
      disc.userData.baseOpacity = 1;
      disc.scale.setScalar(size * 2.2);
      const inner = this.add(this.billboard(this.tex.runes, HEX.gold, 25));
      inner.material.emissiveIntensity = 1.8;
      inner.userData.baseOpacity = 0.8;
      inner.scale.setScalar(size * 1.5);
      const glow = this.add(this.billboard(this.tex.soft, HEX.crimson, 25));
      glow.userData.baseOpacity = 0.6;
      glow.scale.setScalar(size * 2.6);
      objs.push(disc, inner, glow);
    }
    this.shots.push({
      type,
      pos: from.clone(),
      dir: direction || dir.clone().normalize(),
      from: from.clone(),
      travel,
      speed: size * (type === "rune" ? 12 : 17),
      age: 0,
      life: life || 0.72,
      size,
      objs,
      trail: 0,
      emit,
    });
  }
  hideContinuous() {
    for (const mesh of [this.ringOuter, this.ringInner, this.groundGlow, ...this.hands]) {
      mesh.material.opacity = 0;
      mesh.visible = false;
    }
  }
  clear() {
    this.clearShots();
    for (const mesh of this.ripples) { mesh.userData.active=false; mesh.visible=false; }
  }
  clearShots() {
    for (const shot of this.shots) {
      for (const mesh of shot.objs) {
        this.scene.remove(mesh);
        mesh.material.dispose?.();
        const index = this.meshes.indexOf(mesh);
        if (index >= 0) this.meshes.splice(index, 1);
      }
    }
    this.shots.length = 0;
  }
  dispose() {
    for (const mesh of this.meshes) {
      this.scene.remove(mesh);
      if (mesh.material && mesh.material.dispose) mesh.material.dispose();
    }
    this.meshes.length = 0;
    this.ripples.length = 0;
    this.shots.length = 0;
    if (this.tex) {
      for (const texture of Object.values(this.tex)) texture.dispose?.();
    }
    this.unit?.dispose?.();
    if (this.shadowFloorMaterial) {
      this.shadowFloorMaterial.depthWrite = this.shadowDepthWrite;
    }

  }
}

// Motion event analysis follows apps/desktop/preview-vfx.js from NexVerse Asset Engine.
const sideOf=name=>/(^|[_.\s-])(l|left)([_.\s-]|\d|$)|[a-z]L$|_L\d*$/i.test(name)?'L':/(^|[_.\s-])(r|right)([_.\s-]|\d|$)|[a-z]R$|_R\d*$/i.test(name)?'R':'';
function findBones(root){
 const bones=[];root.traverse(o=>{if(o.isBone)bones.push(o);});
 const pick=(re,exclude)=>bones.filter(b=>re.test(b.name)&&!(exclude&&exclude.test(b.name)));
 const pair=list=>{const L=list.find(b=>sideOf(b.name)==='L'),R=list.find(b=>sideOf(b.name)==='R');return [L,R].filter(Boolean).length?[L,R].filter(Boolean):list.slice(0,2);};
 const hands=pair(pick(/hand|wrist/i,/index|middle|thumb|ring|pinky|finger|twist|ik|pole|end/i));
 const feet=pair(pick(/foot|ankle/i,/toe|ball|ik|pole|end|twist/i));
 const pelvis=pick(/pelvis|hips?$|hip[_.]?|^root[_.]?hips/i)[0]||pick(/spine/i)[0]||bones[0]||null;
 const head=pick(/^head$|head(?!.*(top|end|nub))/i)[0]||null;
 const spine=pick(/spine|chest|neck/i);
 const wings=bones.filter(b=>/wing/i.test(b.name)&&!b.children.some(c=>c.isBone));
 return {all:bones,hands,feet,pelvis,head,spine,wings:wings.slice(-6)};
}

// ---------- rozbor klipu ----------
function analyzeClip(root,mixer,action,bones,height,gridY){
 const clip=action.getClip(),duration=Math.max(clip.duration,.001);
 const fps=Math.max(12,Math.min(30,900/duration)),steps=Math.max(2,Math.ceil(duration*fps)),dt=duration/steps;
 const tracked=[...bones.hands.map(b=>['hand',b]),...bones.feet.map(b=>['foot',b]),...(bones.pelvis?[['pelvis',bones.pelvis]]:[])];
 if(!tracked.length)return {events:[],ground:gridY};
 const saved=action.time,wasPaused=action.paused,v=new root.position.constructor();
 const series=tracked.map(()=>[]);
 try {
 action.paused=false;
 for(let s=0;s<=steps;s++){
  action.time=Math.min(s*dt,duration);mixer.update(0);root.updateMatrixWorld(true);
  tracked.forEach(([,b],k)=>{b.getWorldPosition(v);series[k].push(v.x,v.y,v.z);});
 }
 } finally { action.time=saved;action.paused=wasPaused;mixer.update(0);root.updateMatrixWorld(true); }
 const H=Math.max(height,.01);
 let footMin=Infinity;tracked.forEach(([kind],k)=>{if(kind==='foot')for(let s=0;s<=steps;s++)footMin=Math.min(footMin,series[k][s*3+1]);});
 if(!Number.isFinite(footMin))footMin=gridY;
 const ground=footMin-gridY<.25*H?footMin:gridY;
 const events=[];
 tracked.forEach(([kind,b],k)=>{
  const p=series[k],speed=[];
  for(let s=0;s<=steps;s++){const a=Math.max(0,s-1),c=Math.min(steps,s+1);const dx=p[c*3]-p[a*3],dy=p[c*3+1]-p[a*3+1],dz=p[c*3+2]-p[a*3+2];speed.push(Math.hypot(dx,dy,dz)/((c-a)*dt)/H);}
  for(let s=2;s<steps;s++){
   const peak=speed[s-1];
   if(peak<.85||speed[s+1]>=peak*.45)continue;
   let local=true;for(let q=Math.max(0,s-5);q<=s;q++)if(speed[q]>peak)local=false;if(!local)continue;
   const h=(p[s*3+1]-ground)/H,t=s*dt;
   if((kind==='foot'||kind==='hand')&&h<.18&&peak>1.9)events.push({t,type:'slam',bone:b,power:Math.min(3,.6+peak/4)});
   else if(kind==='pelvis'&&h<.5&&peak>2.2)events.push({t,type:'slam',bone:bones.feet[0]||b,power:Math.min(3,.8+peak/4)});
   else if(kind==='hand'&&peak>3)events.push({t,type:'strike',bone:b,power:Math.min(3,.5+peak/6)});
  }
 });
 // vrhy dopředu: ruka prudce vpřed (podle směru postavy)
 const fwd=root.getWorldDirection(new root.position.constructor());fwd.y=0;if(fwd.lengthSq()<1e-6)fwd.set(0,0,1);fwd.normalize();
 const casts=[];
 tracked.forEach(([kind,b],k)=>{
  if(kind!=='hand')return;const p=series[k],vf=[];
  for(let s=0;s<=steps;s++){const a=Math.max(0,s-1),c=Math.min(steps,s+1);vf.push(((p[c*3]-p[a*3])*fwd.x+(p[c*3+2]-p[a*3+2])*fwd.z)/((c-a)*dt)/H);}
  for(let s=1;s<steps;s++){if(s*dt>.15&&vf[s]>1.3&&vf[s]>=vf[s-1]&&vf[s]>=vf[s+1])casts.push({t:s*dt,type:'cast',bone:b,power:Math.min(3,vf[s]),dir:fwd.clone()});}
 });
 casts.sort((a,b)=>b.power-a.power);
 const chosen=[];for(const c of casts){if(chosen.every(o=>Math.abs(o.t-c.t)>.45))chosen.push(c);if(chosen.length>=6)break;}
 if(!chosen.length&&bones.hands.length){
  // klip bez výrazného vrhu: výstřel v nejrychlejším pohybu ruky, jinak v polovině
  const st=events.filter(e=>e.type==='strike').sort((a,b)=>b.power-a.power)[0];
  chosen.push({t:st?st.t:duration*.55,type:'cast',bone:st?st.bone:bones.hands[bones.hands.length-1],power:1.4,dir:fwd.clone()});
 }
 for(const c of chosen){events.push(c);events.push({t:Math.max(0,c.t-.3),type:'charge',bone:c.bone,power:c.power});}
 // výskok a přistání podle výšky pánve
 const pk=tracked.findIndex(([kind])=>kind==='pelvis');
 if(pk>=0){
  const ys=[];for(let s=0;s<=steps;s++)ys.push(series[pk][s*3+1]);
  const sorted=[...ys].sort((a,b)=>a-b),base=sorted[Math.floor(sorted.length*.3)],air=base+.45*H;
  let up=ys[0]>air;
  for(let s=1;s<=steps;s++){
   if(!up&&ys[s]>air){up=true;events.push({t:Math.max(0,(s-3)*dt),type:'takeoff',bone:bones.feet[0]||bones.pelvis,power:1.6});}
   else if(up&&ys[s]<air){up=false;let land=s;while(land<steps&&ys[land+1]<ys[land]-.002*H)land++;events.push({t:land*dt,type:'slam',landing:true,bone:bones.feet[0]||bones.pelvis,power:2.6});}
  }
 }
 events.sort((a,b)=>a.t-b.t);
 const merged=[];for(const e of events){const last=merged[merged.length-1];if(last&&last.type===e.type&&e.t-last.t<.14){if(e.landing||(!last.landing&&e.power>last.power))merged[merged.length-1]=e;}else merged.push(e);}

 return {events:merged,ground,fwd};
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
  let fx = null;
  let fxFailed = false;
  let raf = 0;
  let disposed = false;
  let lastFrame = 0;
  let overrides = store();
  let state = { name: "", effect: "", shot: "" };
  let analysis = null;
  let clipTime = null;
  let bones = null;
  const analyses = new WeakMap();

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
    clipTime = null;
    analysis = null;
    fx?.clear();
    if (fx) fx.groundY = fx.baseGroundY;
    delete wrap.dataset.fxMotionEvents;
    layer.clear();
    publish();
  }

  function projectPoint(vector) {
    const camera = scene?.camera;
    if (!camera) return null;
    const copy = vector.clone().project(camera);
    if (copy.z < -1 || copy.z > 1) return null;
    return {
      x: (copy.x * 0.5 + 0.5) * layer.width,
      y: (-copy.y * 0.5 + 0.5) * layer.height,
    };
  }

  function fireMotion(event) {
    if (!fx) return;
    const { type, bone, power } = event;
    if (type === "cast") {
      if (state.shot) fireShot(state.shot, event);
      return;
    }
    const p = bone?.getWorldPosition(new fx.V3()) || fx.world.pelvis.clone();
    const screen = projectPoint(p), h = fx.height, style = state.effect;
    if (type === "charge") {
      if (state.shot === "rune") {
        fx.ripple(p, h*.14, h*.32, .30, HEX.crimson, fx.tex.runes, .9);
        fx.ripple(p, h*.10, h*.19, .23, HEX.gold, fx.tex.runes, .85);
      } else if (state.shot) fx.ripple(p, h * 0.06, h * 0.32, 0.30, HEX.crimson, fx.tex.soft, 0.85);
      return;
    }
    if (!style) return;
    const energy = style === "magic" || style === "epic" || style === "aura";
    if (type === "strike") {
      if (screen) {
        for (let k=0;k<Math.min(34,26*power);k++) layer.spark(screen.x, screen.y, {vx:rand(-72,72),vy:rand(-60,30),life:rand(.18,.45),color:COLORS.crimson,hot:COLORS.hot});
      }
      return;
    }
    p.y = fx.groundY + h * 0.004;
    const floor = projectPoint(p);
    if (type === "takeoff") {
      if (floor && (style === "impact" || style === "epic")) layer.dust(floor.x, floor.y, Math.round(12*power), layer.scale);
      if (energy) fx.ripple(p, h*.08, h*.7, .55, HEX.rose, fx.tex.ring, .68, true);
      return;
    }
    if (type !== "slam") return;
    if (style === "impact" || style === "epic" || style === "death") {
      const flightClip = /(?:Btl_Skl0[458]_2|T10_07_SKL_BD_2)$/.test(state.name);
      if (floor && (!flightClip || event.landing)) layer.landingDust(floor.x, floor.y, power);
      fx.ripple(p, h*.15, h*(.42+.16*power), 1.10, HEX.ember, fx.tex.crack, .65, true);
    }
    fx.ripple(p, h*.05, h*(.9+.45*power), .55+.1*power, energy ? HEX.crimson : HEX.ember, fx.tex.ring, energy ? .85 : .55, true);
    if (energy) fx.ripple(p, h*.03, h*(.55+.3*power), .45, HEX.gold, fx.tex.ring, .7, true);
  }

  function fireShot(shot, event) {
    if (!fx) return;
    const world = fx.world;
    const hand = event.bone?.getWorldPosition(new fx.V3()) || world.handR;
    const s = fx.height || Math.max(0.2, Math.abs(world.head.y - world.ground.y)) || 1;
    const dir = event.dir?.clone() || hand.clone().sub(world.pelvis);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    const size = shot === "fireball" ? s * Math.min(.28,.155 + event.power * .035) : s * Math.min(.22,.115 + event.power * .027);
    if (shot === "rune") {
      // A brief opening seal remains at the same actual hand position as the projectile origin.
      fx.ripple(hand, size*1.35, size*2.7, .33, HEX.crimson, fx.tex.runes, .9);
      fx.ripple(hand, size*.95, size*1.75, .26, HEX.gold, fx.tex.runes, .78);
    }
    fx.castShot(shot, hand, dir, size, (position, k) => {
      const screen = projectPoint(position);
      if (!screen) return;
      const colors = shot === "fireball" ? [COLORS.hot, COLORS.ember, COLORS.gold] : [COLORS.crimson, COLORS.gold, COLORS.rose];
      for (let i = 0; i < 3; i += 1) {
        layer.spark(screen.x + rand(-6, 6), screen.y + rand(-6, 6), {
          vx: rand(-24, 24), vy: rand(-24, 24), gravity: -10, drag: 1.2,
          life: rand(0.2, 0.45) * (1 - k * 0.5), size: rand(1.6, 3.4), color: pick(colors),
        });
      }
    });
    const screen = projectPoint(hand);
    if (screen) {
      for (let i = 0; i < 12; i += 1) {
        layer.spark(screen.x, screen.y, {
          vx: rand(-60, 60), vy: rand(-60, 60), gravity: -10, drag: 2,
          life: rand(0.15, 0.35), size: rand(1.4, 2.8),
          color: shot === "fireball" ? pick([COLORS.ember, COLORS.gold]) : pick([COLORS.rose, COLORS.gold]),
        });
      }
    }
  }

  function tick(now) {
    if (disposed) return;
    raf = requestAnimationFrame(tick);
    const dt = lastFrame ? Math.min(0.05, Math.max(0, (now - lastFrame) / 1000)) : 1 / 60;
    lastFrame = now;
    const action = scene?.currentAnimationAction;
    if (!action || !scene?.model) {
      layer.update(dt);
      return;
    }
    const name = action.getClip?.().name || "";
    if (name !== state.name) sync(name);
    if (!fx && !fxFailed) {
      try {
        const dims = model.getDimensions ? model.getDimensions() : null;
        const target = model.getCameraTarget ? model.getCameraTarget() : null;
        const height = dims && dims.y > 0.05 ? dims.y : 0;
        // model-viewer drží model vycentrovaný v počátku, takže země je v -výška/2
        const ground = height ? -height / 2 : 0;
        fx = new SceneFx(scene, api, height, ground);
        bones = findBones(scene.model);
      } catch {
        fxFailed = true;
        fx = null;
        wrap.dataset.fxState = "2d";
      }
    }
    if (fx) {
      const clip = action.getClip?.();
      if ((state.effect || state.shot) && clip && !analysis) {
        analysis = analyses.get(clip);
        if (!analysis) {
          const ground = fx.baseGroundY;
          try { analysis = analyzeClip(scene.model, scene.mixer, action, bones, fx.height, ground); }
          catch { analysis = { events: [], ground }; }
          analyses.set(clip, analysis);
        }
        fx.groundY = analysis.ground;
        wrap.dataset.fxMotionEvents = String(analysis.events.length);
      }
      if (state.effect || state.shot || fx.needsRender) fx.anchors(scene.model);
      const headScreen = projectPoint(fx.world.head);
      const groundScreen = projectPoint(fx.world.ground);
      if (headScreen && groundScreen) {
        layer.scale = Math.max(0.55, Math.min(2.2, Math.abs(headScreen.y - groundScreen.y) / 240));
      }
      const now = action.time, duration = clip?.duration || 1;
      const wrapped = clipTime !== null && now < clipTime && clipTime > duration*.8 && now < duration*.2;
      const advancing = !model.paused && !action.paused && clipTime !== null && (wrapped || now >= clipTime);
      if (!advancing && clipTime !== null && now !== clipTime) {
        fx.clear();
        layer.clear();
      }
      if (advancing && now !== clipTime) {
        for (const e of analysis?.events || []) {
          if (wrapped ? (e.t > clipTime || e.t <= now) : (e.t > clipTime && e.t <= now)) fireMotion(e);
        }
      }
      const changed = now !== clipTime;
      clipTime = now;
      const running = !model.paused && !action.paused;
      fx.update(dt, state.effect, state.shot, running ? dt : 0);
      if (changed) scene.queueRender?.();
      if (running && (state.effect === "aura" || state.effect === "epic") && Math.random() < dt * 70) {
        const rise = projectPoint(fx.world.pelvis);
        if (rise) layer.rise(rise.x + rand(-30, 30), rise.y, 1, { color: pick([COLORS.crimson, COLORS.ember]) });
      }
      if (running && (state.effect === "magic" || state.effect === "epic") && Math.random() < dt * 40 && groundScreen) {
        layer.rise(groundScreen.x + rand(-45, 45), groundScreen.y, 1, { color: pick([COLORS.rose, COLORS.gold]) });
      }
      if (running && state.effect === "death" && Math.random() < dt*65) {
        const bone = bones?.all.length ? pick(bones.all) : null;
        const pos = bone && projectPoint(bone.getWorldPosition(new fx.V3()));
        if (pos) layer.rise(pos.x,pos.y,2,{color:COLORS.dark});
      }
    }
    layer.update(model.paused || action.paused ? 0 : dt);
    if (!model.paused || fx?.needsRender) scene.queueRender?.();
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
    fx?.clear();
    if (!state.effect) fx?.hideContinuous();
    scene?.queueRender?.();
    layer.clear();
    publish();
  });
  shotSelect.addEventListener("change", () => {
    overrides = store();
    overrides[`${state.name}|shot`] = shotSelect.value;
    saveStore(overrides);
    state.shot = shotSelect.value;
    fx?.clear();
    layer.clear();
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
    fx?.dispose();
    fx = null;
    layer.dispose();
    controls.remove();
    wrap.dataset.fxState = "off";
    delete wrap.dataset.fxEffect;
    delete wrap.dataset.fxShot;
    delete wrap.dataset.fxClip;
    delete wrap.dataset.fxMotionEvents;
  };
}
