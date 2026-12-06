import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  CSS3DRenderer,
  CSS3DObject,
} from "three/examples/jsm/renderers/CSS3DRenderer.js";
import {
  angles,
  ids,
  heroNames,
  deskZ,
  palette,
  buildRoom,
  buildTerrain,
  makeProp,
  placeholder,
} from "./tavern-models";
import { makeDie } from "./rolled-die";

const up = new T.Vector3(0, 1, 0),
  flat = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(1, 0, 0),
    -Math.PI / 2,
  );
const sizes = { journal: [119, 112], maps: [98, 100], dice: [146, 112] };
const turns = { journal: 0.09, maps: -0.075, dice: -0.075 };
const clamp = T.MathUtils.clamp;
const reduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function element(type, cls) {
  const e = document.createElement(type);
  e.className = cls;
  return e;
}
function normalizedModel(src, height) {
  const g = new T.Group();
  const bounds = new T.Box3().setFromObject(src),
    size = bounds.getSize(new T.Vector3()),
    center = bounds.getCenter(new T.Vector3());
  const scale = height / Math.max(0.001, size.y);
  src.position.sub(new T.Vector3(center.x, bounds.min.y, center.z));
  g.add(src);
  g.scale.setScalar(scale);
  src.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = o.receiveShadow = true;
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m.map) m.map.anisotropy = 4;
        m.metalness = 0;
      }
    }
  });
  return g;
}
export function mountTable(host, props) {
  const gl = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  const css = new CSS3DRenderer(),
    scene = new T.Scene(),
    uiScene = new T.Scene(),
    cam = new T.PerspectiveCamera(63, 1, 2, 3400);
  gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.55));
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.outputColorSpace = T.SRGBColorSpace;
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.23;
  gl.domElement.className = "mesh-viewport";
  gl.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(gl.domElement);
  css.domElement.className = "mesh-pages";
  host.appendChild(css.domElement);
  const labels = element("div", "mesh-labels");
  host.appendChild(labels);
  scene.background = new T.Color("#483a2d");
  scene.fog = new T.FogExp2("#5c4c40", 0.00041);
  scene.add(new T.HemisphereLight(0xffe6c6, 0xb4a394, 1.65));
  const key = new T.DirectionalLight(0xffe3b5, 2.25);
  key.position.set(-360, 408, 215);
  key.target.position.set(0, 0, -13);
  scene.add(key, key.target);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -710,
    right: 710,
    top: 650,
    bottom: -650,
    near: 1,
    far: 1500,
  });
  key.shadow.normalBias = 0.7;
  key.shadow.bias = -0.0002;
  const cool = new T.DirectionalLight(0xacc9dc, 0.83);
  cool.position.set(500, 340, -520);
  scene.add(cool);
  let live = true,
    frame = 0,
    w = 1,
    h = 1,
    seat = -2,
    yaw = 0,
    pitch = 0.43,
    zoom = 1,
    focus = null,
    transition = null;
  let terrain = null,
    mapIndex = -1,
    gesture = null,
    lastRoll = "",
    ready = false,
    suppress = 0;
  let activeMotions = [],
    hoverCell = null;
  const loader = new GLTFLoader(),
    ray = new T.Raycaster(),
    pointer = new T.Vector2(),
    abort = new AbortController();
  const M = palette(invalidate);
  buildRoom(scene, M);
  const gridMap = new T.Mesh(new T.PlaneGeometry(540, 360), M.maps[0]);
  gridMap.rotation.x = -Math.PI / 2;
  gridMap.position.y = 10.05;
  gridMap.receiveShadow = true;
  gridMap.userData.target = "grid";
  scene.add(gridMap);
  const fogMat = new T.MeshStandardMaterial({
    color: 0x26323b,
    transparent: true,
    roughness: 1,
  });
  const fogTiles = new T.InstancedMesh(
    new T.BoxGeometry(45, 69, 45),
    fogMat,
    96,
  );
  fogTiles.count = 0;
  fogTiles.frustumCulled = false;
  scene.add(fogTiles);
  const lines = [];
  for (let n = 0; n <= 12; n++) {
    const x = n * 45 - 270;
    lines.push(x, 10.25, -180, x, 10.25, 180);
  }
  for (let n = 0; n <= 8; n++) {
    const z = n * 45 - 180;
    lines.push(-270, 10.25, z, 270, 10.25, z);
  }
  const gridGeo = new T.BufferGeometry();
  gridGeo.setAttribute("position", new T.Float32BufferAttribute(lines, 3));
  scene.add(
    new T.LineSegments(
      gridGeo,
      new T.LineBasicMaterial({
        color: 0x493b28,
        transparent: true,
        opacity: 0.43,
      }),
    ),
  );
  const marker = new T.Mesh(
    new T.PlaneGeometry(44, 44),
    new T.MeshBasicMaterial({
      color: 0xf9cd73,
      opacity: 0.34,
      transparent: true,
      depthWrite: false,
    }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  scene.add(marker);
  const highlight = new T.Mesh(
    new T.RingGeometry(17, 20, 40),
    new T.MeshBasicMaterial({ color: 0xffdd85, side: T.DoubleSide }),
  );
  highlight.rotation.x = -Math.PI / 2;
  highlight.visible = false;
  scene.add(highlight);
  const seats = [],
    players = [],
    tokens = [],
    desks = [],
    names = [],
    tokenButtons = [],
    surfaces = {},
    overlays = {};
  const fixed = new T.Group();
  scene.add(fixed);
  function loadAsset(file, fn) {
    loader.load(
      "./models/" + file + ".glb",
      (r) => {
        if (!live) {
          disposeTree(r.scene);
          return;
        }
        fn(r.scene);
        invalidate();
      },
      undefined,
      () => {
        if (live) invalidate();
      },
    );
  }
  function tagButton(className, action) {
    const b = element("button", className);
    b.type = "button";
    b.addEventListener("click", action, { signal: abort.signal });
    labels.appendChild(b);
    return b;
  }
  for (let i = 0; i < angles.length; i++) {
    const a = angles[i],
      rot = new T.Quaternion().setFromAxisAngle(up, a);
    const s = new T.Vector3(
      0,
      i === 2 ? 192 : 208,
      i >= 4 ? 664 : i % 2 ? 565 : 540,
    ).applyQuaternion(rot);
    seats.push(s);
    const person = new T.Group();
    person.position.copy(
      new T.Vector3(
        0,
        i === 2 ? -51 : -28,
        i >= 4 ? 638 : i % 2 ? 541 : 483,
      ).applyQuaternion(rot),
    );
    person.rotation.y = a + Math.PI;
    scene.add(person);
    players.push(person);
    person.userData.target = "person";
    loadAsset(heroNames[i % 4] + "-assis", (src) =>
      person.add(normalizedModel(src, i === 2 ? 230 : 252)),
    );
    const token = new T.Group();
    token.rotation.y = Math.PI + angles[i];
    token.userData.target = "token";
    token.userData.index = i;
    const base = new T.Mesh(
      new T.CylinderGeometry(13, 15, 3.8, 24),
      M.flair[i % 4],
    );
    base.position.y = 2;
    base.castShadow = true;
    token.add(base);
    const fallback = placeholder(M, i);
    fallback.position.y = 4;
    token.add(fallback);
    scene.add(token);
    tokens.push(token);
    loadAsset(heroNames[i % 4] + "-pion", (src) => {
      token.remove(fallback);
      const model = normalizedModel(src, [32, 38, 33, 40][i % 4]);
      model.position.y = 3;
      token.add(model);
    });
    names.push(
      tagButton("world-name", () => {
        if (!props.locked && !focus) props.onPeople();
      }),
    );
    tokenButtons.push(
      tagButton("world-token", () => {
        if (!props.locked && !focus) props.onPick(i);
      }),
    );
    const desk = {};
    desks.push(desk);
    for (const id of ids) {
      const o = makeProp(id, M);
      o.userData.target = "prop";
      o.userData.seat = i;
      o.userData.id = id;
      const diceLayer = new T.Group();
      if (id === "dice") o.add(diceLayer);
      const slot = {
        o,
        diceLayer,
        rest: new T.Vector3(),
        rotation: rot
          .clone()
          .multiply(new T.Quaternion().setFromAxisAngle(up, turns[id])),
      };
      desk[id] = slot;
      scene.add(o);
    }
    function ornaments() {
      const tray = desk.dice.diceLayer;
      for (const [j, n] of [6, 12, 20].entries()) {
        const { object } = makeDie(n);
        object.scale.setScalar(8 + j);
        object.position.set(-22 + j * 20, 13 + j, (j % 2 ? 1 : -1) * 8);
        object.rotation.set(j * 0.42, 0.4 + j, 0.2 + j * 0.3);
        tray.add(object);
      }
    }
    ornaments();
  }
  let pineModel = null;
  loadAsset("pin", (src) => {
    pineModel = normalizedModel(src, 1);
    if (mapIndex >= 0) {
      const active = mapIndex;
      mapIndex = -1;
      setMap(active);
    }
  });
  loadAsset("lanterne", (src) => {
    const ref = normalizedModel(src, 117);
    for (const [x, z] of [
      [-480, -325],
      [455, -362],
      [-480, 311],
      [455, 357],
    ]) {
      const lamp = ref.clone(true);
      lamp.position.set(x, 257, z);
      fixed.add(lamp);
      const chain = new T.Mesh(
        new T.CylinderGeometry(1.7, 1.7, 104, 6),
        M.iron,
      );
      chain.position.set(x, 420, z);
      fixed.add(chain);
      const glow = new T.Mesh(new T.SphereGeometry(10, 12, 8), M.flame);
      glow.position.set(x, 289, z);
      fixed.add(glow);
    }
  });
  for (const id of ids) {
    const el = element("div", "scene-surface surface-" + id);
    el.dataset.prop = id;
    const o = new CSS3DObject(el);
    uiScene.add(o);
    surfaces[id] = el;
    overlays[id] = o;
  }
  function updateCamera() {
    if (props.overhead && !focus) {
      cam.aspect = w / h;
      cam.position.set(0, 315, 0);
      cam.fov = T.MathUtils.radToDeg(
        2 * Math.atan(Math.max(239, 319 / cam.aspect) / (305 * zoom)),
      );
      cam.rotation.set(-Math.PI / 2, 0, 0, "YXZ");
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      return;
    }
    const i = Math.max(0, seat),
      a = angles[i] + yaw;
    cam.rotation.order = "YXZ";
    cam.rotation.set(-pitch, a, 0, "YXZ");
    cam.position.copy(seats[i]);
    cam.position.x += Math.sin(a) * 9 - Math.sin(angles[i]) * 9;
    cam.position.z += Math.cos(a) * 9 - Math.cos(angles[i]) * 9;
    cam.aspect = w / h;
    cam.fov =
      clamp(T.MathUtils.radToDeg(2 * Math.atan((1.05 * h) / w)), 65, 94) / zoom;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  function placeDesks() {
    const own = Math.max(seat, 0);
    for (let i = 0; i < angles.length; i++)
      for (const id of ids) {
        const slot = desks[i][id],
          spread =
            (i >= 4 ? 0.59 : 1) *
            (i === own ? clamp((w / h) * 0.85, 0.5, 1) : 1);
        slot.restScale =
          i >= 4
            ? Math.max(0.39, spread)
            : i === own
              ? clamp(spread + 0.1, 0.63, 1)
              : 1;
        const x = { journal: -146, maps: 0, dice: 147 }[id] * spread;
        slot.rest
          .set(x, 2, deskZ(i) + (id === "maps" ? 12 : 0))
          .applyAxisAngle(up, angles[i]);
        if (i !== own || (!transition && focus !== id)) {
          slot.o.position.copy(slot.rest);
          slot.o.quaternion.copy(slot.rotation);
          slot.o.scale.setScalar(slot.restScale);
        }
      }
  }
  function goal(id, held) {
    const s = desks[Math.max(0, seat)][id];
    if (!held)
      return {
        p: s.rest,
        q: s.rotation,
        k: new T.Vector3().setScalar(s.restScale),
        docW: 620,
        docH: 450,
      };
    const depth = 118,
      focal = h / 2 / Math.tan(T.MathUtils.degToRad(cam.fov / 2));
    const docW = w < 620 ? Math.max(284, Math.min(w - 32, 448)) : 636,
      docH = w < 620 ? Math.max(290, Math.min(h - 114, 490)) : 428;
    const k =
      (depth / focal) * Math.min((w - 34) / docW, (h - 115) / docH, 1.13);
    const q = cam.quaternion.clone().multiply(flat.clone().invert());
    const p = new T.Vector3(0, -2, -depth)
      .applyQuaternion(cam.quaternion)
      .add(cam.position);
    return {
      p,
      q,
      k: new T.Vector3(
        ((docW + 20) * k) / sizes[id][0],
        Math.min(0.5, k),
        ((docH + 18) * k) / sizes[id][1],
      ),
      docW,
      docH,
    };
  }
  function pose(id, ease) {
    const slot = desks[Math.max(0, seat)][id],
      obj = slot.o,
      held = focus === id,
      end = goal(id, held),
      start = transition?.from[id];
    if (start) {
      obj.position.lerpVectors(start.p, end.p, ease);
      obj.quaternion.slerpQuaternions(start.q, end.q, ease);
      obj.scale.lerpVectors(start.k, end.k, ease);
    } else {
      obj.position.copy(end.p);
      obj.quaternion.copy(end.q);
      obj.scale.copy(end.k);
    }
    const overlay = overlays[id],
      el = surfaces[id];
    const docW = start
        ? T.MathUtils.lerp(start.docW, end.docW, ease)
        : end.docW,
      docH = start ? T.MathUtils.lerp(start.docH, end.docH, ease) : end.docH;
    el.style.width = docW + "px";
    el.style.height = docH + "px";
    overlay.quaternion.copy(obj.quaternion).multiply(flat);
    overlay.position
      .set(0, { journal: 15, dice: 20, maps: 9 }[id] * obj.scale.y + 0.6, 0)
      .applyQuaternion(obj.quaternion)
      .add(obj.position);
    overlay.scale.set(
      (sizes[id][0] * obj.scale.x) / docW,
      (sizes[id][1] * obj.scale.z) / docH,
      1,
    );
  }
  function syncFocus(id) {
    if (focus === id) return;
    const from = {};
    for (const k of ids) {
      const o = desks[Math.max(seat, 0)][k].o,
        el = surfaces[k];
      from[k] = {
        p: o.position.clone(),
        q: o.quaternion.clone(),
        k: o.scale.clone(),
        docW: parseFloat(el.style.width) || 620,
        docH: parseFloat(el.style.height) || 450,
      };
      el.inert = Boolean(props.locked || (id && id !== k));
      el.classList.toggle("held", id === k);
    }
    focus = id;
    transition = { from, start: performance.now() };
    invalidate();
  }
  function setSeat(next) {
    if (seat >= -1) {
      const prev = desks[Math.max(seat, 0)];
      for (const k of ids) {
        prev[k].o.position.copy(prev[k].rest);
        prev[k].o.scale.setScalar(1);
        prev[k].o.quaternion.copy(prev[k].rotation);
      }
    }
    seat = next;
    yaw = 0;
    pitch = 0.43;
    zoom = 1;
    focus = null;
    transition = null;
    players.forEach((p, i) => {
      p.visible = i !== Math.max(seat, 0);
    });
    updateCamera();
    placeDesks();
  }
  function setMap(n) {
    if (n === mapIndex) return;
    if (terrain) {
      terrain.removeFromParent();
      terrain.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
      });
    }
    terrain = buildTerrain(n, M, pineModel);
    scene.add(terrain);
    gridMap.material = M.maps[n];
    mapIndex = n;
  }
  function showRoll(e) {
    const sides = Number(e.formula?.split("d")[1]),
      values = e.text.split("+").map(Number);
    if (
      ![4, 6, 8, 10, 12, 20].includes(sides) ||
      !desks[e.seat] ||
      values.some((v) => !Number.isInteger(v) || v < 1 || v > sides)
    )
      return;
    const tray = desks[e.seat].dice.diceLayer;
    tray.clear();
    activeMotions = activeMotions.filter((m) => m.seat !== e.seat);
    const cols = Math.ceil(Math.sqrt(values.length * 1.35)),
      rows = Math.ceil(values.length / cols),
      radius = values.length > 4 ? 7.3 : 10.7;
    values.forEach((v, j) => {
      const { object, faces } = makeDie(sides);
      tray.add(object);
      object.scale.setScalar(radius);
      const target = new T.Quaternion().setFromUnitVectors(
        faces[v - 1].normal,
        up,
      );
      target.premultiply(
        new T.Quaternion().setFromAxisAngle(up, 0.22 * (j + 1)),
      );
      const min = Math.min(
        ...faces.flatMap((f) =>
          f.verts.map((p) => p.clone().applyQuaternion(target).y),
        ),
      );
      const count = Math.min(cols, values.length - Math.floor(j / cols) * cols);
      activeMotions.push({
        seat: e.seat,
        object,
        target,
        x: ((j % cols) - (count - 1) / 2) * radius * 2.35,
        z: (Math.floor(j / cols) - (rows - 1) / 2) * radius * 2.42,
        y: 7 - min * radius,
        start: performance.now() + j * 21,
        seed: j + 1,
      });
    });
  }
  const enemies = new Map();
  function updateActors(list) {
    for (const [id, pawn] of enemies)
      if (!list.some((a) => a.id === id)) {
        pawn.userData.button.remove();
        pawn.removeFromParent();
        enemies.delete(id);
      }
    for (const a of list) {
      let o = enemies.get(a.id);
      if (!o) {
        o = placeholder(M, 0);
        o.userData.target = "actor";
        o.userData.id = a.id;
        o.userData.button = tagButton("world-name monster-name", () => {
          if (!props.locked && !focus) props.onActor(a.id);
        });
        o.scale.setScalar(1.13);
        scene.add(o);
        enemies.set(a.id, o);
      }
      o.userData.button.textContent = a.name;
      o.userData.button.setAttribute("aria-label", "Créature " + a.name);
      o.position.set((a.x - 5.5) * 45, 10.6, (a.y - 3.5) * 45);
    }
  }
  function update(p) {
    updateActors(p.game.actors || []);
    const tiles = p.game.fog?.[p.game.map] || [];
    fogMat.opacity = p.seat === 0 ? 0.34 : 0.99;
    fogTiles.count = tiles.length;
    tiles.forEach((v, i) =>
      fogTiles.setMatrixAt(
        i,
        new T.Matrix4().makeTranslation(
          ((v % 12) - 5.5) * 45,
          43,
          (Math.floor(v / 12) - 3.5) * 45,
        ),
      ),
    );
    fogTiles.instanceMatrix.needsUpdate = true;
    labels.classList.toggle("map-tool-active", Boolean(p.mapTool));
    const changed = props.overhead !== p.overhead;
    props = p;
    if (changed) {
      zoom = 1;
      updateCamera();
    }
    if (seat !== p.seat) setSeat(p.seat);
    setMap(p.game.map);
    for (let i = 0; i < angles.length; i++) {
      const pt = p.game.tokens[i];
      tokens[i].position.set((pt.x - 5.5) * 45, 10.45, (pt.y - 3.5) * 45);
      names[i].textContent = p.game.members[i].name;
      names[i].style.setProperty("--seat-color", p.colors[i]);
      tokenButtons[i].setAttribute(
        "aria-label",
        "Pion de " + p.game.members[i].name,
      );
    }
    highlight.visible = p.selected !== null && !p.focus && !p.locked;
    if (highlight.visible) {
      highlight.position.copy(tokens[p.selected].position);
      highlight.position.y += 0.4;
    }
    marker.visible = Boolean(hoverCell && highlight.visible);
    const rolls = p.game.log.filter((e) => e.type === "roll"),
      newest = rolls.at(-1);
    if (newest && newest.id !== lastRoll) {
      if (ready)
        rolls
          .slice(rolls.findIndex((e) => e.id === lastRoll) + 1)
          .filter((e) => Date.now() - e.time < 8000)
          .forEach(showRoll);
      lastRoll = newest.id;
    }
    ready = p.ready;
    syncFocus(p.focus);
    for (const id of ids)
      surfaces[id].inert = Boolean(p.locked || (p.focus && id !== p.focus));
    invalidate();
  }
  const screen = new T.Vector3();
  function projectLabel(node, v, hidden) {
    if (!hidden) {
      screen.copy(v).project(cam);
      hidden =
        screen.z < -1 ||
        screen.z > 1 ||
        Math.abs(screen.x) > 1.08 ||
        Math.abs(screen.y) > 1.1;
      if (!hidden) {
        node.style.left = (screen.x * 0.5 + 0.5) * w + "px";
        node.style.top = (0.5 - screen.y * 0.5) * h + "px";
      }
    }
    node.hidden = hidden;
  }
  function frameAt(t) {
    frame = 0;
    if (!live) return;
    const progress = transition
      ? reduced()
        ? 1
        : clamp((t - transition.start) / 390, 0, 1)
      : 1;
    const ease = progress * progress * (3 - 2 * progress);
    for (const id of ids) pose(id, ease);
    activeMotions = activeMotions.filter((m) => {
      const u = reduced() ? 1 : clamp((t - m.start) / 1050, 0, 1),
        rem = 1 - u;
      m.object.position.set(
        m.x - rem * 18,
        m.y + Math.abs(Math.sin(u * Math.PI * 3)) * rem * 40 + rem * 19,
        m.z + rem * 28,
      );
      m.object.quaternion
        .setFromEuler(
          new T.Euler(rem * rem * 10, rem * rem * (11 + m.seed), rem * rem * 8),
        )
        .multiply(m.target);
      return u < 1;
    });
    for (let i = 0; i < angles.length; i++) {
      const hidden = Boolean(focus || props.locked);
      const label = players[i].position.clone();
      label.y += i === 2 ? 252 : 274;
      projectLabel(
        names[i],
        label,
        hidden || props.overhead || i === Math.max(seat, 0),
      );
      const tpos = tokens[i].position.clone();
      tpos.y += 22;
      projectLabel(tokenButtons[i], tpos, hidden);
    }
    for (const o of enemies.values()) {
      const pos = o.position.clone();
      pos.y += 40;
      projectLabel(o.userData.button, pos, !!props.locked || !!focus);
    }
    gl.render(scene, cam);
    css.domElement.style.visibility =
      props.overhead && !focus ? "hidden" : "visible";
    css.render(uiScene, cam);
    if (transition && progress >= 1) {
      transition = null;
      props.onSettled(focus);
    }
    if (transition || activeMotions.length) invalidate();
  }
  function invalidate() {
    if (live && !frame) frame = requestAnimationFrame(frameAt);
  }
  function reset() {
    if (focus) return;
    yaw = 0;
    pitch = 0.43;
    zoom = 1;
    updateCamera();
    invalidate();
  }
  function resize() {
    w = Math.max(1, host.clientWidth);
    h = Math.max(1, host.clientHeight);
    gl.setSize(w, h, false);
    css.setSize(w, h);
    updateCamera();
    placeDesks();
    invalidate();
  }
  function hit(e) {
    const r = host.getBoundingClientRect();
    pointer.set(
      ((e.clientX - r.left) / w) * 2 - 1,
      (-(e.clientY - r.top) / h) * 2 + 1,
    );
    ray.setFromCamera(pointer, cam);
    const own = desks[Math.max(0, seat)];
    for (const h of ray.intersectObjects(
      [
        ...tokens,
        ...enemies.values(),
        ...(props.overhead ? [] : ids.map((k) => own[k].o)),
        ...players.filter((p) => p.visible && !props.overhead),
        gridMap,
      ],
      true,
    )) {
      let node = h.object;
      while (node && !node.userData.target) node = node.parent;
      if (!node) continue;
      if (node.userData.target === "grid")
        return {
          type: "grid",
          x: clamp(Math.floor((h.point.x + 270) / 45), 0, 11),
          y: clamp(Math.floor((h.point.z + 180) / 45), 0, 7),
        };
      return { type: node.userData.target, data: node.userData };
    }
    return null;
  }
  const canLook = () => !focus && !props.locked;
  const hasControl = (e) =>
    e.target instanceof Element &&
    e.target.closest("button,input,textarea,select,.inspected");
  function down(e) {
    if (!canLook() || e.button !== 0 || hasControl(e)) return;
    gesture = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw,
      pitch,
      drag: false,
    };
  }
  function move(e) {
    if (!canLook()) return;
    if (!gesture) {
      if (e.pointerType === "mouse" && !hasControl(e)) {
        const r = hit(e);
        host.style.cursor =
          r && r.type !== "grid"
            ? "pointer"
            : r?.type === "grid" && props.moving
              ? "crosshair"
              : "grab";
        if (props.moving) {
          hoverCell = r?.type === "grid" ? r : null;
          marker.visible = !!hoverCell;
          if (hoverCell)
            marker.position.set((r.x - 5.5) * 45, 10.65, (r.y - 3.5) * 45);
          invalidate();
        }
      }
      return;
    }
    if (e.pointerId !== gesture.id) return;
    const dx = e.clientX - gesture.x,
      dy = e.clientY - gesture.y;
    if (props.overhead) return;
    if (!gesture.drag && Math.hypot(dx, dy) < 6) return;
    if (!gesture.drag) {
      gesture.drag = true;
      host.setPointerCapture(e.pointerId);
      host.classList.add("looking");
    }
    yaw = gesture.yaw - dx * 0.0046;
    pitch = clamp(gesture.pitch + dy * 0.004, -0.48, 1.29);
    updateCamera();
    invalidate();
  }
  function end(e) {
    if (!gesture || gesture.id !== e.pointerId) return;
    const g = gesture;
    gesture = null;
    if (host.hasPointerCapture(e.pointerId))
      host.releasePointerCapture(e.pointerId);
    host.classList.remove("looking");
    if (g.drag) {
      suppress = performance.now() + 120;
      return;
    }
    if (e.type === "pointercancel" || !canLook() || hasControl(e)) return;
    if (props.overhead && props.mapTool) {
      const rect = host.getBoundingClientRect();
      pointer.set(
        ((e.clientX - rect.left) / w) * 2 - 1,
        (-(e.clientY - rect.top) / h) * 2 + 1,
      );
      ray.setFromCamera(pointer, cam);
      const point = ray.intersectObject(gridMap, false)[0]?.point;
      if (point)
        props.onTile(
          clamp(Math.floor((point.x + 270) / 45), 0, 11),
          clamp(Math.floor((point.z + 180) / 45), 0, 7),
        );
      return;
    }
    const r = hit(e);
    if (r?.type === "prop") props.onOpen(r.data.id);
    else if (r?.type === "actor") props.onActor(r.data.id);
    else if (r?.type === "token") props.onPick(r.data.index);
    else if (r?.type === "person") props.onPeople();
    else if (r?.type === "grid" && props.moving) props.onMove(r.x, r.y);
  }
  const on = (type, fn, extra = {}) =>
    host.addEventListener(type, fn, { ...extra, signal: abort.signal });
  on("pointerdown", down);
  on("pointermove", move);
  on("pointerup", end);
  on("pointercancel", end);
  on(
    "click",
    (e) => {
      if (performance.now() < suppress) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    { capture: true },
  );
  on(
    "wheel",
    (e) => {
      if (!canLook()) return;
      e.preventDefault();
      zoom = clamp(zoom * Math.exp(-e.deltaY * 0.0011), 0.8, 1.65);
      updateCamera();
      invalidate();
    },
    { passive: false },
  );
  on("keydown", (e) => {
    if (!canLook() || !e.key.startsWith("Arrow")) return;
    e.preventDefault();
    if (e.key === "ArrowLeft") yaw += 0.09;
    else if (e.key === "ArrowRight") yaw -= 0.09;
    else
      pitch = clamp(
        pitch + (e.key === "ArrowDown" ? 0.075 : -0.075),
        -0.48,
        1.29,
      );
    updateCamera();
    invalidate();
  });
  const ro = new ResizeObserver(resize);
  setSeat(props.seat);
  resize();
  update(props);
  ro.observe(host);
  return {
    surfaces,
    update,
    reset,
    dispose() {
      live = false;
      abort.abort();
      ro.disconnect();
      cancelAnimationFrame(frame);
      disposeTree(scene);
      gl.dispose();
      css.domElement.remove();
      labels.remove();
      gl.domElement.remove();
    },
  };
}
function disposeTree(root) {
  const geometries = new Set(),
    mats = new Set(),
    textures = new Set();
  root.traverse((o) => {
    if (o.geometry) geometries.add(o.geometry);
    if (o.isInstancedMesh) o.dispose();
    if (o.material)
      for (const m of Array.isArray(o.material) ? o.material : [o.material])
        mats.add(m);
  });
  for (const m of mats) {
    for (const v of Object.values(m)) if (v?.isTexture) textures.add(v);
    m.dispose();
  }
  geometries.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
}
