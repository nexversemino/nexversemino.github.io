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
  beam(from, to, options = {}) {
    this.beams.push({ from, to, age: 0, life: options.life ?? 0.5, color: options.color || COLORS.crimson, width: options.width ?? 4 });
  }
  clear() {
    this.parts.length = 0;
    this.beams.length = 0;
    this.ctx.clearRect(0, 0, this.width, this.height);
  }
  update(dt) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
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
    this.ringOuter.rotation.x = -Math.PI / 2;
    this.ringInner.rotation.x = -Math.PI / 2;
    this.groundGlow.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 8; i += 1) this.ripples.push(this.makeRipple());
    this.world = { pelvis: new this.V3(), head: new this.V3(), ground: new this.V3(), handL: new this.V3(), handR: new this.V3() };
    this.clock = 0;
    this.spin = 0;
    this.groundY = Number.isFinite(groundY) ? groundY : 0;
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
    world.ground.y = this.groundY;
    return world;
  }
  update(dt, style, shot) {
    this.clock += dt;
    const pulse = 0.75 + 0.25 * Math.sin(this.clock * 3.1);
    const world = this.world;
    const s = this.height || Math.max(0.2, Math.abs(world.head.y - world.ground.y)) || 1;
    const magic = style === "magic" || style === "epic";
    const aura = style === "aura";
    const dead = style === "death";

    const groundY = world.ground.y + s * 0.004;
    this.ringOuter.position.set(world.ground.x, groundY, world.ground.z);
    this.ringInner.position.set(world.ground.x, groundY + s * 0.002, world.ground.z);
    this.ringInner.position.y = groundY + s * 0.002;
    this.spin += dt;
    this.ringOuter.rotation.set(-Math.PI / 2, 0, this.spin * 0.35);
    this.ringInner.rotation.set(-Math.PI / 2, 0, -this.spin * 0.8);
    this.ringOuter.scale.setScalar(s * 1.25);
    this.ringInner.scale.setScalar(s * 0.62);
    this.fade(this.ringOuter, magic ? 0.85 * pulse : 0, dt);
    this.fade(this.ringInner, magic ? 0.55 : 0, dt);

    this.groundGlow.position.set(world.pelvis.x, groundY, world.pelvis.z);
    this.groundGlow.scale.setScalar(s * 1.5);
    this.fade(this.groundGlow, (aura ? 0.28 : 0) * pulse + (dead ? 0.18 : 0), dt);
    if (dead) this.groundGlow.material.emissive.setHex(HEX.shadow);

    const hands = [world.handL, world.handR];
    this.hands.forEach((mesh, index) => {
      this.billboardTo(mesh, hands[index]);
      mesh.scale.setScalar(s * (0.13 + 0.04 * Math.sin(this.clock * 9 + index * 2)));
      this.fade(mesh, magic ? 0.9 : 0, dt, 4);
    });

    for (const mesh of this.ripples) {
      const data = mesh.userData;
      if (!data.active) continue;
      data.age += dt;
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
      shot.age += dt;
      const k = shot.age / shot.life;
      if (k >= 1) {
        for (const mesh of shot.objs) {
          mesh.visible = false;
          mesh.material.opacity = 0;
        }
        this.shots.splice(i, 1);
        continue;
      }
      shot.pos.addScaledVector(shot.dir, shot.speed * dt);
      const fade = 1 - k * 0.85;
      for (const mesh of shot.objs) {
        this.billboardTo(mesh, shot.pos);
        mesh.material.opacity = (mesh.userData.baseOpacity || 1) * fade;
      }
      if (shot.type === "fireball") {
        shot.objs[0].scale.setScalar(shot.size * (1 + k * 0.5));
        shot.objs[1].scale.setScalar(shot.size * 1.9 * (1 + k * 0.4));
      } else {
        shot.objs.forEach((mesh, index) => {
          mesh.rotation.set(0, 0, 0);
          mesh.quaternion.copy(this.camera.quaternion);
          mesh.rotateZ((index === 1 ? -1 : 1) * this.clock * 2.2);
        });
      }
      shot.trail += dt;
      if (shot.trail > 0.03) {
        shot.trail = 0;
        shot.emit(shot.pos, k);
      }
    }
  }
  /** Ohnivá koule / runa z rukou – stejné složení jako v enginu. */
  castShot(type, from, dir, size, emit) {
    const objs = [];
    if (type === "fireball") {
      const core = this.add(this.billboard(this.tex.soft, HEX.hot, 25));
      core.userData.baseOpacity = 1;
      core.scale.setScalar(size);
      const halo = this.add(this.billboard(this.tex.soft, HEX.crimson, 25));
      halo.userData.baseOpacity = 0.9;
      halo.scale.setScalar(size * 1.9);
      objs.push(core, halo);
    } else {
      const disc = this.add(this.billboard(this.tex.runes, HEX.crimson, 25));
      disc.userData.baseOpacity = 1;
      disc.scale.setScalar(size * 2.2);
      const inner = this.add(this.billboard(this.tex.runes, HEX.gold, 25));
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
      dir: dir.clone().normalize(),
      speed: size * (type === "rune" ? 12 : 17),
      age: 0,
      life: type === "rune" ? 0.72 : 0.5,
      size,
      objs,
      trail: 0,
      emit,
    });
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
  let fx = null;
  let fxFailed = false;
  let raf = 0;
  let disposed = false;
  let lastFrame = 0;
  let overrides = store();
  let state = { name: "", effect: "", shot: "" };
  let fired = new Set();
  let clipTime = -1;
  let clock = 0;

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
    fx?.clearShots();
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

  function fireEffect(effect, action, duration) {
    if (!fx) return;
    const t = action.time / Math.max(0.1, duration);
    const world = fx.world;
    const s = fx.height || Math.max(0.2, Math.abs(world.head.y - world.ground.y)) || 1;
    const groundScreen = projectPoint(world.ground);
    if (effect === "impact") {
      if (t < 0.42 || fired.has("impact")) return;
      fired.add("impact");
      fx.ripple(world.ground, s * 0.05, s * 0.8, 0.6, HEX.crimson, fx.tex.ring, 0.85, true);
      fx.ripple(world.ground, s * 0.03, s * 0.45, 0.45, HEX.gold, fx.tex.ring, 0.7, true);
      fx.ripple(world.ground, s * 0.15, s * 0.95, 0.8, HEX.ember, fx.tex.crack, 0.5, true);
      if (groundScreen) {
        layer.dust(groundScreen.x, groundScreen.y, 26, 1.05 * layer.scale);
      }
    } else if (effect === "epic") {
      if (t > 0.28 && !fired.has("epic1")) {
        fired.add("epic1");
        fx.ripple(world.ground, s * 0.08, s * 0.95, 0.75, HEX.rose, fx.tex.ring, 0.8, true);
      }
      if (t > 0.62 && !fired.has("epic2")) {
        fired.add("epic2");
        fx.ripple(world.ground, s * 0.12, s * 1.1, 0.85, HEX.gold, fx.tex.ring, 0.7, true);
        if (groundScreen) layer.dust(groundScreen.x, groundScreen.y, 22, 1.25 * layer.scale);
      }
    } else if (effect === "magic") {
      if (t > 0.22 && !fired.has("magic")) {
        fired.add("magic");
        fx.ripple(world.ground, s * 0.25, s * 0.9, 1.2, HEX.crimson, fx.tex.crack, 0.55, true);
      }
    } else if (effect === "death") {
      if (t > 0.3 && !fired.has("death")) {
        fired.add("death");
        const pelvis = projectPoint(world.pelvis);
        if (pelvis) {
          for (let i = 0; i < 24; i += 1) {
            layer.spark(pelvis.x + rand(-30, 30), pelvis.y + rand(-60, 20), {
              vx: rand(-16, 16), vy: rand(18, 60), gravity: -20, drag: 0.6,
              life: rand(0.9, 1.8), size: rand(1.4, 3), color: COLORS.dark, hot: COLORS.crimson,
            });
          }
        }
      }
    }
  }

  function fireShot(shot) {
    if (!fx) return;
    const world = fx.world;
    const hand = shot === "fireball" ? world.handR : world.handL;
    const s = fx.height || Math.max(0.2, Math.abs(world.head.y - world.ground.y)) || 1;
    const dir = hand.clone().sub(world.pelvis);
    dir.y *= 0.4;
    dir.y = Math.max(-0.05 * s, Math.min(0.18 * s, dir.y));
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
    fx.castShot(shot, hand, dir, s * 0.11, (position, k) => {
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
    clock += dt;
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
      } catch {
        fxFailed = true;
        fx = null;
        wrap.dataset.fxState = "2d";
      }
    }
    if (fx) {
      fx.anchors(scene.model);
      const headScreen = projectPoint(fx.world.head);
      const groundScreen = projectPoint(fx.world.ground);
      if (headScreen && groundScreen) {
        layer.scale = Math.max(0.55, Math.min(2.2, Math.abs(headScreen.y - groundScreen.y) / 240));
      }
      const duration = action.getClip?.().duration || 1;
      if (action.time < clipTime - 0.05) {
        fired = new Set();
        fx.clearShots();
      }
      clipTime = action.time;
      if (state.effect) fireEffect(state.effect, action, duration);
      if (state.shot && !action.paused && action.time >= duration * 0.45 && !fired.has("shot")) {
        fired.add("shot");
        fireShot(state.shot);
      }
      fx.update(dt, state.effect, state.shot);
      if (state.effect === "aura" && Math.random() < 0.55) {
        const rise = projectPoint(fx.world.ground);
        if (rise) layer.rise(rise.x + rand(-40, 40), rise.y, 1, { color: pick([COLORS.crimson, COLORS.ember]) });
      }
      if (state.effect === "magic" && Math.random() < 0.4) {
        const rise = projectPoint(fx.world.ground);
        if (rise) layer.rise(rise.x + rand(-50, 50), rise.y, 1, { color: pick([COLORS.rose, COLORS.gold]) });
      }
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
    fx?.dispose();
    fx = null;
    layer.dispose();
    controls.remove();
    wrap.dataset.fxState = "off";
    delete wrap.dataset.fxEffect;
    delete wrap.dataset.fxShot;
    delete wrap.dataset.fxClip;
  };
}
