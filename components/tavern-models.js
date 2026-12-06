import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const unitBox = new T.BoxGeometry(1, 1, 1),
  unitBall = new T.SphereGeometry(1, 14, 10);
const rockShape = new T.IcosahedronGeometry(1, 0);
const tubes = new Map(),
  rounded = new Map();
const up = new T.Vector3(0, 1, 0);
export const heroNames = ["aldric", "lyra", "brom", "selene"];
export const mapNames = ["valbrume", "gue", "cercle"];
export const angles = [
  0,
  -Math.PI / 2,
  Math.PI,
  Math.PI / 2,
  Math.PI / 4,
  -Math.PI / 4,
  (3 * Math.PI) / 4,
  (-3 * Math.PI) / 4,
];
export const ids = ["journal", "maps", "dice"];
export const deskZ = (i) => (i >= 4 ? 446 : i % 2 ? 347 : 286);
export function mesh(parent, geo, mat, x, y, z, w = 1, h = 1, d = 1) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function box(p, m, x, y, z, w, h, d) {
  return mesh(p, unitBox, m, x, y, z, w, h, d);
}
function soft(p, m, x, y, z, w, h, d, r = 2) {
  const key = [w, h, d, r].join("/");
  if (!rounded.has(key))
    rounded.set(
      key,
      new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d, r * 2) / 2),
    );
  return mesh(p, rounded.get(key), m, x, y, z);
}
function ball(p, m, x, y, z, w, h, d) {
  return mesh(p, unitBall, m, x, y, z, w, h, d);
}
function cyl(p, m, x, y, z, a, b, h, n = 12) {
  const key = [a, b, h, n].join("/");
  if (!tubes.has(key)) tubes.set(key, new T.CylinderGeometry(a, b, h, n));
  return mesh(p, tubes.get(key), m, x, y, z);
}
function bar(p, m, a, b, w, d = w) {
  const v = new T.Vector3(...a),
    end = new T.Vector3(...b),
    mid = end.clone().add(v).multiplyScalar(0.5);
  const beam = box(p, m, mid.x, mid.y, mid.z, w, v.distanceTo(end), d);
  beam.quaternion.setFromUnitVectors(up, end.sub(v).normalize());
  return beam;
}
function torus(p, m, x, y, z, r, thick) {
  const ring = mesh(p, new T.TorusGeometry(r, thick, 6, 24), m, x, y, z);
  return ring;
}
function group(p, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
}
export function batch(g) {
  g.updateWorldMatrix(true, true);
  const inverse = g.matrixWorld.clone().invert(),
    buckets = new Map();
  g.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const k = o.geometry.uuid + o.material.uuid;
    if (!buckets.has(k)) buckets.set(k, []);
    buckets.get(k).push(o);
  });
  for (const ms of buckets.values()) {
    const out = new T.InstancedMesh(ms[0].geometry, ms[0].material, ms.length);
    ms.forEach((m, i) => {
      out.setMatrixAt(
        i,
        new T.Matrix4().multiplyMatrices(inverse, m.matrixWorld),
      );
      m.removeFromParent();
    });
    out.castShadow = true;
    out.receiveShadow = true;
    out.computeBoundingSphere();
    g.add(out);
  }
  return g;
}
export function palette(refresh) {
  const loader = new T.TextureLoader(),
    cache = new Map();
  function texture(file) {
    if (cache.has(file)) return cache.get(file);
    const t = loader.load("./art/" + file + ".webp", refresh);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    cache.set(file, t);
    return t;
  }
  const m = (color, extras = {}) =>
    new T.MeshStandardMaterial({ color, roughness: 0.83, ...extras });
  const walnut = texture("noyer");
  return {
    wood: m("#ae8971", { map: walnut }),
    board: m("#aec1bb", { map: walnut }),
    dark: m("#60402d", { map: walnut }),
    oak: m("#855939"),
    iron: m("#33383a", { metalness: 0.52, roughness: 0.48 }),
    brass: m("#b38848", { metalness: 0.52, roughness: 0.43 }),
    gold: m("#dab570", { metalness: 0.38, roughness: 0.44 }),
    stone: [
      "#655d53",
      "#756c5c",
      "#817464",
      "#5b5950",
      "#8e8067",
      "#71695e",
    ].map((c) =>
      m(c, {
        map: texture("calcaire"),
        bumpMap: texture("calcaire"),
        bumpScale: 1.6,
      }),
    ),
    mortar: m("#4d4942"),
    plaster: m("#917b61"),
    slate: m("#384647"),
    paper: m("#ead9af"),
    lines: m("#876c4d"),
    garnet: m("#652c31", {
      bumpMap: texture("calcaire"),
      bumpScale: 0.38,
      roughness: 0.71,
    }),
    felt: m("#24483d", { bumpMap: texture("calcaire"), bumpScale: 0.12 }),
    leather: m("#583d30"),
    moss: m("#677747"),
    pine: ["#304d3c", "#426648", "#54734c"].map((c) =>
      m(c, { flatShading: true }),
    ),
    flair: ["#6d3540", "#405e51", "#91663c", "#61506f"].map((c) =>
      m(c, {
        map: texture("calcaire"),
        bumpMap: texture("calcaire"),
        bumpScale: 1.6,
      }),
    ),
    blue: new T.MeshBasicMaterial({ map: glassTexture() }),
    shadow: m("#261f1b"),
    wax: m("#efd6a4"),
    flame: m("#ffcf71", { emissive: "#ff9d37", emissiveIntensity: 2.4 }),
    ember: m("#ab4d27", { emissive: "#f36e29", emissiveIntensity: 1 }),
    maps: mapNames.map((n) => m("#fff4d8", { map: texture(n) })),
  };
}
function candle(p, M, x, y, z, height = 27) {
  cyl(p, M.brass, x, y + 2, z, 7, 9, 4);
  cyl(p, M.wax, x, y + height / 2 + 3, z, 4.2, 5, height, 12);
  for (let i = 0; i < 3; i++) {
    const a = i * 2.35;
    ball(
      p,
      M.wax,
      x + 4 * Math.cos(a),
      y + height - 2 - i * 1.3,
      z + 4 * Math.sin(a),
      1.25,
      4 + i,
      1.25,
    );
  }
  ball(p, M.flame, x, y + height + 8, z, 2.1, 5, 2.1);
}
function book(p, M, x, y, z, w, d, cover) {
  soft(p, cover, x, y + 2, z, w, 4, d, 1.5);
  soft(p, M.paper, x, y + 6, z, w - 4, 6, d - 4, 1);
  soft(p, cover, x, y + 10, z, w, 3, d, 1);
  box(p, cover, x - w / 2 + 2, y + 5.5, z, 4, 10, d);
}
export function makeProp(id, M) {
  const g = new T.Group();
  if (id === "journal") {
    book(g, M, 0, 0, 0, 119, 112, M.garnet);
    [43, -43].forEach((z) => box(g, M.brass, 0, 12, z, 114, 1.8, 2));
    [-49, 49].forEach((x) =>
      [-47, 47].forEach((z) => {
        const b = box(g, M.gold, x, 12, z, 10, 1.8, 10);
        b.rotation.y = 0.78;
      }),
    );
    const med = torus(g, M.gold, 0, 13, 0, 19, 1.8);
    med.rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const b = box(
        g,
        M.brass,
        Math.sin(a) * 8,
        13,
        Math.cos(a) * 8,
        1.4,
        1.6,
        18,
      );
      b.rotation.y = a;
    }
    box(g, M.leather, 45, 12, 0, 9, 2, 105);
    box(g, M.brass, 45, 14, 0, 13, 3, 14);
  } else if (id === "dice") {
    soft(g, M.dark, 0, 2, 0, 145, 5, 111, 3);
    soft(g, M.felt, 0, 5, 0, 137, 3, 103, 2);
    for (const s of [-1, 1]) {
      soft(g, M.wood, 0, 10, s * 53, 146, 17, 7, 2);
      soft(g, M.wood, s * 70, 10, 0, 7, 17, 106, 2);
      box(g, M.brass, 0, 19, s * 53, 143, 1, 1.7);
      box(g, M.brass, s * 70, 19, 0, 1.7, 1, 103);
      [-1, 1].forEach((t) => ball(g, M.brass, s * 70, 19, t * 53, 3, 1.4, 3));
    }
  } else {
    for (let n = 0; n < 3; n++) {
      const stack = group(g, (n - 1) * 10, n * 2, 0);
      stack.rotation.y = (n - 1) * 0.12;
      box(stack, M.paper, 0, 1, 0, 79, 2, 93);
      const card = mesh(
        stack,
        new T.PlaneGeometry(72, 85),
        M.maps[n],
        0,
        2.2,
        0,
      );
      card.rotation.x = -Math.PI / 2;
    }
    const scroll = cyl(g, M.paper, -46, 7, 4, 6, 6, 100);
    scroll.rotation.x = Math.PI / 2;
    for (const z of [-19, 27]) {
      const tie = cyl(g, M.garnet, -46, 7, z, 6.6, 6.6, 4);
      tie.rotation.x = Math.PI / 2;
    }
  }
  return batch(g);
}
function chair(p, M, i) {
  const g = group(p);
  g.rotation.y = angles[i];
  const z = i >= 4 ? 662 : i % 2 ? 562 : 516;
  soft(g, M.wood, 0, -58, z, 125, 13, 100);
  soft(g, M.flair[i % 4], 0, -47, z, 109, 14, 89, 6);
  for (const x of [-53, 53])
    for (const d of [-38, 38]) {
      const tall = d > 0;
      box(g, M.dark, x, tall ? 48 : -95, z + d, 11, tall ? 367 : 89, 11);
      if (tall) {
        ball(g, M.brass, x, 238, z + d, 9, 12, 9);
        box(g, M.brass, x, 207, z + d, 13, 4, 13);
      }
    }
  soft(g, M.dark, 0, 127, z + 39, 109, 175, 10, 4);
  soft(g, M.flair[i % 4], 0, 126, z + 31, 91, 150, 9, 6);
  for (const s of [-1, 1]) {
    box(g, M.wood, s * 63, 5, z - 5, 12, 10, 89);
    box(g, M.dark, s * 60, -17, z - 35, 8, 55, 8);
  }
}
function fireplace(wall, M) {
  const x = 0,
    z = 29;
  box(wall, M.shadow, x, 49, z + 4, 245, 195, 22);
  for (let s of [-1, 1])
    for (let i = 0; i < 4; i++)
      soft(
        wall,
        M.stone[(i + 2) % 6],
        s * 130,
        -95 + i * 49,
        z + 20,
        49,
        46,
        74,
        3,
      );
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.5) * Math.PI) / 9,
      b = soft(
        wall,
        M.stone[(i + 1) % 6],
        Math.cos(a) * 129,
        65 + Math.sin(a) * 96,
        z + 20,
        53,
        43,
        73,
        3,
      );
    b.rotation.z = a - Math.PI / 2;
  }
  box(wall, M.wood, x, 196, z + 15, 358, 25, 100);
  box(wall, M.stone[1], 0, -117, z + 47, 358, 24, 124);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.38,
      X = Math.cos(a) * 56,
      Z = z + 40 + Math.sin(a) * 18;
    const log = cyl(wall, M.dark, X, -88, Z, 10, 12, 85);
    log.rotation.z = 1.1;
    log.rotation.x = a;
    ball(wall, M.ember, X, -76, Z, 19, 13, 16);
    const f = ball(
      wall,
      M.flame,
      X,
      -53 + (i % 3) * 7,
      Z,
      8 + (i % 6),
      25 + (i % 4) * 7,
      8,
    );
    f.rotation.z = Math.sin(a) * 0.23;
  }
  const shield = new T.Shape();
  shield.moveTo(-44, 40);
  shield.lineTo(44, 40);
  shield.lineTo(40, -13);
  shield.quadraticCurveTo(35, -42, 0, -62);
  shield.quadraticCurveTo(-35, -42, -40, -13);
  shield.closePath();
  mesh(
    wall,
    new T.ExtrudeGeometry(shield, {
      depth: 6,
      bevelEnabled: true,
      bevelThickness: 2,
      bevelSize: 2,
      bevelSegments: 1,
    }),
    M.garnet,
    0,
    292,
    35,
  );
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    bar(
      wall,
      M.gold,
      [0, 287, 45],
      [
        Math.sin(a) * (k % 2 ? 16 : 27),
        287 + Math.cos(a) * (k % 2 ? 16 : 27),
        45,
      ],
      3,
    );
  }
}
function glassTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 192;
  const g = c.getContext("2d");
  g.fillStyle = "#516966";
  g.fillRect(0, 0, 128, 192);
  const glass = [
    "#35616c",
    "#3a6374",
    "#3d7180",
    "#547a7f",
    "#526d80",
    "#4d817c",
  ];
  for (let row = -1; row <= 12; row++)
    for (let col = -1; col <= 7; col++) {
      const x = col * 24 + (row % 2) * 12,
        y = row * 16;
      g.fillStyle =
        glass[Math.abs(row * 31 + col * 13 + row * col) % glass.length];
      g.beginPath();
      g.moveTo(x, y - 16);
      g.lineTo(x + 12, y);
      g.lineTo(x, y + 16);
      g.lineTo(x - 12, y);
      g.closePath();
      g.fill();
      g.strokeStyle = "#303c40";
      g.lineWidth = 1.6;
      g.stroke();
    }
  const fade = g.createLinearGradient(0, 0, 0, 192);
  fade.addColorStop(0, "#c7e1dc55");
  fade.addColorStop(0.7, "#35535916");
  fade.addColorStop(1, "#172e5066");
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 192);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function windowArch(wall, M, x) {
  const g = group(wall, x, 55, 17),
    s = new T.Shape();
  s.moveTo(-64, 0);
  s.lineTo(64, 0);
  s.lineTo(64, 113);
  s.quadraticCurveTo(58, 161, 0, 184);
  s.quadraticCurveTo(-58, 161, -64, 113);
  s.closePath();
  const pane = new T.ShapeGeometry(s, 12),
    points = pane.attributes.position;
  for (let i = 0; i < points.count; i++)
    pane.attributes.uv.setXY(
      i,
      (points.getX(i) + 64) / 128,
      points.getY(i) / 184,
    );
  mesh(g, pane, M.blue, 0, 0, 4);
  for (const d of [-1, 1]) {
    box(g, M.stone[1], d * 72, 55, 2, 12, 132, 22);
    for (let j = 0; j < 5; j++) {
      const a = ((j + 0.5) * Math.PI) / 10;
      let v = soft(
        g,
        M.stone[(j + 3) % 6],
        d * 71 * Math.cos(a),
        113 + Math.sin(a) * 75,
        4,
        24,
        15,
        20,
        1.5,
      );
      v.rotation.z = -d * a;
    }
  }
  for (const X of [-32, 0, 32])
    box(g, M.iron, X, X === 0 ? 90 : 80, 9, 4, X === 0 ? 181 : 160, 4);
  for (const y of [16, 54, 94, 133])
    box(g, M.iron, 0, y, 9, y > 120 ? 111 : 128, 3, 4);
  for (let i = -1; i <= 1; i++)
    for (let j = 0; j < 3; j++) {
      const X = i * 31,
        Y = 18 + j * 38;
      bar(g, M.iron, [X - 14, Y, 9], [X + 14, Y + 33, 9], 1.7);
    }
  soft(g, M.stone[3], 0, -6, 9, 166, 15, 46, 2);
}
function shelf(wall, M, x) {
  const g = group(wall, x, 0, 35);
  box(g, M.dark, 0, 40, 0, 189, 293, 25);
  for (let i = 0; i < 4; i++) {
    const y = -96 + i * 73;
    box(g, M.wood, 0, y, 23, 199, 10, 65);
    for (let j = 0; j < 11; j++) {
      const h = 33 + ((i * 17 + j * 31) % 24),
        m = [M.garnet, M.leather, M.felt, M.slate, M.flair[3]][(j * 3 + i) % 5];
      const b = group(g, -79 + j * 15, y + 5, 35);
      b.rotation.z = j === 8 ? -0.12 : 0;
      soft(b, m, 0, h / 2, 0, 11, h, 25, 1);
      box(b, M.brass, 0, 8, 13, 10, 2, 1);
      box(b, M.brass, 0, h - 7, 13, 10, 1, 1);
    }
  }
  for (const s of [-1, 1]) box(g, M.wood, 98 * s, 40, 22, 10, 299, 61);
}
export function buildRoom(scene, M) {
  let g = group(scene);
  const span = 930;
  box(g, M.dark, 0, -150, 0, 1940, 16, 1940);
  box(g, M.dark, 0, 474, 0, 1940, 20, 1940);
  for (let i = 0; i < 4; i++) {
    const orient = group(g);
    orient.rotation.y = angles[i];
    const w = group(orient, 0, 0, -span);
    box(w, M.mortar, 0, 146, -6, 1880, 624, 16);
    for (let row = 0; row < 11; row++)
      for (let col = -8; col <= 8; col++) {
        const x = col * 119 + (row % 2) * 59 - 29;
        if (Math.abs(x) > 915) continue;
        soft(
          w,
          M.stone[
            Math.abs(
              col * 13 + row * 7 + Math.floor((row * 11 + col * 13) ** 2 / 23),
            ) % 6
          ],
          x,
          -123 + row * 51,
          0,
          115,
          48,
          18,
          4,
        );
      }
    for (let x = -875; x <= 875; x += 350) {
      box(w, M.dark, x, 160, 20, 24, 620, 28);
      bar(w, M.wood, [x, 313, 26], [x + 99, 417, 26], 15);
      bar(w, M.wood, [x, 313, 26], [x - 99, 417, 26], 15);
    }
    for (let Y of [-64, 327, 427]) box(w, M.wood, 0, Y, 22, 1870, 17, 29);
    for (const x of [-498, 390]) windowArch(w, M, x);
    if (i % 2 === 0) fireplace(group(w, -216, 66, 2), M);
    else shelf(w, M, 0);
    shelf(w, M, i % 2 ? 663 : -675);
    if (i === 0 || i === 1) {
      const lamp = new T.PointLight(0xff9a51, 115000, 1400, 2);
      lamp.position.set(i === 0 ? -216 : 0, 80, 150);
      w.add(lamp);
    }
  }
  for (let k = -2; k <= 2; k++) {
    box(g, M.wood, k * 340, 434, 0, 28, 44, 1870);
    box(g, M.wood, 0, 421, k * 340, 1870, 32, 28);
  }
  batch(g);
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });
  g = group(scene);
  // The slab, apron, feet and inlaid perimeter are independent volumes.
  soft(g, M.board, 0, -10, 0, 998, 22, 840, 9);
  soft(g, M.dark, 0, -30, 0, 974, 25, 815, 7);
  for (const s of [-1, 1]) {
    box(g, M.brass, 0, 1.6, s * 404, 958, 0.85, 2);
    box(g, M.brass, s * 480, 1.6, 0, 2, 0.85, 809);
    for (const z of [-334, 334]) {
      box(g, M.dark, s * 420, -90, z, 56, 123, 54);
      box(g, M.wood, s * 420, -126, z, 65, 16, 64);
    }
  }
  for (let i = 0; i < angles.length; i++) {
    chair(g, M, i);
    const desk = group(g);
    desk.rotation.y = angles[i];
    const z = deskZ(i);
    const ax = i >= 4 ? 119 : 224;
    candle(desk, M, -ax, 2, z - 27, 28);
    candle(desk, M, -ax - 12, 2, z - 20, 14);
    const cup = group(desk, ax, 2, z - 10);
    cyl(cup, M.brass, 0, 2, 0, 9, 11, 4);
    cyl(cup, M.leather, 0, 13, 0, 10, 8, 22);
    cyl(cup, M.brass, 0, 24, 0, 10.5, 10.5, 2);
    cyl(cup, M.shadow, 0, 25.2, 0, 8, 8, 1);
    torus(cup, M.brass, 11, 14, 0, 6, 2);
  }
  soft(g, M.dark, 0, 4.3, 0, 562, 8, 382, 3);
  soft(g, M.brass, 0, 8.5, 0, 550, 2, 370, 1);
  batch(g);
  return g;
}
export function buildTerrain(index, M, pine) {
  const g = new T.Group();
  const rock = (x, z, w, h, d, seed) => {
    const a = mesh(
      g,
      rockShape,
      M.stone[seed % 6],
      x,
      10 + h * 0.36,
      z,
      w,
      h,
      d,
    );
    a.rotation.set(0.1 * Math.sin(seed), seed * 1.8, 0.12 * Math.cos(seed));
  };
  function tree(x, z, h, s) {
    if (pine) {
      const tree = group(g, x, 10, z);
      tree.scale.setScalar(h);
      tree.rotation.y = s * 1.63;
      tree.add(pine.clone(true));
      return;
    }
    cyl(g, M.dark, x, 10 + h * 0.19, z, h * 0.045, h * 0.065, h * 0.36, 7);
    for (let i = 0; i < 4; i++) {
      const a = cyl(
        g,
        M.pine[(i + s) % 3],
        x,
        10 + h * (0.35 + 0.155 * i),
        z,
        0.2,
        h * (0.235 - 0.044 * i),
        h * (0.53 - 0.065 * i),
        9,
      );
      a.rotation.y = s + i * 0.37;
    }
    rock(x + 4, z + 3, 7, 3, 5, s);
  }
  function ruin(x, z, len) {
    for (let layer = 0; layer < 3; layer++)
      for (let j = 0; j < len - layer; j++) {
        const b = soft(
          g,
          M.stone[(j + 2 * layer) % 6],
          x + j * 13 + layer * 5,
          14 + layer * 9,
          z,
          12.5,
          8.6,
          10,
          1.2,
        );
        b.rotation.y = Math.sin(j + layer) * 0.06;
      }
  }
  if (index === 0) {
    ruin(89, -122, 5);
    ruin(172, -68, 4);
    ruin(-217, 44, 3);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++)
        soft(
          g,
          M.stone[(k + 3) % 6],
          163 + s * 17,
          15 + k * 10,
          -117,
          12,
          10,
          15,
          1,
        );
    }
    for (let k = 0; k < 7; k++) {
      const a = ((k + 0.5) * Math.PI) / 7,
        b = soft(
          g,
          M.stone[k % 6],
          163 + Math.cos(a) * 17,
          39 + Math.sin(a) * 16,
          -117,
          10,
          9,
          15,
          1,
        );
      b.rotation.z = a - Math.PI / 2;
    }
  } else if (index === 1) {
    const bridge = group(g, -6, 11, -7);
    bridge.rotation.y = -0.35;
    for (let j = -4; j <= 4; j++)
      box(bridge, M.wood, 0, 4 + 4 * Math.cos(j * 0.3), j * 7.2, 49, 4, 7);
    for (const s of [-1, 1]) {
      bar(bridge, M.dark, [s * 22, 19, -31], [s * 22, 19, 31], 3);
      for (const z of [-29, 0, 29])
        box(bridge, M.dark, s * 22, 13, z, 4, 23, 4);
    }
  } else {
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      rock(
        Math.cos(a) * 112,
        Math.sin(a) * 80,
        8 + (j % 3),
        23 + (j % 4) * 4,
        11,
        j,
      );
    }
    cyl(g, M.stone[4], 0, 14, 0, 27, 30, 7, 10);
    cyl(g, M.stone[1], 0, 20, 0, 20, 22, 6, 9);
  }
  const stands = [
    [
      [-210, -115],
      [-190, -97],
      [-229, 97],
      [220, 110],
      [202, 98],
    ],
    [
      [-219, 109],
      [-202, 96],
      [210, -119],
      [231, -103],
      [-197, -128],
    ],
    [
      [-215, -125],
      [-193, -118],
      [211, 105],
      [223, 118],
      [-220, 106],
    ],
  ][index];
  stands.forEach(([x, z], i) => tree(x, z, 38 + ((i * 17) % 27), i));
  for (let j = 0; j < 11; j++) {
    const x = Math.sin((j + 2) * 19.1) * 242,
      z = Math.cos((j + 1) * 7.3) * 151;
    rock(x, z, 4 + (j % 5), 3 + (j % 3), 5, j);
  }
  return batch(g);
}
export function placeholder(M, i) {
  const g = new T.Group();
  cyl(g, M.brass, 0, 2, 0, 12, 13, 4);
  cyl(g, M.flair[i % 4], 0, 12, 0, 6, 9, 17, 9);
  ball(g, M.gold, 0, 25, 0, 5.5, 6.5, 5.5);
  return batch(g);
}
