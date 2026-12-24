// The 3D pipework behind the page. One world unit is one CSS pixel and the pipe
// axis lies at z = 0, so the pipes line up with the text whatever the eye does.
// The page works without this file: styles.css then draws a flat pipe instead.

import {
  ACESFilmicToneMapping, BoxGeometry, CanvasTexture, CircleGeometry, Color,
  CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight,
  InstancedMesh, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, Path, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  Scene, ShadowMaterial, Shape, SphereGeometry, SRGBColorSpace, TorusGeometry,
  Vector2, Vector3, WebGLRenderer,
} from "./vendor/three.min.js";

const TAU = Math.PI * 2;
const NEAR = 100;
const FAR = 4000;
const OVERSCAN = 0.2; // extra canvas above and below, so fast scrolling shows no gap

const calm = matchMedia("(prefers-reduced-motion: reduce)");

const holder = document.createElement("div");
holder.className = "scene";
holder.setAttribute("aria-hidden", "true");

const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
holder.append(renderer.domElement);

const scene = new Scene();
const camera = new PerspectiveCamera();
camera.matrixAutoUpdate = false;

/* Light ------------------------------------------------------------------ */

function studioReflections() {
  const studio = new Scene();
  studio.background = new Color(0x8b93a3);
  const lamp = (x, y, z, w, h, brightness) => {
    const mesh = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(brightness, brightness, brightness) }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };
  lamp(-4, 6, 5, 7, 2.5, 9);
  lamp(7, 2, 4, 1.5, 7, 5);
  lamp(0, -6, 3, 9, 3, 0.25);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(studio, 0.03);
  generator.dispose();
  return texture;
}

scene.environment = studioReflections();
scene.environmentIntensity = 0.75;
scene.add(new HemisphereLight(0xffffff, 0xb9c0cc, 0.6));

const sun = new DirectionalLight(0xffffff, 2.4);
sun.castShadow = true;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 1.5;
sun.shadow.radius = 5;
scene.add(sun, sun.target);

const wall = new Mesh(new PlaneGeometry(1, 1), new ShadowMaterial({ color: 0x1a1d35, opacity: 0.24 }));
wall.receiveShadow = true;
scene.add(wall);

/* Materials and shared shapes --------------------------------------------- */

const paint = (color, metalness, roughness, extra) =>
  new MeshStandardMaterial({ color, metalness, roughness, ...extra });

const MATERIAL = {
  red: paint(0xd02a14, 0.15, 0.3),
  steel: paint(0xaeb6c2, 0.95, 0.28),
  dark: paint(0x262b4d, 0.5, 0.35),
  brass: paint(0xe3a437, 0.95, 0.25),
  face: paint(0xffffff, 0, 0.6),
  bulb: paint(0xe5321b, 0, 0.1, { emissive: 0x7a1206 }),
  water: paint(0x1787d8, 0.1, 0.12, { emissive: 0x06436f }),
  bubble: paint(0xe4f6ff, 0, 0.1, { emissive: 0x6fb7dd }),
  glass: paint(0xdff1ff, 0.2, 0.04, { transparent: true, opacity: 0.28, depthWrite: false }),
};

const SHAPE = {
  tube: new CylinderGeometry(1, 1, 1, 32),
  hex: new CylinderGeometry(1, 1, 1, 6),
  ball: new SphereGeometry(1, 24, 16),
  bead: new SphereGeometry(1, 10, 8),
  box: new BoxGeometry(1, 1, 1),
};

const UP = new Vector3(0, 1, 0);

/** A fixed, random-looking number from 0 to 1 for each drop or bubble. */
const scatter = (i, salt) => Math.abs(Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453) % 1;

function solid(geometry, material, { cast = true, receive = true } = {}) {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/** A cylinder from one point to another. */
function rod(from, to, radius, material, { shape = SHAPE.tube, ...options } = {}) {
  const mesh = solid(shape, material, options);
  const direction = to.clone().sub(from);
  mesh.position.copy(from).addScaledVector(direction, 0.5);
  mesh.scale.set(radius, direction.length(), radius);
  mesh.quaternion.setFromUnitVectors(UP, direction.normalize());
  return mesh;
}

const at = (x, y, z = 0) => new Vector3(x, y, z);

/* Pipework ----------------------------------------------------------------- */

/** Two bolted plates across a pipe that runs along `direction`. */
function flange(center, direction, r) {
  const group = new Group();
  for (const side of [-1, 1]) {
    group.add(rod(
      center.clone().addScaledVector(direction, side * r * 0.08),
      center.clone().addScaledVector(direction, side * r * 0.42),
      r * 1.75, MATERIAL.red,
    ));
  }
  const across = new Vector3(-direction.y, direction.x, 0);
  const outward = at(0, 0, 1);
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) / 8 * TAU;
    const spot = center.clone()
      .addScaledVector(across, Math.cos(angle) * r * 1.42)
      .addScaledVector(outward, Math.sin(angle) * r * 1.42);
    group.add(rod(
      spot.clone().addScaledVector(direction, -r * 0.65),
      spot.clone().addScaledVector(direction, r * 0.65),
      r * 0.2, MATERIAL.steel, { shape: SHAPE.hex },
    ));
  }
  return group;
}

function sleeve(center, direction, r, length = 0.7) {
  return rod(
    center.clone().addScaledVector(direction, -r * length / 2),
    center.clone().addScaledVector(direction, r * length / 2),
    r * 1.25, MATERIAL.red,
  );
}

/** A quarter bend at `corner`, coming in along `into` and leaving along `out`. */
function elbow(corner, into, out, r) {
  const bend = r * 2.4;
  const group = new Group();
  const torus = solid(new TorusGeometry(bend, r, 20, 24, Math.PI / 2), MATERIAL.red);
  torus.position.copy(corner).addScaledVector(into, -bend).addScaledVector(out, bend);
  const start = Math.atan2(-out.y, -out.x);
  const end = Math.atan2(into.y, into.x);
  const counterclockwise = Math.sin(end - start) > 0;
  torus.rotation.z = counterclockwise ? start : end;
  group.add(
    torus,
    sleeve(corner.clone().addScaledVector(into, -bend), into, r),
    sleeve(corner.clone().addScaledVector(out, bend), out, r),
  );
  return group;
}

/** A bracket that holds the pipe to the wall. */
function clamp(center, direction, r) {
  const group = new Group();
  group.add(
    rod(center.clone().addScaledVector(direction, -r * 0.35),
      center.clone().addScaledVector(direction, r * 0.35), r * 1.14, MATERIAL.steel),
    rod(center.clone().setZ(-r * 2.6), center, r * 0.4, MATERIAL.steel),
  );
  return group;
}

/** A see-through length of pipe with water and bubbles running along it. */
function sightGlass(from, to, r, animate) {
  const group = new Group();
  const direction = to.clone().sub(from);
  const length = direction.length();
  direction.normalize();
  const across = new Vector3(-direction.y, direction.x, 0);

  const water = rod(from, to, r * 0.62, MATERIAL.water, { receive: false });
  const glass = rod(from, to, r * 1.05, MATERIAL.glass, { cast: false, receive: false });
  glass.renderOrder = 2;
  group.add(water, glass, flange(from, direction, r), flange(to, direction, r));

  const count = Math.max(8, Math.round(length / r * 1.6));
  const bubbles = new InstancedMesh(SHAPE.bead, MATERIAL.bubble, count);
  bubbles.frustumCulled = false;
  group.add(bubbles);
  const marker = new Object3D();
  animate((time) => {
    for (let i = 0; i < count; i++) {
      const seed = scatter(i, 1);
      const travelled = (seed + time * (0.16 + 0.1 * scatter(i, 2)) * 150 / length) % 1;
      const angle = scatter(i, 3) * TAU + time * 1.5;
      const lane = r * (0.55 + 0.2 * Math.sin(i * 7));
      marker.position.copy(from)
        .addScaledVector(direction, travelled * length)
        .addScaledVector(across, Math.cos(angle) * lane);
      marker.position.z += Math.abs(Math.sin(angle)) * lane + r * 0.1;
      marker.scale.setScalar(r * (0.07 + 0.11 * scatter(i, 4)));
      marker.updateMatrix();
      bubbles.setMatrixAt(i, marker.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
  });
  return group;
}

/* Fittings: each is built around its own origin on the pipe axis. `r` is the
   pipe radius and `room` the free height below the axis. ---------------------- */

const RIGHT = at(1, 0);
const DOWN = at(0, -1);

function handwheel(radius, material) {
  const wheel = new Group();
  wheel.add(solid(new TorusGeometry(radius, radius * 0.11, 14, 48), material));
  for (let i = 0; i < 5; i++) {
    const angle = i / 5 * TAU;
    wheel.add(rod(at(0, 0), at(Math.cos(angle) * radius, Math.sin(angle) * radius), radius * 0.075, material));
  }
  wheel.add(rod(at(0, 0, -radius * 0.14), at(0, 0, radius * 0.18), radius * 0.2, material));
  wheel.add(rod(at(0, 0, 0), at(0, 0, radius * 0.3), radius * 0.1, MATERIAL.steel, { shape: SHAPE.hex }));
  return wheel;
}

function gateValve(r, room, animate) {
  const group = new Group();
  const body = solid(SHAPE.ball, MATERIAL.dark);
  body.scale.set(r * 2, r * 1.9, r * 1.8);
  group.add(body, flange(at(-r * 2.6, 0), RIGHT, r), flange(at(r * 2.6, 0), RIGHT, r));
  group.add(rod(at(-r * 2.4, 0), at(r * 2.4, 0), r * 1.2, MATERIAL.dark));

  const top = new Group();
  top.rotation.set(-0.75, 0.3, 0);
  top.add(
    rod(at(0, 0, 0), at(0, 0, r * 2.5), r * 1.15, MATERIAL.dark),
    rod(at(0, 0, r * 2.4), at(0, 0, r * 2.9), r * 1.5, MATERIAL.dark, { shape: SHAPE.hex }),
    rod(at(0, 0, r * 2.8), at(0, 0, r * 5.2), r * 0.3, MATERIAL.steel),
  );
  const wheel = handwheel(r * 3, MATERIAL.brass);
  wheel.position.z = r * 4.8;
  top.add(wheel);
  group.add(top);
  animate((time) => { wheel.rotation.z = -time * 0.9; });
  return group;
}

function dialTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const draw = canvas.getContext("2d");
  draw.fillStyle = "#fff";
  draw.fillRect(0, 0, size, size);
  draw.translate(size / 2, size / 2);
  draw.lineCap = "round";
  draw.lineWidth = 26;
  draw.strokeStyle = "#c8321c";
  draw.beginPath();
  draw.arc(0, 0, 196, Math.PI * 0.05, Math.PI * 0.25);
  draw.stroke();
  draw.fillStyle = draw.strokeStyle = "#1a1d35";
  draw.font = "700 50px 'Anek Bangla', sans-serif";
  draw.textAlign = "center";
  draw.textBaseline = "middle";
  for (let i = 0; i <= 20; i++) {
    const angle = Math.PI * (0.75 + 1.5 * i / 20);
    const major = i % 4 === 0;
    draw.lineWidth = major ? 12 : 6;
    draw.beginPath();
    draw.moveTo(Math.cos(angle) * 212, Math.sin(angle) * 212);
    draw.lineTo(Math.cos(angle) * (major ? 176 : 190), Math.sin(angle) * (major ? 176 : 190));
    draw.stroke();
    if (major) draw.fillText(String(i / 2), Math.cos(angle) * 134, Math.sin(angle) * 134);
  }
  draw.font = "600 42px 'Anek Bangla', sans-serif";
  draw.fillText("bar", 0, 110);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function pressureGauge(r, room, animate) {
  const group = new Group();
  const size = r * 4;
  const lift = r * 1.6;
  group.add(sleeve(at(0, 0), RIGHT, r, 3));
  group.add(rod(at(0, 0), at(0, lift + size * 0.2, r * 1.2), r * 0.5, MATERIAL.brass));
  group.add(rod(at(0, r * 1.1), at(0, r * 1.7, r * 0.4), r * 0.8, MATERIAL.brass, { shape: SHAPE.hex }));

  const dial = new Group();
  dial.position.set(0, lift, r * 1.8);
  dial.rotation.set(-0.12, -0.28, 0);
  dial.add(rod(at(0, 0, -r * 0.7), at(0, 0, r * 0.5), size, MATERIAL.dark));
  const rim = solid(new TorusGeometry(size, r * 0.32, 16, 56), MATERIAL.brass);
  rim.position.z = r * 0.55;
  const face = solid(new CircleGeometry(size * 0.98, 56),
    paint(0xffffff, 0, 0.6, { map: dialTexture() }), { cast: false });
  face.position.z = r * 0.52;
  const needle = new Group();
  needle.position.z = r * 0.72;
  const pointer = solid(SHAPE.box, MATERIAL.red);
  pointer.scale.set(size * 0.95, size * 0.06, r * 0.1);
  pointer.position.x = size * 0.28;
  needle.add(pointer, rod(at(0, 0, -r * 0.1), at(0, 0, r * 0.2), size * 0.1, MATERIAL.dark));
  dial.add(rim, face, needle);
  group.add(dial);
  animate((time) => {
    const pressure = 0.6 + 0.24 * Math.sin(time * 0.8) + 0.02 * Math.sin(time * 9);
    needle.rotation.z = -Math.PI * (0.75 + 1.5 * pressure);
  });
  return group;
}

function pump(r, room, animate) {
  const group = new Group();
  const size = r * 3.7;
  group.add(
    rod(at(0, 0, -r * 1.4), at(0, 0, r * 0.3), size, MATERIAL.dark),
    flange(at(-size - r * 0.6, 0), RIGHT, r),
    flange(at(size + r * 0.6, 0), RIGHT, r),
  );
  const rim = solid(new TorusGeometry(size, r * 0.75, 18, 56), MATERIAL.red);
  rim.position.z = r * 0.3;
  group.add(rim);
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) / 8 * TAU;
    const x = Math.cos(angle) * size;
    const y = Math.sin(angle) * size;
    group.add(rod(at(x, y, r * 0.8), at(x, y, r * 1.3), r * 0.3, MATERIAL.steel, { shape: SHAPE.hex }));
  }

  const blade = new Shape();
  blade.moveTo(0.18, -0.08);
  blade.quadraticCurveTo(0.6, -0.3, 0.86, 0.12);
  blade.lineTo(0.78, 0.3);
  blade.quadraticCurveTo(0.5, 0, 0.16, 0.12);
  const bladeShape = new ExtrudeGeometry(blade, { depth: 0.2, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  const impeller = new Group();
  for (let i = 0; i < 6; i++) {
    const fin = solid(bladeShape, MATERIAL.brass);
    fin.scale.setScalar(size * 0.95);
    fin.rotation.z = i / 6 * TAU;
    impeller.add(fin);
  }
  impeller.add(rod(at(0, 0, 0), at(0, 0, r * 1.5), r * 0.9, MATERIAL.brass));
  impeller.add(rod(at(0, 0, r * 1.4), at(0, 0, r * 1.9), r * 0.45, MATERIAL.steel, { shape: SHAPE.hex }));
  impeller.position.z = r * 0.35;
  group.add(impeller);
  animate((time) => { impeller.rotation.z = -time * 3.2; });
  return group;
}

/** Drops that fall from `sources` in an endless loop. `path` places one drop. */
function drops(count, size, path, animate) {
  const mesh = new InstancedMesh(SHAPE.bead, MATERIAL.water, count);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  const marker = new Object3D();
  animate((time) => {
    for (let i = 0; i < count; i++) {
      const scale = path(marker.position, i, time);
      marker.scale.set(size * scale, size * scale * 1.35, size * scale);
      marker.updateMatrix();
      mesh.setMatrixAt(i, marker.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return mesh;
}

function sprinkler(r, room, animate) {
  const group = new Group();
  const neck = -r * 2;
  const plate = -r * 4.6;
  group.add(
    sleeve(at(0, 0), RIGHT, r, 2.4),
    rod(at(0, 0), at(0, neck), r * 0.62, MATERIAL.brass),
    rod(at(0, neck + r * 0.5), at(0, neck - r * 0.3), r * 0.95, MATERIAL.brass, { shape: SHAPE.hex }),
    rod(at(0, neck - r * 0.3), at(0, plate + r * 0.4), r * 0.2, MATERIAL.bulb),
  );
  const arms = solid(new TorusGeometry(r * 1.05, r * 0.17, 10, 36), MATERIAL.brass);
  arms.scale.y = 1.05;
  arms.position.y = (neck + plate) / 2;
  group.add(arms);
  const deflector = new Group();
  deflector.position.y = plate;
  deflector.add(rod(at(0, -r * 0.06), at(0, r * 0.06), r * 1.1, MATERIAL.brass));
  for (let i = 0; i < 12; i++) {
    const tooth = solid(SHAPE.box, MATERIAL.brass);
    const angle = i / 12 * TAU;
    tooth.scale.set(r * 0.7, r * 0.1, r * 0.26);
    tooth.position.set(Math.cos(angle) * r * 1.35, 0, Math.sin(angle) * r * 1.35);
    tooth.rotation.y = -angle;
    deflector.add(tooth);
  }
  group.add(deflector);

  const fall = room + plate;
  group.add(drops(44, r * 0.17, (position, i, time) => {
    const life = (time * 0.75 + scatter(i, 1)) % 1;
    const angle = scatter(i, 2) * TAU;
    const reach = r * (2.5 + 5 * scatter(i, 3)) * life + r * 1.3;
    position.set(
      Math.cos(angle) * reach,
      plate + r * 0.8 * Math.sin(life * 2.2) - fall * life * life,
      Math.abs(Math.sin(angle)) * reach * 0.7, // in front of the wall
    );
    return life > 0.85 ? (1 - life) / 0.15 : 1;
  }, animate));
  return group;
}

function tap(r, room, animate) {
  const group = new Group();
  const reach = r * 3.4;
  group.add(
    flange(at(0, 0), RIGHT, r),
    rod(at(r * 0.4, 0), at(reach, 0), r * 0.95, MATERIAL.brass),
  );
  const spout = solid(new TorusGeometry(r * 1.9, r * 0.8, 18, 24, Math.PI / 2), MATERIAL.brass);
  spout.position.set(reach, -r * 1.9);
  const mouth = reach + r * 1.9;
  const lip = -r * 3;
  group.add(
    spout,
    rod(at(mouth, -r * 1.8), at(mouth, lip), r * 0.8, MATERIAL.brass),
    rod(at(mouth, lip + r * 0.3), at(mouth, lip - r * 0.1), r * 1.02, MATERIAL.brass),
    rod(at(r * 2, 0), at(r * 2, r * 2.1), r * 0.7, MATERIAL.brass, { shape: SHAPE.hex }),
    rod(at(r * 2, r * 2), at(r * 2, r * 2.8), r * 0.3, MATERIAL.steel),
  );
  const handle = new Group();
  handle.position.set(r * 2, r * 3);
  handle.add(rod(at(-r * 1.9, 0), at(r * 1.9, 0), r * 0.36, MATERIAL.red));
  handle.add(rod(at(0, 0, -r * 1.9), at(0, 0, r * 1.9), r * 0.36, MATERIAL.red));
  for (const [x, z] of [[-1.9, 0], [1.9, 0], [0, -1.9], [0, 1.9]]) {
    const knob = solid(SHAPE.ball, MATERIAL.red);
    knob.scale.setScalar(r * 0.55);
    knob.position.set(x * r, 0, z * r);
    handle.add(knob);
  }
  group.add(handle);
  animate((time) => { handle.rotation.y = 0.5 + 0.5 * Math.sin(time * 0.9); });

  const fall = room + lip;
  group.add(drops(3, r * 0.42, (position, i, time) => {
    const life = (time * 0.55 + i / 3) % 1;
    const swelling = Math.min(life / 0.4, 1);
    const falling = Math.max(life - 0.4, 0) / 0.6;
    position.set(mouth, lip - r * 0.35 * swelling - fall * falling * falling, 0);
    return falling > 0.9 ? (1 - falling) * 10 : swelling;
  }, animate));
  return group;
}

/** A bolted ring around the photo, with a brass bezel that keeps turning. */
function porthole(radius, animate) {
  const group = new Group();
  const thickness = radius * 0.1;
  const plate = new Shape().absarc(0, 0, radius * 1.34, 0, TAU);
  plate.holes.push(new Path().absarc(0, 0, radius * 0.9, 0, TAU));
  const ring = solid(new ExtrudeGeometry(plate, {
    depth: thickness, curveSegments: 72, bevelSize: radius * 0.025, bevelThickness: radius * 0.025, bevelSegments: 4,
  }), MATERIAL.red);
  ring.position.z = -thickness;
  group.add(ring);
  for (let i = 0; i < 12; i++) {
    const angle = (i + 0.5) / 12 * TAU;
    const x = Math.cos(angle) * radius * 1.23;
    const y = Math.sin(angle) * radius * 1.23;
    group.add(
      rod(at(x, y, 0), at(x, y, radius * 0.05), radius * 0.075, MATERIAL.steel),
      rod(at(x, y, 0), at(x, y, radius * 0.12), radius * 0.052, MATERIAL.steel, { shape: SHAPE.hex }),
    );
  }
  const bezel = new Group();
  const profile = [[1.13, 0], [1.12, 0.07], [1.08, 0.11], [1.02, 0.11], [0.97, 0.07], [0.96, 0]]
    .map(([x, y]) => new Vector2(x * radius, y * radius));
  const band = solid(new LatheGeometry(profile, 72), MATERIAL.brass);
  band.rotation.x = Math.PI / 2;
  bezel.add(band);
  for (let i = 0; i < 24; i++) {
    const angle = i / 24 * TAU;
    const notch = solid(SHAPE.box, MATERIAL.brass);
    notch.scale.set(radius * 0.13, radius * 0.05, radius * 0.05);
    notch.position.set(Math.cos(angle) * radius * 1.055, Math.sin(angle) * radius * 1.055, radius * 0.115);
    notch.rotation.z = angle;
    bezel.add(notch);
  }
  group.add(bezel);
  animate((time) => { bezel.rotation.z = time * 0.25; });
  return group;
}

const FITTING = { valve: gateValve, gauge: pressureGauge, pump, sprinkler, tap };

/* Laying the pipes along the page ------------------------------------------- */

let world = new Group();
let moving = [];
let page = { width: 0, height: 0, view: 0, canvas: 0 };
let time = 0;

function layPipes() {
  world.traverse((node) => {
    if (node.isInstancedMesh) node.dispose();
    if (node.geometry && !Object.values(SHAPE).includes(node.geometry)) node.geometry.dispose();
  });
  scene.remove(world);
  world = new Group();
  moving = [];

  const { width } = page;
  const wide = width >= 800;
  const r = wide ? 15 : 10;
  const place = (element) => {
    const box = element.getBoundingClientRect();
    const top = -(box.top + scrollY);
    return { x: box.left + box.width / 2, y: top - box.height / 2, top, bottom: top - box.height, size: box.width };
  };
  // Every moving part notes where it is, so that it only runs while on screen.
  const animateAt = (top, bottom) => (step) => moving.push({ top: top + 60, bottom: bottom - 60, step });
  const straight = (from, to) => world.add(rod(from, to, r, MATERIAL.red));

  const riser = probe.offsetLeft;
  const bands = [...document.querySelectorAll("main > section:not([hidden]) .band")].map((element) => ({
    ...place(element), fitting: element.dataset.fitting,
  }));
  if (!bands.length) return;
  const edge = width + 160;
  const bend = r * 2.4;
  const first = bands[0];
  const last = bands.at(-1);

  // The riser, held to the wall every so often
  straight(at(riser, first.y - bend), at(riser, last.y + bend));
  world.add(elbow(at(riser, first.y), at(-1, 0), DOWN, r), elbow(at(riser, last.y), DOWN, RIGHT, r));
  for (let i = 1; i < bands.length; i++) {
    const from = bands[i - 1].y;
    const gap = from - bands[i].y;
    const count = Math.max(1, Math.round(gap / 420));
    for (let k = 0; k < count; k++) world.add(clamp(at(riser, from - gap * (k + 0.5) / count), DOWN, r));
  }

  // One branch above every heading
  for (const band of bands) {
    const { y, bottom, fitting } = band;
    const animate = animateAt(band.top, bottom);
    const glassFrom = riser + (wide ? width * 0.09 : 50);
    const glassTo = glassFrom + (wide ? width * 0.2 : width * 0.24);
    const spot = width * (wide ? 0.55 : 0.7);
    const start = band === first || band === last ? riser + bend : riser;

    if (band !== first && band !== last) {
      world.add(sleeve(at(riser, y), DOWN, r, 3.4), sleeve(at(riser + r * 1.5, y), RIGHT, r, 1));
    }
    straight(at(start, y), at(glassFrom, y));
    world.add(sightGlass(at(glassFrom, y), at(glassTo, y), r, animate));
    straight(at(glassTo, y), at(band === last ? spot : edge, y));

    const spots = fitting === "sprinkler" && wide ? [spot - width * 0.12, spot, spot + width * 0.12] : [spot];
    for (const x of spots) {
      const part = FITTING[fitting](r, y - bottom, animate);
      part.position.set(x, y, 0);
      world.add(part);
    }
    if (band !== last) world.add(clamp(at(width * (wide ? 0.72 : 0.93), y), RIGHT, r));
  }

  // The photo's ring is fed from the side on phones and drains into the main on wide screens
  const photo = document.querySelector(".photo:not([hidden])");
  if (photo) {
    const spot = place(photo);
    const radius = spot.size / 2;
    const animate = animateAt(spot.top + radius, wide ? first.top : spot.bottom - radius);
    const ring = porthole(radius, animate);
    ring.position.set(spot.x, spot.y, 0);
    world.add(ring);
    if (wide) {
      const outlet = spot.y - radius * 1.3;
      const room = outlet - first.y;
      world.add(sleeve(at(spot.x, first.y), RIGHT, r, 3.4), sleeve(at(spot.x, first.y + r * 1.5), DOWN, r, 1));
      if (room > r * 16) {
        const glassTop = outlet - room * 0.25;
        const glassBottom = glassTop - Math.min(room * 0.45, 260);
        straight(at(spot.x, outlet), at(spot.x, glassTop));
        world.add(sightGlass(at(spot.x, glassTop), at(spot.x, glassBottom), r, animate));
        straight(at(spot.x, glassBottom), at(spot.x, first.y));
      } else {
        straight(at(spot.x, outlet), at(spot.x, first.y));
      }
    } else {
      const inlet = spot.x + radius * 1.3;
      const glassFrom = width - 18;
      const glassTo = inlet + 22;
      straight(at(edge, spot.y), at(glassFrom, spot.y));
      world.add(sightGlass(at(glassFrom, spot.y), at(glassTo, spot.y), r, animate));
      straight(at(glassTo, spot.y), at(inlet - 10, spot.y));
    }
  }

  wall.position.z = -r * 2.6;
  scene.add(world);
}

/* Drawing -------------------------------------------------------------------- */

const pointer = { x: 0, y: 0, easedX: 0, easedY: 0 };

function draw() {
  const { width, height, view, canvas } = page;
  const top = Math.max(0, Math.min(scrollY - view * OVERSCAN, height - canvas));
  renderer.domElement.style.transform = `translateY(${top}px)`;

  // The eye moves, the plane of the page stays put: that is what gives the depth.
  const distance = Math.min(1100, Math.max(700, view));
  const sway = calm.matches ? 0 : Math.sin(time * 0.5) * width * 0.16;
  const eyeX = width / 2 + sway + pointer.easedX * width * 0.35;
  const eyeY = -(scrollY + view / 2) - pointer.easedY * view * 0.25;
  const scale = NEAR / distance;
  camera.projectionMatrix.makePerspective(
    -eyeX * scale, (width - eyeX) * scale,
    (-top - eyeY) * scale, (-top - canvas - eyeY) * scale,
    NEAR, FAR,
  );
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.matrix.makeTranslation(eyeX, eyeY, distance);
  camera.matrixWorldNeedsUpdate = true;

  // Moving the light in steps keeps the shadow edges from shimmering
  const middle = Math.round((-top - canvas / 2) / 64) * 64;
  sun.target.position.set(width / 2, middle, 0);
  sun.position.set(width / 2 - 420, middle + 620, 900);
  wall.position.x = width / 2;
  wall.position.y = middle;

  for (const part of moving) {
    if (part.top > -top - canvas && part.bottom < -top) part.step(time);
  }
  renderer.render(scene, camera);
}

function measure() {
  const width = document.documentElement.clientWidth;
  const height = document.body.offsetHeight;
  const view = probe.offsetHeight;
  if (width === page.width && height === page.height && view === page.view) return;
  const canvas = Math.min(height, Math.ceil(view * (1 + 2 * OVERSCAN)));
  page = { width, height, view, canvas };

  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, canvas);
  wall.scale.set(width + 400, canvas + 400, 1);
  const shadow = sun.shadow.camera;
  shadow.left = -width / 2 - 120;
  shadow.right = width / 2 + 120;
  shadow.top = canvas / 2 + 120;
  shadow.bottom = -canvas / 2 - 120;
  shadow.near = 100;
  shadow.far = 2600;
  shadow.updateProjectionMatrix();
  sun.shadow.mapSize.setScalar(2048);
  layPipes();
  dirty = true;
}

// The loop rests when the tab is hidden, and redraws only on scroll while
// nothing that moves is on screen or the visitor prefers less motion.
let dirty = true;
let previous = 0;
let drawnAt = -1;

function tick(now) {
  requestAnimationFrame(tick);
  const elapsed = Math.min((now - previous) / 1000, 0.05);
  previous = now;
  const seenTop = -scrollY;
  const seenBottom = seenTop - page.view;
  const active = !calm.matches
    && moving.some((part) => part.top > seenBottom && part.bottom < seenTop);
  if (active) {
    time += elapsed;
    pointer.easedX += (pointer.x - pointer.easedX) * 0.08;
    pointer.easedY += (pointer.y - pointer.easedY) * 0.08;
  }
  if (!active && !dirty && drawnAt === scrollY) return;
  dirty = false;
  drawnAt = scrollY;
  draw();
}

const probe = document.createElement("div");
probe.className = "scene-probe";

function start() {
  document.body.prepend(holder, probe);
  measure();
  document.documentElement.classList.add("has-3d");
  new ResizeObserver(measure).observe(document.body);
  addEventListener("resize", measure);
  addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    pointer.x = event.clientX / innerWidth * 2 - 1;
    pointer.y = event.clientY / innerHeight * 2 - 1;
  }, { passive: true });
  renderer.domElement.addEventListener("webglcontextlost", () => {
    document.documentElement.classList.remove("has-3d");
    holder.hidden = true;
  });
  requestAnimationFrame(tick);
}

document.fonts.ready.then(start);
