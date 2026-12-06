import {
  BoxGeometry,
  TetrahedronGeometry,
  OctahedronGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  Vector3,
  BufferGeometry,
  Float32BufferAttribute,
  MeshStandardMaterial,
  CanvasTexture,
  SRGBColorSpace,
  Mesh,
} from "three";

const shapes = new Map();
const colors = { 4: 22, 6: 145, 8: 205, 10: 268, 12: 38, 20: 351 };
function facesFor(sides) {
  if (shapes.has(sides)) return shapes.get(sides);
  let faces = [];
  if (sides === 10) {
    // The pentagonal trapezohedron is the dual of a pentagonal antiprism.
    const top = [],
      bottom = [],
      upper = [],
      lower = [];
    const dual = (a, b, c) => {
      const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
      return n.multiplyScalar(1 / n.dot(a));
    };
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5;
      top.push(new Vector3(Math.cos(a), 0.58, Math.sin(a)));
      bottom.push(
        new Vector3(
          Math.cos(a + Math.PI / 5),
          -0.58,
          Math.sin(a + Math.PI / 5),
        ),
      );
    }
    for (let i = 0; i < 5; i++) {
      upper.push(dual(top[i], top[(i + 1) % 5], bottom[i]));
      lower.push(dual(top[i], bottom[(i + 4) % 5], bottom[i]));
    }
    for (let i = 0; i < 5; i++) {
      faces.push(
        [new Vector3(0, 1 / 0.58, 0), upper[i], lower[i], upper[(i + 4) % 5]],
        [new Vector3(0, -1 / 0.58, 0), lower[i], upper[i], lower[(i + 1) % 5]],
      );
    }
  } else {
    const C = {
      4: TetrahedronGeometry,
      6: BoxGeometry,
      8: OctahedronGeometry,
      12: DodecahedronGeometry,
      20: IcosahedronGeometry,
    }[sides];
    const geo = sides === 6 ? new C(1, 1, 1) : new C(1, 0),
      pos = geo.attributes.position,
      index = geo.index,
      planes = new Map();
    for (let i = 0; i < (index?.count || pos.count); i += 3) {
      const pts = [0, 1, 2].map((k) =>
        new Vector3().fromBufferAttribute(
          pos,
          index ? index.getX(i + k) : i + k,
        ),
      );
      const n = pts[1]
        .clone()
        .sub(pts[0])
        .cross(pts[2].clone().sub(pts[0]))
        .normalize();
      const key = n
        .toArray()
        .map((v) => Math.round(v * 100))
        .join(",");
      if (!planes.has(key)) planes.set(key, new Map());
      pts.forEach((v) =>
        planes.get(key).set(
          v
            .toArray()
            .map((x) => x.toFixed(5))
            .join(","),
          v,
        ),
      );
    }
    faces = Array.from(planes.values(), (f) => Array.from(f.values()));
    geo.dispose();
  }
  const radius = Math.max(...faces.flat().map((p) => p.length()));
  const polygons = faces.map((points) => {
    const verts = points.map((p) => p.clone().multiplyScalar(1 / radius)),
      center = verts
        .reduce((c, p) => c.add(p), new Vector3())
        .divideScalar(verts.length);
    const normal = verts[1]
      .clone()
      .sub(verts[0])
      .cross(verts[2].clone().sub(verts[0]))
      .normalize();
    if (normal.dot(center) < 0) normal.negate();
    const axis = verts[0].clone().sub(center).normalize(),
      other = normal.clone().cross(axis);
    verts.sort((a, b) => {
      const angle = (p) =>
        Math.atan2(
          other.dot(p.clone().sub(center)),
          axis.dot(p.clone().sub(center)),
        );
      return angle(a) - angle(b);
    });
    return { verts, normal, center };
  });
  shapes.set(sides, polygons);
  return polygons;
}
const dice = new Map();
export function makeDie(sides) {
  if (!dice.has(sides)) {
    const faces = facesFor(sides),
      cols = 5,
      rows = Math.ceil(sides / cols),
      cell = 128;
    const c = document.createElement("canvas");
    c.width = cols * cell;
    c.height = rows * cell;
    const ctx = c.getContext("2d"),
      pos = [],
      normals = [],
      uv = [];
    faces.forEach(({ verts, normal, center }, i) => {
      const x = (i % cols) * cell,
        y = Math.floor(i / cols) * cell;
      ctx.fillStyle = "hsl(" + colors[sides] + " 40% 36%)";
      ctx.fillRect(x, y, cell, cell);
      ctx.fillStyle = "#fff0c9";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold " + (sides >= 10 ? 30 : 37) + "px Georgia";
      ctx.fillText(String(i + 1), x + 64, y + 65);
      const a = verts[0].clone().sub(center).normalize(),
        b = normal.clone().cross(a).normalize();
      const extent = Math.max(...verts.map((p) => p.distanceTo(center)));
      const points = verts.map((p) => {
        const v = p.clone().sub(center);
        return [64 + (59 * v.dot(a)) / extent, 64 - (59 * v.dot(b)) / extent];
      });
      ctx.beginPath();
      points.forEach(([u, v], j) =>
        j ? ctx.lineTo(x + u, y + v) : ctx.moveTo(x + u, y + v),
      );
      ctx.closePath();
      ctx.strokeStyle = "#d6b77d";
      ctx.lineWidth = 3.1;
      ctx.stroke();
      for (let j = 1; j < verts.length - 1; j++)
        for (const ix of [0, j, j + 1]) {
          pos.push(...verts[ix].toArray());
          normals.push(...normal.toArray());
          uv.push(
            (x + points[ix][0]) / c.width,
            1 - (y + points[ix][1]) / c.height,
          );
        }
    });
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new Float32BufferAttribute(normals, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    dice.set(sides, {
      geo,
      mat: new MeshStandardMaterial({
        map: tex,
        roughness: 0.43,
        metalness: 0.13,
      }),
      faces,
    });
  }
  const { geo, mat, faces } = dice.get(sides);
  const object = new Mesh(geo, mat);
  object.castShadow = true;
  object.receiveShadow = true;
  return { object, faces };
}
