// The 3D world behind the page. Water runs from the tower down through every block,
// and the camera follows it from one page section to the next as the page scrolls.

import {
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  TubeGeometry,
  WebGLRenderer,
  mergeGeometries,
} from "../vendor/three.min.js";
import { C, V, box, collect, cyl, wheel } from "./kit.js";
import { PLOTS, TAP, buildPlot, waterway } from "./plots.js";

const { clamp, lerp } = MathUtils;
const UP = V(0, 1, 0);
const plotAt = (id) => PLOTS.find((plot) => plot.id === id).at;

/** Where the camera looks from at each stop, and the width and height it must fit in. */
const VIEWS = {
  top: { offset: V(3.6, 0.6, 11), from: V(0.32, 0.3, 1), width: 23.5, height: 58 },
  about: { offset: V(0.2, 0.3, 0), from: V(-0.5, 0.42, 1), width: 10.6, height: 11 },
  projects: { offset: V(0, 2.4, 0), from: V(0.5, 0.3, 1), width: 11.5, height: 14 },
  experience: { offset: V(0, 0.1, 0), from: V(0.28, 0.62, 1), width: 10.6, height: 11 },
  online: { offset: V(0, 0.5, 0), from: V(-0.35, 0.34, 1), width: 10.4, height: 11 },
  skills: { offset: V(0, 0.4, 0), from: V(0.4, 0.5, 1), width: 10.4, height: 11 },
  contact: { offset: V(0, 1, 0), from: V(-0.35, 0.34, 1), width: 10.6, height: 12 },
};
/** Sky from top to bottom, colour and strength of the sun, strength of the sky light. */
const SKIES = {
  top: ["#8fcfd6", "#fbe9cf", "#fff0d2", 4, 2],
  about: ["#7cc7d8", "#f6efe0", "#fff4e0", 4.2, 2.1],
  projects: ["#6fb9d6", "#f9e3c0", "#fff0d2", 4.3, 2],
  experience: ["#74b6d8", "#fbdfb4", "#ffecc8", 4.2, 2],
  online: ["#8fb2d8", "#ffd3a2", "#ffdcae", 4.1, 1.9],
  skills: ["#8d9fd0", "#ffc08f", "#ffc890", 3.8, 1.7],
  contact: ["#101a45", "#7a4f86", "#9db0ff", 1.4, 0.95],
};
const STOPS = PLOTS.map(({ id, at }) => {
  const { offset, from, width, height } = VIEWS[id];
  const [top, bottom, sun, sunlight, skylight] = SKIES[id];
  return {
    look: offset.clone().add(id === "top" ? V(-2, 0, -11) : at),
    from: from.clone().normalize(),
    width,
    height,
    sunlight,
    skylight,
    top: new Color(top),
    bottom: new Color(bottom),
    sun: new Color(sun),
  };
});

/** Paint, plastic and water. Plain highlights instead of reflections keep it light on phones. */
const glossy = (settings) => new MeshPhongMaterial({ shininess: 70, specular: "#5a5a5a", ...settings });

/** A fixed, random-looking number from 0 to 1. */
const scatter = (i, salt) => Math.abs(Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453) % 1;

function picture(width, height, paint) {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  paint(canvas.getContext("2d"));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function addWaterway(scene) {
  const flow = picture(512, 64, (ink) => {
    ink.fillStyle = "#16a3cf";
    ink.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 46; i++) {
      ink.fillStyle = i % 3 ? "rgb(255 255 255 / .55)" : "rgb(0 90 150 / .35)";
      ink.fillRect(((i * 97) % 440) + 6, (i * 23) % 60, 14 + ((i * 31) % 50), 3 + (i % 4));
    }
  });
  flow.wrapS = flow.wrapT = RepeatWrapping;
  const { points, path } = waterway();
  const length = path.getLength();
  flow.repeat.set(length / 5, 1);
  const water = glossy({ map: flow, emissive: "#0c6f93" });
  const pipe = new Mesh(new TubeGeometry(path, Math.round(length * 5), 0.23, 12), water);

  const rings = [];
  points.slice(0, -1).forEach((start, i) => {
    const along = points[i + 1].clone().sub(start);
    const size = along.length();
    if (size < 1.4) return;
    const turn = new Quaternion().setFromUnitVectors(UP, along.clone().normalize());
    const count = Math.max(2, Math.round(size / 2.4) + 1);
    for (let k = 0; k < count; k++) {
      const spot = start.clone().addScaledVector(along, (0.62 + (k * (size - 1.24)) / (count - 1)) / size);
      rings.push(new CylinderGeometry(0.33, 0.33, 0.16, 18).applyQuaternion(turn).translate(spot.x, spot.y, spot.z));
    }
  });
  const collars = new Mesh(mergeGeometries(rings), glossy({ color: C.yellow }));
  pipe.castShadow = collars.castShadow = true;

  const falling = flow.clone();
  falling.rotation = Math.PI / 2;
  falling.repeat.set(1, 0.6);
  const stream = new Mesh(
    new CylinderGeometry(0.2, 0.15, 1.9, 14, 1, true),
    glossy({ map: falling, emissive: "#3fb6d8", emissiveIntensity: 0.35 }),
  );
  const home = plotAt("contact");
  stream.position.copy(home).add(V(TAP.x, 1.31, TAP.z));

  const pool = new Mesh(
    new PlaneGeometry(4.75, 2.25, 38, 18).rotateX(-Math.PI / 2),
    glossy({
      color: "#2fb4cf",
      transparent: true,
      opacity: 0.88,
      emissive: "#0a6d88",
      emissiveIntensity: 0.3,
      flatShading: true,
    }),
  );
  pool.position.copy(home).add(V(0.3, 0.36, 1.55));
  scene.add(pipe, collars, stream, pool);

  const surface = pool.geometry.attributes.position;
  return {
    move(time, night, poolInView) {
      flow.offset.x = -time * 0.32;
      falling.offset.x = time * 1.3;
      water.emissiveIntensity = 0.25 + night * 0.5;
      if (!poolInView) return;
      for (let i = 0; i < surface.count; i++) {
        const x = surface.getX(i);
        const distance = Math.hypot(x - TAP.x + 0.3, surface.getZ(i) + 0.05);
        surface.setY(i, (Math.sin(distance * 7 - time * 6) * 0.05) / (1 + distance) + Math.sin(x * 3 + time * 1.4) * 0.008);
      }
      surface.needsUpdate = true;
    },
  };
}

/** The turning part of the crane. */
function addCrane(scene, materials) {
  const crane = new Group();
  const shapes = collect(() => {
    box(0, 0, 0, 0.7, 0.3, 0.7, C.ink);
    box(0.05, 0.3, 0.1, 0.55, 0.6, 0.5, C.white);
    box(-2.1, 0.55, 0, 6.6, 0.09, 0.09, C.yellow, { r: 0.01 });
    box(-2.1, 0.95, 0, 6, 0.06, 0.06, C.yellow, { r: 0.01 });
    for (let i = 0; i < 11; i++) box(-4.9 + i * 0.56, 0.75, 0, 0.5, 0.05, 0.05, C.yellow, { rz: i % 2 ? 0.75 : -0.75, r: 0.01 });
    box(1.4, 0.15, 0, 0.7, 0.8, 0.5, C.conc2);
    cyl(0, 0.9, 0, 0.05, 0.9, C.yellow);
    cyl(-3.9, -1.3, 0, 0.015, 1.9, C.ink);
    box(-3.9, -1.4, 0, 0.9, 0.12, 0.12, C.blue);
  });
  for (const [name, shape] of Object.entries(shapes)) crane.add(new Mesh(shape, materials[name]));
  crane.position.copy(plotAt("projects")).add(V(2.9, 7.4, -0.6));
  scene.add(crane);
  return (time) => {
    crane.rotation.y = 0.25 + Math.sin(time * 0.28) * 0.45;
  };
}

/** Pressure gauges and valve wheels in the pump room. */
function addPumpControls(scene, materials) {
  const room = plotAt("skills");
  const dial = picture(128, 128, (ink) => {
    const arc = (radius, from, to) => {
      ink.beginPath();
      ink.arc(64, 64, radius, from, to);
    };
    ink.fillStyle = "#fff";
    ink.fillRect(0, 0, 128, 128);
    ink.lineWidth = 9;
    ink.strokeStyle = C.green;
    arc(42, 2.4, 5.4);
    ink.stroke();
    ink.strokeStyle = C.red;
    arc(42, 5.5, 7);
    ink.stroke();
  });
  const dark = glossy({ color: C.ink });
  const needles = [-1.02, 0.72].map((x) => {
    const gauge = new Group();
    const face = new Mesh(new CircleGeometry(0.31, 28), new MeshBasicMaterial({ map: dial }));
    const needle = new Mesh(new PlaneGeometry(0.035, 0.26).translate(0, 0.1, 0), new MeshBasicMaterial({ color: C.ink }));
    face.position.z = 0.055;
    needle.position.z = 0.07;
    gauge.add(new Mesh(new CylinderGeometry(0.34, 0.34, 0.1, 28).rotateX(Math.PI / 2), dark), face, needle);
    gauge.position.copy(room).add(V(x, 2.85, -1.45));
    scene.add(gauge);
    return needle;
  });
  const { gloss } = collect(() => wheel(0, 0, 0, 0.3));
  const valves = [0, 1, 2].map((i) => {
    const valve = new Mesh(gloss, materials.gloss);
    valve.position.copy(room).add(V(-1.9 + i * 1.75, 1.6, -0.18));
    scene.add(valve);
    return valve;
  });
  return (time) => {
    needles.forEach((needle, i) => {
      needle.rotation.z = 0.5 + Math.sin(time * 1.7 + i * 2) * 0.35 + Math.sin(time * 9 + i) * 0.04;
    });
    valves.forEach((valve, i) => {
      valve.rotation.z = Math.sin(time * 0.6 + i * 1.3) * 2.4;
    });
  };
}

function addSigns(scene, signs) {
  for (const { text, at, width, height, color, back } of signs) {
    const map = picture(Math.round(width * 160), Math.round(height * 160), (ink) => {
      const { width: w, height: h } = ink.canvas;
      if (back) {
        ink.fillStyle = back;
        ink.fillRect(0, 0, w, h);
      }
      ink.fillStyle = color;
      ink.font = `800 ${h * 0.72}px "Anek Bangla", sans-serif`;
      ink.textAlign = "center";
      ink.textBaseline = "middle";
      ink.fillText(text, w / 2, h * 0.56, w * 0.92);
    });
    const board = new Mesh(
      new PlaneGeometry(width, height),
      new MeshBasicMaterial({ map, transparent: !back, side: DoubleSide, toneMapped: false }),
    );
    board.position.copy(at);
    scene.add(board);
  }
}

function addDesert(scene) {
  const shape = new PlaneGeometry(420, 300, 220, 90).rotateX(-Math.PI / 2);
  const spots = shape.attributes.position;
  for (let i = 0; i < spots.count; i++) {
    const x = spots.getX(i);
    const z = spots.getZ(i);
    const ridge = Math.sin(x * 0.045 + Math.sin(z * 0.04) * 1.6);
    spots.setY(i, (1 - Math.hypot(ridge, 0.16)) * 9 + Math.sin(z * 0.07 + x * 0.02) * 3);
  }
  shape.computeVertexNormals();
  const dunes = new Mesh(shape, new MeshLambertMaterial({ color: "#e9b87c" }));
  dunes.position.set(0, -50, -70);

  const sky = [];
  for (let i = 0; i < 260; i++) sky.push(scatter(i, 1) * 260 - 130, scatter(i, 2) * 110 - 30, -130 - scatter(i, 3) * 20);
  const stars = new Points(
    new BufferGeometry().setAttribute("position", new Float32BufferAttribute(sky, 3)),
    new PointsMaterial({
      color: "#fff",
      size: 2.4,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    }),
  );
  scene.add(dunes, stars);
  return stars;
}

/** The names over the blocks in the first view. They repeat the menu, so only pointers use them. */
function makeTags(sections) {
  return PLOTS.filter(({ tag }) => tag).flatMap(({ id, at, tag }) => {
    const section = sections.find((node) => node.id === id);
    if (section.hidden) return [];
    const link = Object.assign(document.createElement("a"), {
      className: "tag",
      href: `#${id}`,
      textContent: section.querySelector("h2").textContent,
      tabIndex: -1,
    });
    link.setAttribute("aria-hidden", "true");
    document.body.append(link);
    return [{ link, at: tag.clone().add(at) }];
  });
}

const pause = () => new Promise((resolve) => setTimeout(resolve));

/**
 * Builds the world and shows it. Throws if the device has no WebGL.
 * report is told in a few words how it goes, now and later.
 */
export async function startWorld(profile, report) {
  const small = Math.min(innerWidth, innerHeight) < 700;
  const canvas = document.createElement("canvas");
  canvas.className = "world";
  canvas.setAttribute("aria-hidden", "true");
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // Everything that casts a shadow stands still
  renderer.shadowMap.needsUpdate = true;

  const scene = new Scene();
  scene.fog = new Fog("#fff", 60, 200);
  const camera = new PerspectiveCamera(30, 1, 1, 400);
  const materials = {
    matte: new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, shadowSide: DoubleSide }),
    gloss: glossy({ vertexColors: true }),
    glow: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  for (const plot of PLOTS) {
    const { shapes, signs } = buildPlot(plot, profile);
    for (const [name, shape] of Object.entries(shapes)) {
      const mesh = new Mesh(shape, materials[name]);
      mesh.castShadow = mesh.receiveShadow = name !== "glow";
      scene.add(mesh);
    }
    addSigns(scene, signs);
    await pause(); // Between blocks the page can scroll and answer taps
  }
  const waterworks = addWaterway(scene);
  const turnCrane = addCrane(scene, materials);
  const movePumps = addPumpControls(scene, materials);
  const stars = addDesert(scene);

  const skylight = new HemisphereLight("#dff3ff", "#d79a62");
  const sun = new DirectionalLight();
  sun.position.set(-27, 30, 17);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 30, bottom: -30, near: 1, far: 100 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  const lamp = new PointLight("#ffb648", 0, 14, 1.6);
  lamp.position.copy(plotAt("contact")).add(V(-1.6, 2.4, 1.6));
  scene.add(skylight, sun, lamp);

  const sections = PLOTS.map(({ id }) => document.getElementById(id));
  const menu = [...document.querySelectorAll("nav a")];
  const tags = makeTags(sections);
  const beside = matchMedia("(min-width: 60rem), (min-width: 37.5rem) and (min-aspect-ratio: 5/4)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let sharpness = 0;
  let flights = [];

  function measure() {
    const [newWidth, newHeight] = [canvas.clientWidth, canvas.clientHeight];
    if (!sharpness) sharpness = Math.min(devicePixelRatio, 1.5);
    if (newWidth !== width || newHeight !== height) {
      [width, height] = [newWidth, newHeight];
      renderer.setPixelRatio(sharpness);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    // The camera flies while the page scrolls from the end of one card to the start of the next
    const end = document.documentElement.scrollHeight - innerHeight;
    let leave = height * 0.12;
    flights = sections.slice(1).map((section) => {
      if (section.hidden) return [leave, leave];
      const card = section.querySelector(".card").getBoundingClientRect();
      const flight = [leave, Math.min(card.top + scrollY - height * 0.72, end - 2)];
      leave = card.bottom + scrollY - height * 0.55;
      return flight;
    });
  }

  const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10);
  const look = V(0, 0, 0);
  const side = V(0, 0, 0);
  const spot = V(0, 0, 0);
  const skyTop = new Color();
  const skyBottom = new Color();

  function draw(time) {
    let place = 0;
    for (const [from, to] of flights) place += to > from ? clamp((scrollY - from) / (to - from), 0, 1) : Number(scrollY >= from);
    const index = Math.min(STOPS.length - 2, Math.floor(place));
    const part = calm.matches ? Math.round(place - index) : ease(place - index);
    const [a, b] = [STOPS[index], STOPS[index + 1]];
    const between = (key) => lerp(a[key], b[key], part);

    // Cards sit beside the world on a wide screen and below it on a narrow one
    const wide = beside.matches;
    const slope = Math.tan(MathUtils.degToRad(camera.fov / 2)) * 2;
    const distance = (stop) =>
      Math.max(
        stop.width / (slope * camera.aspect * (wide ? 0.58 : 1)),
        stop.height / (slope * (wide ? 0.9 : stop === STOPS[0] ? 0.84 : 0.56)),
      );
    const away = lerp(distance(a), distance(b), part) + (index ? Math.sin(Math.PI * part) * 5 : 0);
    const sway = calm.matches ? 0 : Math.sin(time * 0.35) * 0.09;
    look.lerpVectors(a.look, b.look, part);
    side.lerpVectors(a.from, b.from, part).normalize().applyAxisAngle(UP, sway);
    camera.position.copy(look).addScaledVector(side, away);
    camera.lookAt(look);
    const first = index === 0 ? 1 - part : 0;
    camera.setViewOffset(width, height, wide ? -width * 0.2 : 0, wide ? 0 : height * lerp(0.19, -0.08, first), width, height);

    skyTop.lerpColors(a.top, b.top, part);
    skyBottom.lerpColors(a.bottom, b.bottom, part);
    canvas.style.background = `linear-gradient(#${skyTop.getHexString()}, #${skyBottom.getHexString()} 78%)`;
    scene.fog.color.copy(skyBottom);
    scene.fog.near = away + 18;
    scene.fog.far = away + 135;
    sun.color.lerpColors(a.sun, b.sun, part);
    sun.intensity = between("sunlight");
    skylight.intensity = between("skylight");
    const night = index === STOPS.length - 2 ? part : 0;
    materials.glow.color.setScalar(0.8 + night * 0.5);
    lamp.intensity = night * 95;
    stars.material.opacity = night;

    waterworks.move(time, night, index === 0 || index === STOPS.length - 2);
    turnCrane(time);
    movePumps(time);
    renderer.render(scene, camera);

    const shown = 1 - clamp(place * 5, 0, 1);
    for (const { link, at } of tags) {
      link.hidden = shown === 0;
      if (link.hidden) continue;
      spot.copy(at).project(camera);
      link.style.transform = `translate(${((spot.x + 1) / 2) * width}px, ${((1 - spot.y) / 2) * height}px) translate(-50%, -50%)`;
      link.style.opacity = shown;
    }
    const current = `#${PLOTS[Math.round(place)].id}`;
    for (const link of menu) {
      if (link.hash === current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  }

  document.body.prepend(canvas);
  measure();
  await renderer.compileAsync(scene, camera);
  report("3D built");
  draw(0);
  const page = document.documentElement.classList;
  page.add("world-on");
  report("3D running");
  new ResizeObserver(measure).observe(document.body);
  addEventListener("resize", measure);

  let running = true;
  function stop(reason) {
    running = false;
    page.remove("world-on"); // The pictures come back
    for (const { link } of tags) link.hidden = true;
    report(reason);
  }
  canvas.addEventListener("webglcontextlost", () => stop("stopped, the browser took the graphics memory back"));
  canvas.addEventListener("webglcontextrestored", () => {
    renderer.shadowMap.needsUpdate = true;
    running = true;
    page.add("world-on");
    requestAnimationFrame(tick);
    report("3D running again");
  });

  let time = 0;
  let previous = performance.now();
  let drawnAt = 0;
  let drawnScroll = 0;
  let slow = 0;
  function tick(now) {
    if (!running) return;
    const passed = now - previous;
    previous = now;
    if (!calm.matches) time += Math.min(passed / 1000, 0.05);
    // A device that cannot keep up gets a softer picture, and in the end the still ones.
    // Phones in Low Power Mode draw 30 pictures a second, which is fine as it is.
    slow = passed > 40 && passed < 1000 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 30) {
      slow = 0;
      if (sharpness > 0.75) {
        sharpness = Math.max(0.75, sharpness - 0.25);
        renderer.setPixelRatio(sharpness);
      } else if (passed > 90) return stop("stopped, too slow on this device");
    }
    // While the page stands still, 30 pictures a second are enough and keep a phone cool
    if (scrollY !== drawnScroll || now - drawnAt > 30) {
      drawnAt = now;
      drawnScroll = scrollY;
      draw(time);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
