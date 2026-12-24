// Small building blocks for the 3D world.

import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CurvePath,
  CylinderGeometry,
  LineCurve3,
  PlaneGeometry,
  QuadraticBezierCurve3,
  Quaternion,
  RoundedBoxGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  mergeGeometries,
} from "../vendor/three.min.js";

export const V = (x, y, z) => new Vector3(x, y, z);
export const C = {
  sand: "#eac48a",
  s1: "#dca566",
  s2: "#c98a4d",
  s3: "#a96b3c",
  rock: "#83502f",
  pave: "#f3e3c6",
  conc: "#e9e4da",
  conc2: "#cfc8ba",
  white: "#fbfaf5",
  ink: "#24403f",
  teal: "#0a8a7b",
  steel: "#9fb0b3",
  blue: "#2389d6",
  red: "#e2402f",
  green: "#35a35a",
  grey: "#8c989b",
  yellow: "#ffc531",
  orange: "#f5822a",
  leaf: "#3f9a55",
  leaf2: "#5bb765",
  trunk: "#9b6b43",
  skin: "#a8704a",
  vest: "#d9f03c",
  navy: "#27405f",
  copper: "#d07a45",
  black: "#2b3336",
};

// Every shape is added to one of three bags. A bag becomes a single mesh, so a block
// is drawn in a few calls, which phones need.
const emptyBags = () => ({ matte: [], gloss: [], glow: [] });
let bag = emptyBags();
let O = V(0, 0, 0);

/** Shapes added after this are placed relative to the point. */
export const placeAt = (point) => {
  O = point;
};

/** Runs build and returns one merged geometry per material that it used. */
export function collect(build) {
  const [bagBefore, placeBefore] = [bag, O];
  bag = emptyBags();
  O = V(0, 0, 0);
  build();
  const merged = Object.entries(bag)
    .filter(([, parts]) => parts.length)
    .map(([material, parts]) => [material, mergeGeometries(parts)]);
  bag = bagBefore;
  O = placeBefore;
  return Object.fromEntries(merged);
}

export function put(geo, color, mat = "matte") {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute("uv");
  g.translate(O.x, O.y, O.z);
  const c = new Color(color),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new BufferAttribute(a, 3));
  bag[mat].push(g);
}
// y is always the underside
export function box(x, y, z, w, h, d, color, { r = 0.06, ry = 0, rx = 0, rz = 0, mat } = {}) {
  // Rounded edges cost nine times the triangles, so thin parts go without
  const g =
    Math.min(w, h, d) < 0.15
      ? new BoxGeometry(w, h, d)
      : new RoundedBoxGeometry(w, h, d, r > 0.1 ? 3 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  g.rotateX(rx);
  g.rotateZ(rz);
  g.rotateY(ry);
  g.translate(x, y + h / 2, z);
  put(g, color, mat);
}
export function cyl(x, y, z, r, h, color, { r2 = r, axis = "y", seg = 20, mat = "gloss" } = {}) {
  const g = new CylinderGeometry(r2, r, h, seg);
  if (axis === "x") g.rotateZ(Math.PI / 2);
  if (axis === "z") g.rotateX(Math.PI / 2);
  g.translate(x, axis === "y" ? y + h / 2 : y, z);
  put(g, color, mat);
}
export function ball(x, y, z, r, color, { sy = 1, mat = "matte" } = {}) {
  const g = new SphereGeometry(r, 16, 12);
  g.scale(1, sy, 1);
  g.translate(x, y, z);
  put(g, color, mat);
}
export function curve(points, bend) {
  const path = new CurvePath();
  let from = points[0];
  for (let i = 1; i < points.length; i++) {
    const at = points[i],
      next = points[i + 1];
    if (!next) {
      path.add(new LineCurve3(from, at));
      break;
    }
    const k = Math.min(bend, at.distanceTo(points[i - 1]) / 2.01, at.distanceTo(next) / 2.01);
    const a = at.clone().lerp(points[i - 1], k / at.distanceTo(points[i - 1]));
    const b = at.clone().lerp(next, k / at.distanceTo(next));
    path.add(new LineCurve3(from, a));
    path.add(new QuadraticBezierCurve3(a, at, b));
    from = b;
  }
  return path;
}
export function pipe(points, r, color, { mat = "gloss", collar = true } = {}) {
  const p = points.map((q) => V(...q)),
    c = curve(p, r * 2.4),
    n = Math.ceil(c.getLength() * 5) + 4;
  put(new TubeGeometry(c, n, r, 10), color, mat);
  if (collar)
    for (let i = 1; i < p.length - 1; i++)
      for (const q of [p[i - 1], p[i + 1]]) {
        const d = q.clone().sub(p[i]);
        if (d.length() < r * 7) continue;
        const g = new CylinderGeometry(r * 1.35, r * 1.35, r * 0.9, 12);
        g.applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
        g.translate(
          ...p[i]
            .clone()
            .add(d.setLength(r * 2.9))
            .toArray(),
        );
        put(g, color, mat);
      }
}
export function wheel(x, y, z, r, color = C.red) {
  put(new TorusGeometry(r, r * 0.16, 8, 24).translate(x, y, z), color, "gloss");
  for (let i = 0; i < 3; i++) {
    const g = new CylinderGeometry(r * 0.09, r * 0.09, r * 2, 6);
    g.rotateZ((i * Math.PI) / 3);
    g.translate(x, y, z);
    put(g, color, "gloss");
  }
  cyl(x, y, z - r * 0.3, r * 0.2, r * 0.9, C.steel, { axis: "z" });
}
export function palm(x, z, h, turn = 0) {
  const lean = 0.35;
  const top = V(x + lean, h, z);
  put(new TubeGeometry(new QuadraticBezierCurve3(V(x, 0, z), V(x - 0.1, h * 0.6, z), top), 10, 0.14, 7), C.trunk);
  for (let i = 0; i < 9; i++) {
    const g = new PlaneGeometry(0.5, 1.9, 2, 7),
      a = g.attributes.position;
    for (let k = 0; k < a.count; k++) {
      const u = (a.getY(k) + 0.95) / 1.9,
        s = a.getX(k),
        w = s * (Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) * 1.1);
      a.setXYZ(k, w, 0.15 + Math.sin(u * 2.6) * 0.62 - u * u * 0.85 - Math.abs(w) * 0.55, u * 1.65);
    }
    g.rotateY(turn + (i * 2 * Math.PI) / 9 + (i % 2) * 0.1);
    g.computeVertexNormals();
    g.translate(top.x, top.y - 0.1, top.z);
    put(g, i % 2 ? C.leaf : C.leaf2);
  }
  for (let i = 0; i < 4; i++)
    ball(top.x + Math.cos(i * 1.6) * 0.17, top.y - 0.16, top.z + Math.sin(i * 1.6) * 0.17, 0.1, C.orange);
}
export function person(x, y, z, ry = 0, helmet = C.yellow, chart = false) {
  const keep = O,
    was = bag,
    mine = emptyBags();
  O = V(0, 0, 0);
  bag = mine;
  box(-0.09, 0, 0, 0.14, 0.42, 0.17, C.navy);
  box(0.09, 0, 0, 0.14, 0.42, 0.17, C.navy);
  box(0, 0.4, 0, 0.4, 0.46, 0.26, C.vest, { r: 0.1 });
  box(0, 0.56, 0, 0.42, 0.06, 0.28, C.white, { r: 0.02 });
  box(-0.26, 0.44, chart ? 0.08 : 0, 0.11, 0.4, 0.13, C.vest, { rx: chart ? -0.7 : 0 });
  box(0.26, 0.44, chart ? 0.08 : 0, 0.11, 0.4, 0.13, C.vest, { rx: chart ? -0.7 : 0 });
  ball(0, 1.02, 0, 0.17, C.skin);
  put(new SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.06, 0), helmet, "gloss");
  cyl(0, 1.05, 0.04, 0.24, 0.03, helmet);
  if (chart) box(0, 0.52, 0.27, 0.36, 0.28, 0.03, C.white, { rx: -0.9, r: 0.01 });
  bag = was;
  O = keep;
  for (const k in mine) for (const g of mine[k]) bag[k].push(g.rotateY(ry).translate(O.x + x, O.y + y, O.z + z));
}
export const cone = (x, z) => {
  box(x, 0, z, 0.34, 0.05, 0.34, C.orange, { r: 0.02 });
  cyl(x, 0.05, z, 0.13, 0.42, C.orange, { r2: 0.03, mat: "matte" });
  cyl(x, 0.2, z, 0.1, 0.09, C.white, { r2: 0.078, mat: "matte" });
};
