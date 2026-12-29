// Seamless 8 s product loop: shake, pop, float, return. Everything is a pure function of time,
// so frame 0 equals frame LOOP and any frame can be rendered on its own with window.renderAt(seconds).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import lobster from "@fontsource/lobster/files/lobster-latin-400-normal.woff2";
import baloo from "@fontsource/baloo-2/files/baloo-2-latin-700-normal.woff2";

const LOOP = 8, KEYFRAME = 4.6, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const mix = (a, b, k) => a + (b - a) * k;
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

// Per 100 g, from Indian retail listings of Lay's Classic Salted. Check against the pack before publishing.
const BUBBLES = [
  { kind: "potato", name: "Potato", at: [0, 1.98, 0.25], r: 0.84 },
  { kind: "oil", name: "Vegetable oil", at: [-1.62, 1.1, 0.1], r: 0.7 },
  { kind: "salt", name: "Iodised salt", at: [1.62, 1.06, 0.1], r: 0.7 },
  { kind: "badge", text: ["553", "kcal", "Energy"], color: "#d3202a", at: [-1.56, 2.58, -0.1], r: 0.62 },
  { kind: "badge", text: ["35.1", "g", "Total fat"], color: "#c77700", at: [1.56, 2.54, -0.1], r: 0.62 },
  { kind: "badge", text: ["510", "mg", "Sodium"], color: "#1d5fa8", at: [0, 0.6, 0.35], r: 0.52 },
  { kind: "potato1", at: [-0.78, 3.1, -0.1], r: 0.27 },
  { kind: "oil1", at: [0.82, 0.42, 0.2], r: 0.24 },
  { kind: "salt1", at: [0.8, 3.08, 0], r: 0.24 },
  { kind: "none", at: [-0.86, 0.42, 0.2], r: 0.15 },
  { kind: "none", at: [2.36, 1.88, 0], r: 0.13 },
  { kind: "none", at: [-2.38, 1.92, 0], r: 0.11 },
];

function canvas(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  return c;
}
function texture(c, color = true) {
  const t = new THREE.CanvasTexture(c);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function blob(g, x, y, rx, ry, rot, wob = 0.05) {
  const p = rnd() * TAU, q = rnd() * TAU;
  g.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * TAU, k = 1 + wob * Math.sin(a * 2 + p) + wob * 0.6 * Math.sin(a * 3 + q);
    const px = Math.cos(a) * rx * k, py = Math.sin(a) * ry * k;
    g.lineTo(x + px * Math.cos(rot) - py * Math.sin(rot), y + px * Math.sin(rot) + py * Math.cos(rot));
  }
  g.closePath();
}

function packArt() {
  return canvas(2048, 1448, (g, W, H) => { // left half: front, right half: back
    const w = W / 2;
    const y = g.createLinearGradient(0, 0, 0, H);
    y.addColorStop(0, "#ffd21c"); y.addColorStop(0.55, "#ffc400"); y.addColorStop(1, "#f7a900");
    g.fillStyle = y; g.fillRect(0, 0, W, H);
    // Sun disc behind the wordmark
    const sun = g.createRadialGradient(w / 2, 520, 60, w / 2, 520, 400);
    sun.addColorStop(0, "#fff6b8"); sun.addColorStop(0.7, "#ffe04a"); sun.addColorStop(1, "#ffe04a00");
    g.fillStyle = sun; g.fillRect(0, 100, w, 860);
    // Ribbon
    g.save(); g.translate(w / 2, 520); g.rotate(-0.09);
    g.shadowColor = "#7a2b0066"; g.shadowBlur = 30; g.shadowOffsetY = 14;
    const red = g.createLinearGradient(0, -170, 0, 170);
    red.addColorStop(0, "#f0303a"); red.addColorStop(0.6, "#d3141f"); red.addColorStop(1, "#a50d17");
    g.fillStyle = red; g.beginPath();
    g.moveTo(-385, 20); g.bezierCurveTo(-330, -190, 250, -230, 385, -60);
    g.bezierCurveTo(400, 60, 300, 190, -60, 182); g.bezierCurveTo(-270, 176, -370, 110, -385, 20);
    g.fill(); g.shadowColor = "transparent";
    g.strokeStyle = "#fff"; g.lineWidth = 9; g.stroke();
    g.fillStyle = "#fff"; g.font = "248px Lobster"; g.textAlign = "center"; g.textBaseline = "middle";
    g.shadowColor = "#6d000a88"; g.shadowBlur = 8; g.shadowOffsetY = 7;
    g.fillText("Chips", 2, -2); g.restore();
    g.textAlign = "center"; g.fillStyle = "#a50d17"; g.font = "700 88px Baloo";
    g.fillText("Classic Salted", w / 2, 830);
    // Chips along the bottom of the front
    const chips = [[250, 1180, 170, 130, .4], [790, 1170, 175, 128, -.5], [520, 1200, 200, 150, .1], [365, 1060, 135, 98, -.35], [665, 1050, 140, 100, .4]];
    for (const [cx, cy, rx, ry, rot] of chips) {
      g.save(); g.shadowColor = "#8a4a0099"; g.shadowBlur = 26; g.shadowOffsetY = 12;
      blob(g, cx, cy, rx, ry, rot, 0.04);
      const f = g.createRadialGradient(cx - rx * .3, cy - ry * .4, 10, cx, cy, rx * 1.1);
      f.addColorStop(0, "#fff0a6"); f.addColorStop(0.6, "#fbd565"); f.addColorStop(0.92, "#e9a935"); f.addColorStop(1, "#c67f1c");
      g.fillStyle = f; g.fill(); g.shadowColor = "transparent"; g.clip();
      for (let i = 0; i < 46; i++) { g.fillStyle = i % 3 ? "#fff8cf66" : "#c987264d"; blob(g, cx + (rnd() - .5) * rx * 1.9, cy + (rnd() - .5) * ry * 1.9, 4 + rnd() * 11, 3 + rnd() * 8, rnd() * 3); g.fill(); }
      g.restore();
    }
  });
}
function packBump() {
  return canvas(2048, 1448, (g, W, H) => {
    g.fillStyle = "#808080"; g.fillRect(0, 0, W, H);
    for (const y of [0, H - 78]) for (let x = 0; x < W; x += 16) {
      const s = g.createLinearGradient(x, 0, x + 16, 0);
      s.addColorStop(0, "#333"); s.addColorStop(.5, "#ddd"); s.addColorStop(1, "#333");
      g.fillStyle = s; g.fillRect(x, y, 16, 78);
    }
  });
}

// ---- Packet: a lens-shaped tube whose top seal can open ----
const NU = 72, NV = 110, BW = 1.12, BH = 1.55;
const packGeo = new THREE.BufferGeometry();
{
  const uv = [], idx = [], row = 2 * (NU + 1);
  for (let j = 0; j <= NV; j++) for (let s = 0; s < 2; s++) for (let i = 0; i <= NU; i++) uv.push(i / NU / 2 + (s ? 0.5 : 0), j / NV);
  for (let j = 0; j < NV; j++) for (let s = 0; s < 2; s++) for (let i = 0; i < NU; i++) {
    const a = j * row + s * (NU + 1) + i, b = a + 1, c = a + row, d = c + 1;
    if (s) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  packGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(uv.length / 2 * 3), 3));
  packGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  packGeo.setIndex(idx);
}
function shapePack(open, puff, wobble, t) {
  const p = packGeo.attributes.position; let n = 0;
  for (let j = 0; j <= NV; j++) {
    const v = j / NV, y0 = (v * 2 - 1) * BH;
    const low = smooth(0.05, 0.34, v), high = smooth(0.05, 0.34, 1 - v), body = Math.pow(low * high, 0.62);
    const mouth = open * smooth(0.5, 1, v);
    for (let s = 0; s < 2; s++) for (let i = 0; i <= NU; i++) {
      const u = (i / NU) * 2 - 1, round = Math.sqrt(Math.max(0, 1 - u * u)), side = s ? -1 : 1;
      let h = 0.47 * puff * body * Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.6), 0.72);
      // Creases that fan out from the two seals, and soft dents in the film
      const near0 = Math.exp(-Math.max(0, v - .05) * 9), near1 = Math.exp(-Math.max(0, .95 - v) * 9) * (1 - open * .6);
      const crease = Math.sin(u * 17 + 1.3 * Math.sin(u * 5 + s * 2)) * .6 + Math.sin(u * 31 + s * 3) * .4;
      h += crease * 0.036 * (near0 * smooth(.05, .12, v) + near1 * smooth(.05, .12, 1 - v)) * round;
      h += 0.016 * Math.sin(u * 6 + v * 11 + s * 2) * Math.sin(v * 17 - u * 4) * body * round;
      h += wobble * 0.05 * Math.sin(v * 9 + u * 4 * side + t * 41) * body * round;
      h = mix(h, Math.max(h, 0) * .35 + 0.5 * round, mouth);
      const pinch = 1 - 0.07 * body * puff - 0.13 * mouth;
      const zig = (j === NV || j === 0 ? 1 : 0) * (i % 2 ? 0.014 : -0.014);
      const curl = mouth * mouth * round * (s ? 0.02 : 0.2);
      p.setXYZ(n++, u * BW * pinch, y0 + zig - curl, side * (Math.max(h, 0) + .014) + (s ? 0 : curl * .55));
    }
  }
  p.needsUpdate = true;
  packGeo.computeVertexNormals();
}

// ---- Things inside the bubbles. They stay opaque so the glass can refract them. ----
function sliceMesh(r) {
  const face = texture(canvas(512, 512, (g) => {
    const f = g.createRadialGradient(256, 256, 20, 256, 256, 256);
    f.addColorStop(0, "#fff3bd"); f.addColorStop(.72, "#fbe493"); f.addColorStop(.86, "#f3d273"); f.addColorStop(.9, "#fae08c"); f.addColorStop(1, "#eec566");
    g.fillStyle = f; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 190; i++) { const a = rnd() * TAU, d = 225 * Math.sqrt(rnd()); g.fillStyle = i % 2 ? "#ffffff55" : "#dcb24c38"; blob(g, 256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 3 + rnd() * 9, 2 + rnd() * 4, a); g.fill(); }
  }));
  const shape = new THREE.Shape(), p = rnd() * TAU;
  for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU, k = r * (1 + .035 * Math.sin(2 * a + p) + .02 * Math.sin(3 * a)); shape[i ? "lineTo" : "moveTo"](Math.cos(a) * k * 1.08, Math.sin(a) * k * .92); }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: r * .07, bevelEnabled: true, bevelSize: r * .025, bevelThickness: r * .025, bevelSegments: 3, curveSegments: 1 });
  geo.center();
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    uv.setXY(i, x / r / 2.25 + .5, y / r / 2.25 + .5);
    pos.setZ(i, pos.getZ(i) + (x * x - y * y) / r * .13);
  }
  geo.computeVertexNormals();
  const nor = geo.attributes.normal; // smooth the two faces, keep the cut edge crisp
  for (let i = 0; i < pos.count; i++) if (Math.abs(nor.getZ(i)) > .8) {
    const n = new THREE.Vector3(-pos.getX(i) / r * .26, pos.getY(i) / r * .26, 1).normalize().multiplyScalar(Math.sign(nor.getZ(i)));
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return new THREE.Mesh(geo, [
    new THREE.MeshPhysicalMaterial({ map: face, roughness: .38, clearcoat: .5, clearcoatRoughness: .25 }),
    new THREE.MeshPhysicalMaterial({ color: "#a8702c", roughness: .7 }),
  ]);
}
const oilMat = new THREE.MeshPhysicalMaterial({ color: "#ffae00", emissive: "#d97800", emissiveIntensity: .42, roughness: .04, clearcoat: 1, envMapIntensity: 1.5 });
function dropMesh(r, tear) {
  if (!tear) return new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), oilMat);
  const pts = [];
  for (let i = 0; i <= 44; i++) { const a = (i / 44) * Math.PI; pts.push(new THREE.Vector2(Math.max(0, r * Math.sin(a) * Math.pow(Math.sin(a / 2), 1.35) * 1.12), r * 1.35 * Math.cos(a))); }
  return new THREE.Mesh(new THREE.LatheGeometry(pts.reverse(), 48), oilMat);
}
const saltMat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", emissive: "#cfe2f2", emissiveIntensity: .22, roughness: .16, clearcoat: 1, flatShading: false });
const saltMesh = (s) => new THREE.Mesh(new RoundedBoxGeometry(s, s, s, 3, s * .1), saltMat);

function contents(b) {
  const g = new THREE.Group(), r = b.r;
  const add = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x * r, y * r, z * r); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  if (b.kind === "potato") {
    add(sliceMesh(r * .4), -.2, .3, -.12, -.25, .45, .3);
    add(sliceMesh(r * .4), .27, .13, .1, -.35, -.5, -.4);
    add(sliceMesh(r * .36), -.12, -.14, .3, -.5, .2, .1);
  } else if (b.kind === "oil") {
    add(dropMesh(r * .3, true), -.06, .16, .1);
    add(dropMesh(r * .16), .38, .3, 0); add(dropMesh(r * .11), .36, -.06, .25);
    add(dropMesh(r * .13), -.42, .02, .1); add(dropMesh(r * .07), -.34, .42, .1);
  } else if (b.kind === "salt") {
    const spots = [[-.24, .12, .1, .27], [.14, .28, 0, .25], [.24, -.04, .22, .22], [-.02, -.1, .3, .17], [-.34, .42, 0, .14], [.44, .4, 0, .12], [-.46, -.1, 0, .13], [0, .55, 0, .1]];
    for (const [x, y, z, s] of spots) add(saltMesh(s * r), x, y, z, rnd() * 3, rnd() * 3, rnd() * 3);
  } else if (b.kind === "potato1") add(sliceMesh(r * .58), 0, 0, 0, -.4, .4, .2);
  else if (b.kind === "oil1") add(dropMesh(r * .4, true), 0, .04, 0);
  else if (b.kind === "salt1") add(saltMesh(r * .62), 0, 0, 0, .6, .7, .1);
  return g;
}
function badgeMesh(b) {
  const g = new THREE.Group(), R = b.r * .74;
  const face = texture(canvas(768, 768, (c) => {
    c.fillStyle = "#fffaf0"; c.fillRect(0, 0, 768, 768);
    c.strokeStyle = b.color; c.lineWidth = 34; c.beginPath(); c.arc(384, 384, 340, 0, TAU); c.stroke();
    c.textAlign = "center"; c.fillStyle = b.color; c.font = "700 100px Baloo"; c.fillText(b.text[2], 384, 218);
    c.fillStyle = "#2a1a0c"; c.font = "700 250px Baloo"; c.fillText(b.text[0], 384, 452);
    c.font = "700 112px Baloo"; c.fillText(b.text[1], 384, 556);
    c.fillStyle = "#6a5540"; c.font = "700 66px Baloo"; c.fillText("per 100 g", 384, 640);
  }));
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(R, R, .05, 72), new THREE.MeshPhysicalMaterial({ color: b.color, roughness: .3, clearcoat: 1 }));
  rim.rotation.x = Math.PI / 2;
  const front = new THREE.Mesh(new THREE.CircleGeometry(R, 72), new THREE.MeshBasicMaterial({ map: face, transparent: true, depthWrite: false, toneMapped: false }));
  front.position.z = .03; front.renderOrder = 2; // after the glass, so the numbers stay sharp
  g.add(rim, front);
  return g;
}
function nameTag(b) {
  const c = canvas(768, 176, (g) => {
    g.font = "700 104px Baloo"; g.textAlign = "center"; g.textBaseline = "middle";
    const w = g.measureText(b.name).width + 90;
    g.fillStyle = "#fffaf0"; g.beginPath(); g.roundRect(384 - w / 2, 14, w, 148, 74); g.fill();
    g.fillStyle = "#4a2b08"; g.fillText(b.name, 384, 96);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 1.06 * 176 / 768), new THREE.MeshBasicMaterial({ map: texture(c), transparent: true, depthWrite: false, toneMapped: false }));
  m.position.set(0, -b.r * .6, b.r * .84); m.renderOrder = 5;
  return m;
}

// Bright edge and window-shaped highlights. Drawn after the glass, so bubbles behind bubbles still show.
const shellMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `varying vec3 n; varying vec3 e; void main(){ vec4 p = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); e = normalize(-p.xyz); gl_Position = projectionMatrix*p; }`,
  // Colours here are already display values: converting premultiplied colour would bleach the rim.
  fragmentShader: `varying vec3 n; varying vec3 e;
    float box(vec2 p, vec2 c, vec2 s, float f){ vec2 d = smoothstep(s+f, s-f, abs(p-c)); return d.x*d.y; }
    void main(){ vec3 N = normalize(n); float k = 1.-clamp(dot(N,normalize(e)),0.,1.);
      float edge = pow(k,3.2), line = smoothstep(.72,.98,k);
      vec2 q = mat2(.88,-.47,.47,.88)*N.xy;
      float hi = box(q, vec2(-.06,.74), vec2(.27,.085), .035)*.9;
      float lo = smoothstep(.12,0.,abs(length(N.xy)-.86))*smoothstep(.55,.95,dot(normalize(N.xy+1e-4),normalize(vec2(.6,-.8))))*.55;
      vec3 warm = mix(vec3(1.,.86,.6), vec3(.86,.46,.12), clamp(-N.y*.7+.4,0.,1.));
      float inner = smoothstep(.45,.7,k)*smoothstep(.93,.74,k);
      float a = edge*.3 + line*.42;
      gl_FragColor = vec4(warm*a + vec3(1.,.985,.95)*(hi+lo+inner*.2), clamp(a+hi+lo*.8+inner*.16,0.,1.));
    }`,
});
const glassMat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 1, roughness: 0, ior: 1.14, thickness: .55, attenuationColor: new THREE.Color("#ffdf9e"), attenuationDistance: 3.4, envMapIntensity: .3, depthWrite: false });

function studio(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(.62, .54, .45), side: THREE.BackSide })));
  const panel = (w, h, x, y, z, k, c = "#fff8ec") => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  panel(7, 9, -9, 6, 7, 7); panel(3, 12, 10, 1, 5, 5); panel(10, 4, 0, 12, 2, 5); panel(8, 3, 0, -11, 5, 1.2, "#ffc56b");
  const pm = new THREE.PMREMGenerator(renderer), map = pm.fromScene(s, .02).texture;
  pm.dispose();
  return map;
}

async function main() {
  for (const [name, src] of [["Lobster", lobster], ["Baloo", baloo]]) document.fonts.add(await new FontFace(name, `url(${src})`, name === "Baloo" ? { weight: "700" } : {}).load());

  const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector("canvas"), antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 1, 60);
  scene.environment = studio(renderer);
  scene.environmentIntensity = .78;

  const key = new THREE.DirectionalLight("#fff1dc", 2.1);
  key.position.set(-4, 6.5, 9); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 9; key.shadow.blurSamples = 20; key.shadow.bias = -.0006; key.shadow.normalBias = .03;
  Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 2, far: 22 });
  scene.add(key);

  // The backdrop doubles as the flat-lay table.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ toneMapped: false, map: texture(canvas(1024, 1024, (g) => {
    g.fillStyle = "#f3cf9a"; g.fillRect(0, 0, 1024, 1024);
    const f = g.createRadialGradient(500, 480, 0, 512, 512, 190);
    f.addColorStop(0, "#fff3dc"); f.addColorStop(.45, "#fde6c1"); f.addColorStop(1, "#f3cf9a");
    g.fillStyle = f; g.fillRect(0, 0, 1024, 1024);
  })) }));
  wall.position.z = -1;
  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: "#7a3d08", opacity: .3 }));
  catcher.position.z = -.99; catcher.receiveShadow = true;
  scene.add(wall, catcher);

  const pack = new THREE.Group(), art = texture(packArt()), bump = texture(packBump(), false);
  const outside = new THREE.Mesh(packGeo, new THREE.MeshPhysicalMaterial({ map: art, bumpMap: bump, bumpScale: 2.2, roughness: .3, metalness: .12, clearcoat: .7, clearcoatRoughness: .18 }));
  const inside = new THREE.Mesh(packGeo, new THREE.MeshStandardMaterial({ color: "#f1ebe0", metalness: .7, roughness: .3, envMapIntensity: 1.5, side: THREE.BackSide }));
  outside.castShadow = true; outside.frustumCulled = inside.frustumCulled = false;
  pack.add(outside, inside); scene.add(pack);

  const softShadow = texture(canvas(256, 256, (g) => {
    const f = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    f.addColorStop(0, "rgba(255,214,130,.55)"); f.addColorStop(.3, "rgba(214,140,50,.22)"); f.addColorStop(.62, "rgba(140,72,14,.26)"); f.addColorStop(1, "rgba(140,72,14,0)");
    g.fillStyle = f; g.fillRect(0, 0, 256, 256);
  }));
  const ball = new THREE.SphereGeometry(1, 72, 48);
  const bubbles = BUBBLES.map((b, i) => {
    const g = new THREE.Group(), item = b.kind === "badge" ? badgeMesh(b) : contents(b);
    const glass = new THREE.Mesh(ball, glassMat), shell = new THREE.Mesh(ball, shellMat);
    glass.scale.setScalar(b.r); shell.scale.setScalar(b.r * 1.002); shell.renderOrder = 3;
    g.add(item, glass, shell);
    if (b.name) g.add(nameTag(b));
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softShadow, transparent: true, depthWrite: false, toneMapped: false }));
    shadow.renderOrder = -1;
    scene.add(g, shadow);
    return { ...b, g, item, shadow, i, delay: [.05, .26, .42, .6, .72, 1, .82, .9, .86, .15, .5, .34][i], phase: rnd() * TAU };
  });

  // A pinch of salt thrown out by the pop
  const grains = Array.from({ length: 34 }, () => { const m = saltMesh(.028 + rnd() * .034); scene.add(m); return { m, vx: (rnd() - .5) * 3.6, vy: 3 + rnd() * 2.6, vz: rnd() * 1.2, s: rnd() * 6 }; });

  const POP = 2.15, BACK = 5.7, SEAL = 7.5;
  const mouth = new THREE.Vector3(), a = new THREE.Vector3(), c = new THREE.Vector3(), end = new THREE.Vector3();
  function pose(time) {
    const t = ((time % LOOP) + LOOP) % LOOP, w = (t / LOOP) * TAU;
    const shake = smooth(.35, 1.7, t) ** 1.4 * (1 - smooth(POP, POP + .4, t)) + .22 * smooth(SEAL - .35, SEAL - .1, t) * (1 - smooth(SEAL, LOOP - .1, t));
    const since = t - POP, ring = since > 0 ? Math.exp(-since * 4.5) * Math.cos(since * 19) * smooth(0, .05, since) : 0;
    const open = clamp(smooth(POP - .04, POP + .2, t) * (1 + .16 * ring) * (1 - smooth(SEAL - .45, SEAL + .1, t)), 0, 1.15);
    const puff = 1 + .17 * smooth(1.1, POP, t) * (1 - smooth(POP, POP + .14, t)) - .1 * open;
    shapePack(open, puff, shake, t);
    pack.position.set(shake * (.1 * Math.sin(t * 43) + .04 * Math.sin(t * 71)), -1.72 + shake * .07 * Math.sin(t * 57 + 1) + .025 * Math.sin(w) - .1 * ring, .05);
    pack.rotation.set(.1 + .17 * open + shake * .05 * Math.sin(t * 49), .05 * Math.sin(w) + shake * .12 * Math.sin(t * 37 + 2), -.035 + shake * (.115 * Math.sin(t * 40 + .6) + .03 * Math.sin(t * 67)));
    // Centre stage while closed; the pop kicks the packet down to make room
    const low = smooth(POP - .02, POP + .5, t) * (1 - smooth(6.9, 7.85, t)), size = mix(1.28, 1, low);
    pack.position.y += mix(1.62, 0, low);
    const stretch = 1 + .05 * ring;
    pack.scale.set(size / Math.sqrt(stretch), size * stretch, size);
    pack.updateMatrixWorld();
    mouth.set(0, BH * .92, 0).applyMatrix4(pack.matrixWorld);
    a.set(0, BH * .1, 0).applyMatrix4(pack.matrixWorld);

    for (const b of bubbles) {
      const o = clamp((t - POP - .03 - b.delay) / 1.25), r = clamp((t - BACK - (1 - b.delay) * .62) / .95);
      const go = (1 - (1 - o) ** 3) * (1 - r * r * (3 - 2 * r)); // out quickly, home gently
      const live = go > .001;
      b.g.visible = b.shadow.visible = live;
      if (!live) continue;
      end.set(b.at[0] + .05 * Math.sin(w + b.phase), b.at[1] + .075 * Math.sin(2 * w + b.phase), b.at[2] + .05 * Math.cos(w + b.phase));
      c.set(mouth.x + b.at[0] * .12, mix(mouth.y, b.at[1], .55), mouth.z + .15);
      const q = 1 - go; // cubic path: inside the packet, up through the mouth, then out to its place
      b.g.position.set(0, 0, 0).addScaledVector(a, q ** 3).addScaledVector(mouth, 3 * q * q * go).addScaledVector(c, 3 * q * go * go).addScaledVector(end, go ** 3);
      const grow = mix(.16, 1, smooth(.22, .95, go)), jelly = .07 * Math.sin((t - POP - b.delay) * 11) * Math.exp(-Math.max(0, t - POP - b.delay) * 1.7);
      b.g.scale.set(grow * (1 - jelly), grow * (1 + jelly), grow);
      if (b.kind === "badge") b.item.rotation.set(.05 * Math.sin(w + b.phase), .2 * Math.sin(w * 2 + b.phase) + (1 - go) * 1.1, 0);
      else b.item.rotation.set(.16 * Math.sin(w + b.phase), .4 * Math.sin(w + b.phase) + (1 - go) * 3, .1 * Math.sin(2 * w + b.phase));
      b.shadow.position.set(b.g.position.x + .42, b.g.position.y - .62, -.97 + b.i * .001);
      b.shadow.scale.setScalar(b.r * grow * 2.7);
      b.shadow.material.opacity = smooth(.35, .9, go) * .62;
    }
    for (const g of grains) {
      const life = since / 1.15;
      g.m.visible = life > 0 && life < 1;
      if (!g.m.visible) continue;
      g.m.position.set(mouth.x + g.vx * since, mouth.y - .1 + g.vy * since - 3.1 * since * since, mouth.z + g.vz * since);
      g.m.rotation.set(g.s + since * 7, g.s * 2 + since * 5, 0);
      g.m.scale.setScalar(1 - smooth(.6, 1, life));
    }
  }
  function fit(w = innerWidth, h = innerHeight, ratio = Math.min(devicePixelRatio, 2)) {
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = Math.tan(THREE.MathUtils.degToRad(12));
    camera.position.set(0, .02, Math.max(3.62 / half, 2.78 / half / camera.aspect));
    camera.updateProjectionMatrix();
  }
  const renderAt = (t) => { pose(t); renderer.render(scene, camera); };
  fit();
  Object.assign(window, { renderAt, fitTo: fit, LOOP, KEYFRAME });
  renderAt(KEYFRAME);
  document.documentElement.dataset.ready = "1";

  if (new URLSearchParams(location.search).has("still")) return;
  addEventListener("resize", () => { fit(); if (still.matches) renderAt(KEYFRAME); });
  const still = matchMedia("(prefers-reduced-motion: reduce)"); // these viewers get the keyframe
  renderer.setAnimationLoop((ms) => { if (!still.matches) renderAt(ms / 1000); });
}
void main();
