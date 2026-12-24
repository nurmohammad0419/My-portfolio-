// The blocks of the world. Sizes are roughly metres; y is up and z is towards the viewer.

import {
  BoxGeometry,
  CatmullRomCurve3,
  LatheGeometry,
  QuadraticBezierCurve3,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
} from "../vendor/three.min.js";
import { C, V, ball, box, collect, cone, curve, cyl, palm, person, pipe, placeAt, put, wheel } from "./kit.js";

const W = 8,
  D = 7,
  HALF = D / 2;
/** A square block cut out of the ground, with its layers showing. */
function ground(top = C.sand) {
  box(0, -0.35, 0, W, 0.35, D, top, { r: 0.12 });
  box(0, -1.75, 0, W - 0.1, 1.42, D - 0.1, C.s1, { r: 0.12 });
  layers();
}

/** The lower layers of a block. */
function layers() {
  box(0, -2.5, 0, W - 0.25, 0.8, D - 0.25, C.s2, { r: 0.14 });
  box(0, -3.2, 0, W - 0.7, 0.75, D - 0.7, C.s3, { r: 0.2 });
  box(0.4, -3.75, -0.2, W - 2.4, 0.65, D - 2, C.rock, { r: 0.25 });
  for (let i = 0; i < 9; i++)
    ball(-3.4 + i * 0.85, -2.05 - ((i * 7) % 3) * 0.16, HALF - 0.14, 0.1 + ((i * 5) % 4) * 0.04, i % 2 ? C.s3 : C.pave, {
      sy: 0.7,
    });
}
/** A flat bar from one point to another. */
function beam(from, to, thick, color) {
  const a = V(...from),
    d = V(...to).sub(a),
    g = new BoxGeometry(thick, d.length() + thick * 0.6, thick);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  put(g.translate(...a.addScaledVector(d, 0.5).toArray()), color);
}

// Signs carry text, so each one is a mesh of its own
let signs = [];
function sign(text, x, y, z, width, height, color = "#ffffff", back = "#0a6b60") {
  signs.push({ text, at: [x, y, z], width, height, color, back });
}

/** A flared water tower: where the water starts. */
function waterTower() {
  ground();
  cyl(-0.8, 0, -0.4, 1.5, 0.25, C.conc2, { seg: 40, mat: "matte" });
  {
    const pr = [
      [0.75, 0.2],
      [0.62, 1.2],
      [0.6, 2.6],
      [0.75, 3.4],
      [1.25, 4.3],
      [2.1, 5.2],
      [2.3, 5.6],
      [2.25, 5.85],
      [1.4, 6.2],
      [0.3, 6.4],
      [0, 6.42],
    ];
    put(
      new LatheGeometry(
        pr.map(([a, b]) => new Vector2(a, b)),
        48,
      ).translate(-0.8, 0, -0.4),
      C.white,
      "matte",
    );
    // Ribs follow the flare of the bowl
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        c = new CatmullRomCurve3(
          pr.slice(0, 7).map(([r, y]) => V(-0.8 + Math.cos(a) * (r + 0.02), y, -0.4 + Math.sin(a) * (r + 0.02))),
        );
      put(new TubeGeometry(c, 18, 0.07, 6), i % 2 ? C.teal : C.blue, "gloss");
    }
    put(new TorusGeometry(2.3, 0.09, 8, 48).rotateX(Math.PI / 2).translate(-0.8, 5.65, -0.4), C.yellow, "gloss");
    cyl(-0.8, 6.35, -0.4, 0.05, 0.7, C.red);
  }
  box(2.6, 0, -1.6, 1.5, 1.3, 1.3, C.conc, { r: 0.08 });
  box(2.6, 1.3, -1.6, 1.7, 0.14, 1.5, C.teal);
  box(2.6, 0.1, -0.93, 0.55, 0.9, 0.05, C.ink);
  palm(-3.1, 1.6, 2.6);
  palm(-3.2, -2.4, 3.2, 0.4);
  person(0.9, 0, 1.6, 0.2, C.white, true);
}

/** The site office. */
function siteOffice() {
  ground();
  box(0.7, 0, -1, 5.4, 0.3, 3, C.conc2);
  box(0.7, 0.3, -1, 5.2, 2.1, 2.8, C.white, { r: 0.08 });
  box(0.7, 2.4, -1, 5.6, 0.18, 3.2, C.teal);
  box(0.7, 0.75, -1, 5.24, 0.16, 2.84, C.teal, { r: 0.02 });
  for (const x of [-0.95, 2.35]) {
    box(x, 1.1, 0.4, 1.25, 0.85, 0.08, C.ink, { r: 0.02 });
    box(x, 1.15, 0.42, 1.13, 0.75, 0.08, "#ffd98a", { r: 0.01, mat: "glow" });
    box(x, 1.12, 0.46, 0.06, 0.8, 0.06, C.white, { r: 0.01 });
  }
  box(0.7, 0.32, 0.4, 0.85, 1.7, 0.1, C.teal);
  ball(1, 1.15, 0.5, 0.05, C.yellow, { mat: "gloss" });
  box(0.7, 0, 0.8, 1.2, 0.16, 0.8, C.steel);
  box(0.7, 0.16, 0.62, 1.2, 0.14, 0.45, C.steel);
  box(0.7, 2.02, 0.95, 1.6, 0.07, 1.2, C.yellow, { rx: 0.15 });
  box(-0.9, 2.56, -1.3, 0.95, 0.55, 0.75, C.conc);
  cyl(-0.9, 2.84, -0.9, 0.2, 0.04, C.ink, { axis: "z" });
  cyl(2.3, 2.56, -1.3, 0.55, 0.95, C.white);
  cyl(2.3, 3.5, -1.3, 0.55, 0.15, C.white, { r2: 0.15 });
  pipe(
    [
      [2.3, 2.7, -0.8],
      [2.3, 2.7, 0.55],
      [3.42, 2.7, 0.55],
      [3.42, 0, 0.55],
    ],
    0.06,
    C.blue,
  );
  box(-0.6, 0.62, 2.2, 1.7, 0.08, 0.95, C.trunk);
  for (const [a, b] of [
    [-1.3, 1.85],
    [0.1, 1.85],
    [-1.3, 2.55],
    [0.1, 2.55],
  ])
    box(a, 0, b, 0.08, 0.62, 0.08, C.steel, { r: 0.01 });
  box(-0.65, 0.7, 2.2, 1.25, 0.015, 0.72, C.blue, { r: 0.005 });
  for (let i = 0; i < 4; i++) box(-1.1 + i * 0.3, 0.712, 2.2, 0.02, 0.012, 0.5, C.white, { r: 0.004 });
  cyl(0.05, 0.78, 2.05, 0.06, 0.7, C.white, { axis: "z" });
  person(1, 0, 2.2, -1, C.white, true);
  person(-0.7, 0, 1.45, 0.2);
  cone(2.7, 2.6);
  cone(3.4, 2.1);
  palm(3.3, -2.9, 3.6, 0.3);
}

/** A building going up, with its pipes showing. */
function building() {
  ground(C.pave);
  for (let f = 0; f < 5; f++) {
    const y = f * 1.35;
    box(-0.6, y, -0.6, 4.8, 0.18, 3.9, C.conc);
    if (f < 4)
      for (const x of [-2.75, -0.6, 1.55])
        for (const z of [-2.3, 1.1]) box(x, y + 0.18, z, 0.24, 1.17, 0.24, C.conc2, { r: 0.02 });
    if (f < 4) {
      box(-0.6, y + 0.18, -2.35, 4.4, 1.17, 0.1, f < 2 ? C.white : "#dcb98f", { r: 0.01 });
      pipe(
        [
          [-2.3, y + 1.02, -1.6],
          [-2.3, y + 1.02, 0.9],
          [1.2, y + 1.02, 0.9],
        ],
        0.065,
        C.red,
      );
      for (const x of [-1.5, -0.3, 0.8]) {
        cyl(x, y + 0.84, 0.9, 0.03, 0.18, C.red);
        cyl(x, y + 0.82, 0.9, 0.08, 0.03, C.yellow);
      }
      pipe(
        [
          [-1.7, y + 0.45, 1.24],
          [0.4, y + 0.45, 1.24],
          [0.4, y + 0.2, 1.24],
        ],
        0.06,
        C.blue,
      );
    }
  }
  for (const [x, r, c] of [
    [-2.35, 0.1, C.red],
    [-1.95, 0.1, C.blue],
    [1, 0.13, C.grey],
    [1.35, 0.09, C.green],
  ]) {
    pipe(
      [
        [x, 0.05, 1.47],
        [x, 6.4, 1.47],
        [x, 6.4, 0.5],
      ],
      r,
      c,
    );
    for (let f = 0; f < 4; f++) cyl(x, f * 1.35 + 0.95, 1.47, r * 1.4, 0.12, c);
  }
  for (const x of [-2.6, -1.6, -0.5, 0.5, 1.4]) cyl(x, 5.58, -2.2, 0.03, 0.7, C.trunk, { mat: "matte" });
  box(-0.6, 5.6, 1.25, 4.8, 0.06, 0.06, C.yellow, { r: 0.01 });
  box(-0.6, 5.95, 1.25, 4.8, 0.06, 0.06, C.yellow, { r: 0.01 });
  for (const x of [-2.9, -1.3, 0.3, 1.7]) box(x, 5.58, 1.25, 0.06, 0.45, 0.06, C.yellow, { r: 0.01 });
  person(-0.8, 5.58, 0.2, 0.3);
  person(0, 1.53, 0.2, -0.4);
  person(2.7, 0, 1.5, -0.6, C.white, true);
  for (let i = 0; i < 3; i++)
    for (let k = 0; k < 4 - i; k++)
      cyl(2.9, 0.16 + i * 0.27, -2.6 + k * 0.32 + i * 0.16, 0.15, 1.7, [C.blue, C.grey, C.green][i], { axis: "x" });
  cyl(3.3, 0, 2.8, 0.12, 0.55, C.red);
  ball(3.3, 0.58, 2.8, 0.14, C.red, { mat: "gloss" });
  cyl(3.3, 0.38, 2.8, 0.07, 0.42, C.red, { axis: "x" });
  cone(-3.4, 2.7);
  cone(-2.4, 2.9);
  for (const [a, b] of [
    [-0.22, -0.22],
    [0.22, -0.22],
    [-0.22, 0.22],
    [0.22, 0.22],
  ])
    box(2.9 + a, 0, -0.6 + b, 0.07, 7.4, 0.07, C.yellow, { r: 0.01 });
  for (let i = 0; i < 12; i++) {
    box(2.9, i * 0.6 + 0.1, -0.38, 0.62, 0.05, 0.05, C.yellow, { rz: i % 2 ? 0.8 : -0.8, r: 0.01 });
    box(3.12, i * 0.6 + 0.1, -0.6, 0.05, 0.05, 0.62, C.yellow, { rx: i % 2 ? 0.8 : -0.8, r: 0.01 });
  }
}

/** A street with the ground opened up beside it: the working years, one post for each job. */
function trench(profile) {
  const edge = -0.1; // z where the road ends and the dig begins
  const depth = edge + HALF;
  box(0, -0.35, edge - depth / 2, W, 0.35, depth, C.sand, { r: 0.08 });
  box(0, -1.75, edge - depth / 2, W - 0.1, 1.45, depth, C.s1, { r: 0.04 });
  box(0, -1.8, 0, W - 0.1, 0.5, D - 0.1, C.s1, { r: 0.1 });
  layers();
  const floor = -1.3;
  // Laid HDPE pipe with its blue stripe, and an open end waiting for the next length
  const [y, z] = [floor + 0.36, 0.85];
  cyl(-1.1, y, z, 0.3, 5.7, C.black, { axis: "x", seg: 24 });
  box(-1.1, y + 0.2, z + 0.2, 5.7, 0.06, 0.06, C.blue, { r: 0.01 });
  for (const x of [-2.6, -0.4]) {
    cyl(x, y, z, 0.38, 0.4, C.black, { axis: "x", seg: 24 });
    cyl(x, y, z, 0.39, 0.09, C.yellow, { axis: "x", seg: 24 });
  }
  cyl(1.78, y, z, 0.24, 0.04, C.steel, { axis: "x", seg: 24 });
  for (const x of [-3.4, -1.5, 0.6, 1.5]) box(x, floor, z, 0.16, 0.1, 0.8, C.trunk, { r: 0.01 });
  // The road
  box(0, 0, -2, W - 0.3, 0.06, 1.75, C.ink, { r: 0.02 });
  for (let i = 0; i < 6; i++) box(-3.2 + i * 1.28, 0.05, -2, 0.62, 0.03, 0.09, C.white, { r: 0.01 });
  // The excavator
  for (const dz of [-0.5, 0.5]) {
    box(2.2, 0.06, -1.75 + dz, 1.9, 0.42, 0.36, C.black, { r: 0.18 });
    for (const dx of [-0.6, 0, 0.6]) cyl(2.2 + dx, 0.27, -1.75 + dz + 0.16, 0.13, 0.08, C.steel, { axis: "z" });
  }
  box(2.3, 0.52, -1.75, 1.6, 0.5, 1.05, C.yellow, { r: 0.1 });
  box(2.8, 0.95, -1.75, 0.7, 0.45, 1, C.yellow, { r: 0.1 });
  box(1.85, 0.98, -1.95, 0.8, 0.85, 0.6, C.ink, { r: 0.08 });
  box(1.85, 1.8, -1.95, 0.9, 0.08, 0.7, C.yellow);
  beam([1.75, 0.95, -1.3], [1.55, 2.75, -0.55], 0.24, C.yellow);
  beam([1.55, 2.75, -0.55], [2.4, 0.35, 0.75], 0.18, C.yellow);
  beam([1.72, 1.35, -1.2], [1.68, 2.2, -0.75], 0.1, C.steel);
  box(2.45, -0.45, 0.8, 0.62, 0.7, 0.5, C.black, { r: 0.1 });
  for (const dx of [-0.22, 0, 0.22]) box(2.45 + dx, -0.58, 0.92, 0.08, 0.2, 0.1, C.steel, { r: 0.01 });
  // Barriers along the edge, and the crew
  for (const x of [-3.1, -1.3]) {
    box(x, 0.4, -0.35, 1.5, 0.24, 0.07, C.red, { r: 0.02 });
    for (const dx of [-0.45, 0, 0.45]) box(x + dx, 0.4, -0.34, 0.2, 0.24, 0.08, C.white, { r: 0.01 });
    for (const dx of [-0.6, 0.6]) box(x + dx, 0, -0.35, 0.07, 0.5, 0.3, C.steel, { r: 0.01 });
  }
  person(0.7, floor, 2.1, -0.5, C.white, true);
  person(-0.9, floor, 1.75, 2.6);
  person(0.35, 0, -0.6, 0.6);
  cone(3.6, -0.5);
  ball(3.2, floor, 0.4, 0.6, C.s1, { sy: 0.7 });
  ball(3.5, floor, 1.1, 0.4, C.s2, { sy: 0.7 });

  const years = (profile.experience ?? [])
    .map(({ start }) => /^\d{4}/.exec(start)?.[0])
    .filter(Boolean)
    .reverse();
  years.forEach((year, i) => {
    const x = -3.4 + i * (5.2 / Math.max(1, years.length - 1));
    box(x, 0, -3.15, 0.09, 1.5, 0.09, C.steel, { r: 0.01 });
    sign(year, x, 1.65, -3.08, 1.12, 0.52);
  });
}

/** Two big screens and a filming corner. */
function studio(profile) {
  ground(C.pave);
  box(0, 0, -1.2, 7, 0.22, 3.2, C.conc2);
  const sites = (profile.digitalProjects ?? []).slice(0, 2);
  sites.forEach(({ name }, i) => {
    const x = sites.length === 1 ? 0 : -2.15 + i * 3.4;
    for (const dx of [-1, 1]) box(x + dx, 0.2, -1.95, 0.16, 1.2, 0.16, C.steel, { r: 0.02 });
    box(x, 1.1, -1.9, 3.2, 2.3, 0.22, C.ink, { r: 0.09 });
    box(x, 1.24, -1.79, 2.98, 1.72, 0.06, i ? "#ffe3a3" : "#cdeeea", { r: 0.02, mat: "glow" });
    box(x, 2.96, -1.79, 2.98, 0.28, 0.06, C.white, { r: 0.02, mat: "glow" });
    [C.red, C.yellow, C.green].forEach((c, k) => ball(x - 1.3 + k * 0.17, 3.1, -1.75, 0.05, c, { mat: "glow" }));
    // A page in outline: heading, picture, lines of text
    box(x - 0.75, 1.42, -1.76, 1.2, 0.72, 0.04, i ? C.orange : C.teal, { r: 0.02, mat: "glow" });
    for (let k = 0; k < 3; k++)
      box(x + 0.66, 1.95 - k * 0.22, -1.76, 1.25 - k * 0.22, 0.09, 0.04, i ? "#c9974a" : "#6fb5ae", { r: 0.01, mat: "glow" });
    sign(name, x, 2.53, -1.72, 2.6, 0.5, "#24403f", null);
  });
  // Desk with a laptop
  box(-1.7, 0.66, 1.5, 1.9, 0.09, 0.9, C.trunk);
  for (const x of [-2.5, -0.9]) box(x, 0, 1.5, 0.09, 0.67, 0.75, C.steel, { r: 0.01 });
  box(-1.7, 0.75, 1.55, 0.7, 0.04, 0.45, C.steel, { r: 0.01 });
  box(-1.7, 0.78, 1.82, 0.7, 0.46, 0.04, C.steel, { r: 0.01, rx: 0.2 });
  person(-1.7, 0, 0.75, 0.05);
  // Camera on a tripod, pointed at the supervisor
  for (let i = 0; i < 3; i++)
    beam([1.9, 1, 2.3], [1.9 + Math.cos(i * 2.1 + 0.5) * 0.38, 0, 2.3 + Math.sin(i * 2.1 + 0.5) * 0.38], 0.045, C.ink);
  box(1.9, 1, 2.3, 0.28, 0.3, 0.44, C.ink);
  cyl(1.9, 1.15, 2, 0.1, 0.2, C.steel, { axis: "z" });
  ball(2.02, 1.33, 2.4, 0.04, C.red, { mat: "glow" });
  person(1.75, 0, 0.7, 0.05, C.white);
  palm(3.55, -2.9, 3.7, 0.5);
}

/** The pump room. */
function pumpRoom() {
  ground(C.pave);
  box(0, 0, -2.75, 7.2, 2.9, 0.22, C.white);
  box(-3.5, 0, -1.2, 0.22, 2.9, 3.2, C.conc);
  box(0, 2.9, -2.75, 7.4, 0.14, 0.36, C.teal);
  box(-3.5, 2.9, -1.2, 0.36, 0.14, 3.4, C.teal);
  box(0.2, 0, -0.6, 6.4, 0.18, 3.1, C.conc2);
  for (let i = 0; i < 3; i++) {
    const x = -1.9 + i * 1.75;
    box(x, 0.18, 0.1, 0.95, 0.14, 1.7, C.ink);
    cyl(x, 0.72, 0.45, 0.36, 0.95, C.blue, { axis: "z", seg: 28 });
    for (let k = 0; k < 5; k++) cyl(x, 0.72, 0.1 + k * 0.17, 0.4, 0.05, C.blue, { axis: "z", seg: 28 });
    cyl(x, 0.72, 0.98, 0.3, 0.1, C.ink, { axis: "z" });
    cyl(x, 0.72, -0.5, 0.48, 0.34, C.teal, { axis: "z", seg: 28 });
    pipe(
      [
        [x, 1.1, -0.5],
        [x, 2.1, -0.5],
        [x, 2.1, -1.5],
      ],
      0.15,
      C.blue,
    );
    cyl(x, 1.35, -0.5, 0.24, 0.1, C.steel);
    cyl(x, 1.75, -0.5, 0.24, 0.1, C.steel);
    cyl(x, 1.45, -0.5, 0.21, 0.3, C.red);
    pipe(
      [
        [x, 0.72, -0.7],
        [x, 0.72, -1.9],
      ],
      0.15,
      C.green,
    );
  }
  pipe(
    [
      [-2.9, 2.1, -1.55],
      [2.9, 2.1, -1.55],
      [2.9, 0.1, -1.55],
    ],
    0.24,
    C.blue,
  );
  pipe(
    [
      [-2.9, 0.72, -2],
      [2.4, 0.72, -2],
    ],
    0.22,
    C.green,
  );
  cyl(-2.95, 2.1, -1.55, 0.32, 0.1, C.steel, { axis: "x" });
  cyl(2.45, 0.72, -2, 0.32, 0.1, C.steel, { axis: "x" });
  for (const x of [-0.15, 1.6]) {
    cyl(x - 0.88, 2.1, -1.55, 0.32, 0.08, C.steel, { axis: "x" });
  }
  for (const x of [-1.02, 0.72]) {
    cyl(x, 2.55, -1.55, 0.15, 0.07, C.steel);
    cyl(x, 2.3, -1.55, 0.05, 0.3, C.steel);
  }
  cyl(3.1, 0.1, 0.6, 0.55, 1.5, C.red, { seg: 28 });
  ball(3.1, 1.6, 0.6, 0.55, C.red, { sy: 0.6, mat: "gloss" });
  cyl(3.1, 1.85, 0.6, 0.08, 0.25, C.steel);
  box(-2.9, 0, 0.9, 0.8, 1.7, 0.5, C.conc, { r: 0.05 });
  box(-2.9, 0.95, 1.16, 0.55, 0.4, 0.03, C.ink, { r: 0.01 });
  for (const [i, c] of [C.green, C.yellow, C.red].entries()) ball(-3.1 + i * 0.2, 0.75, 1.16, 0.06, c, { mat: "glow" });
  box(-2.2, 0.8, 2.45, 2.5, 0.1, 0.9, C.trunk);
  for (const x of [-3.3, -1.1]) box(x, 0, 2.45, 0.1, 0.8, 0.8, C.steel);
  [C.copper, C.green, C.grey, C.black].forEach((c, i) => {
    cyl(-2.4 + i * 0.1, 1, 2.15 + i * 0.19, 0.08, 1.5, c, { axis: "x" });
  });
  wheel(-1.3, 1.17, 2.5, 0.22);
  person(0.3, 0, 2.3, -0.35, C.white, true);
  person(1.55, 0, 1.7, -2.4);
}

/** Middle of the garden tap, measured from its block. */
export const TAP = V(0.9, 0, 1.5);

/** The finished house, where the water arrives. */
function garden() {
  ground(C.pave);
  box(-1.2, 0, -2, 4.6, 2.3, 2.3, C.conc, { r: 0.08 });
  box(-2.1, 2.3, -2.1, 2.7, 1.8, 2, C.white, { r: 0.08 });
  box(-1.2, 2.3, -0.9, 4.8, 0.16, 0.3, C.sand);
  box(-2.1, 4.1, -2.1, 2.95, 0.18, 2.25, C.sand);
  for (const x of [-2.7, -1.9, -1.1]) {
    box(x, 0.5, -0.86, 0.5, 1.2, 0.06, C.trunk);
    box(x, 0.56, -0.83, 0.38, 1.08, 0.06, "#ffcf70", { r: 0.01, mat: "glow" });
    box(x, 0.56, -0.79, 0.04, 1.08, 0.04, C.trunk, { r: 0.01 });
    box(x, 1.05, -0.79, 0.38, 0.04, 0.04, C.trunk, { r: 0.01 });
  }
  for (const x of [-2.7, -1.6]) {
    box(x, 2.85, -1.12, 0.6, 0.9, 0.06, C.trunk);
    box(x, 2.9, -1.09, 0.48, 0.8, 0.06, "#ffcf70", { r: 0.01, mat: "glow" });
  }
  box(0.1, 0, -0.86, 0.8, 1.7, 0.08, C.teal);
  box(0.3, 0, 1.55, 5.2, 0.32, 2.7, C.white, { r: 0.1 });
  box(0.3, 0.2, 1.55, 4.8, 0.14, 2.3, "#1b7f95", { r: 0.05 });
  palm(-3.3, 1.6, 2.9);
  palm(3.2, -2.4, 3.6, 0.3);
  palm(2.4, -2.9, 2.6, 0.8);
  for (const [x, z] of [
    [-3.4, 2.9],
    [3.4, 2.95],
    [3.4, 0.1],
    [-2.9, 0.1],
  ]) {
    box(x, 0, z, 0.3, 0.1, 0.3, C.ink);
    box(x, 0.1, z, 0.2, 0.36, 0.2, "#ffc95c", { r: 0.02, mat: "glow" });
    box(x, 0.46, z, 0.3, 0.08, 0.3, C.ink);
  }
  person(-2.9, 0, 0.8, 0.8, C.white);
  /* a string of lamps between the palms */
  {
    const c = new QuadraticBezierCurve3(V(-3.1, 2.7, 1.6), V(0.2, 3.1, 3.2), V(3.4, 3.3, -2.2));
    pipe(
      c.getPoints(14).map((q) => q.toArray()),
      0.02,
      C.ink,
      { collar: false },
    );
    for (let i = 1; i < 12; i++) {
      const q = c.getPoint(i / 12);
      ball(q.x, q.y - 0.12, q.z, 0.09, "#ffdf8c", { mat: "glow" });
    }
  }
  /* the tap */
  cyl(TAP.x + 0.95, 3.1, TAP.z, 0.36, 0.5, C.copper, { axis: "x", seg: 28 });
  cyl(TAP.x + 1.2, 3.1, TAP.z, 0.48, 0.14, C.yellow, { axis: "x", seg: 28 });
  pipe(
    [
      [TAP.x + 1, 3.1, TAP.z],
      [TAP.x, 3.1, TAP.z],
      [TAP.x, 2.3, TAP.z],
    ],
    0.3,
    C.copper,
    { collar: false },
  );
  cyl(TAP.x, 2.2, TAP.z, 0.36, 0.16, C.yellow, { seg: 28 });
  cyl(TAP.x + 0.55, 3.3, TAP.z, 0.12, 0.55, C.steel);
  put(new TorusGeometry(0.42, 0.08, 10, 28).rotateX(Math.PI / 2).translate(TAP.x + 0.55, 3.86, TAP.z), C.red, "gloss");
  box(TAP.x + 0.55, 3.82, TAP.z, 0.8, 0.07, 0.09, C.red, { mat: "gloss" });
  box(TAP.x + 0.55, 3.82, TAP.z, 0.09, 0.07, 0.8, C.red, { mat: "gloss" });
}

/**
 * The blocks from the top down. Each stands for the page section
 * with the same id. The water pipe enters it at x = inlet.
 */
export const PLOTS = [
  { id: "top", at: V(-3, 18.5, -11), build: waterTower },
  { id: "about", at: V(5, 12.6, -7.4), build: siteOffice, inlet: 2.4, tag: V(0.7, 3.7, 0) },
  { id: "projects", at: V(-5, 6.4, -3.8), build: building, inlet: -2.2, tag: V(-0.6, 7, 0) },
  { id: "experience", at: V(5.2, 0.8, -0.2), build: trench, inlet: 1.8, tag: V(-1.4, 2.7, -3) },
  { id: "online", at: V(-5, -5, 3.4), build: studio, inlet: -1.4, tag: V(0, 4.3, -1.9) },
  { id: "skills", at: V(5.5, -11, 7), build: pumpRoom, inlet: 2.4, tag: V(0, 3.9, 0) },
  { id: "contact", at: V(-3, -17, 10.6), build: garden, tag: V(-1.6, 4.9, 0) },
];

/** Builds every block. Returns the merged shapes and the signs that still need text. */
export function buildPlots(profile) {
  signs = [];
  const written = [];
  const shapes = collect(() => {
    for (const { at, build } of PLOTS) {
      placeAt(at);
      build(profile);
      written.push(...signs.map((s) => ({ ...s, at: V(...s.at).add(at) })));
      signs = [];
    }
  });
  return { shapes, signs: written };
}

/** The path of the one pipe that carries the water from the tower, through every block, to the tap. */
export function waterway() {
  const face = ({ at }) => at.z + HALF + 0.06;
  const first = PLOTS[0],
    last = PLOTS.at(-1);
  const points = [
    [-0.3, 0.5],
    [-1.05, 0.5],
    [-1.05, 0],
  ].map(([y, z]) => V(first.at.x - 0.8, first.at.y + y, face(first) - z));
  PLOTS.slice(0, -2).forEach((plot, i) => {
    const next = PLOTS[i + 1],
      y = plot.at.y - 1.05,
      z = face(next) - 0.75;
    const x = next.inlet,
      under = next.at.y - 1.05;
    points.push(V(x, y, face(plot)), V(x, y, z), V(x, under, z), V(x, under, face(next)));
  });
  const from = PLOTS.at(-2),
    y = from.at.y - 1.05,
    z = last.at.z + TAP.z,
    x = last.at.x + TAP.x;
  points.push(V(x + 3.2, y, face(from)), V(x + 3.2, y, z), V(x + 3.2, last.at.y + 3.1, z), V(x + 1.2, last.at.y + 3.1, z));
  return { points, path: curve(points, 0.5) };
}
