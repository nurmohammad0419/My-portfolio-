// Glossy drops that drift up behind the page in an endless loop.

import {
  Color, DirectionalLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera,
  PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, WebGLRenderer,
} from "./vendor/three.min.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const canvas = document.createElement("canvas");
canvas.className = "scene";
canvas.setAttribute("aria-hidden", "true");

const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
const scene = new Scene();
const camera = new PerspectiveCamera(40, 1, 0.1, 60);
camera.position.z = 14;

/** Bright panels around the drops, for them to mirror. */
function reflections() {
  const studio = new Scene();
  studio.background = new Color(0xb9cdca);
  const panel = (x, y, z, width, height, brightness) => {
    const mesh = new Mesh(
      new PlaneGeometry(width, height),
      new MeshBasicMaterial({ color: new Color(brightness, brightness, brightness) }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    studio.add(mesh);
  };
  panel(-4, 5, 4, 3, 3, 12);
  panel(5, 4, 3, 1.5, 4, 7);
  panel(0, 7, -2, 9, 4, 4);
  panel(0, -6, 2, 9, 5, 0.5);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(studio, 0.02);
  generator.dispose();
  return texture;
}
scene.environment = reflections();
const sun = new DirectionalLight(0xffffff, 1.2);
sun.position.set(-3, 5, 6);
scene.add(sun);

const drop = (color, opacity) => new MeshPhysicalMaterial({
  color, roughness: 0.08, clearcoat: 1, transparent: opacity < 1, opacity,
});
const MINT = drop(0x86dccf, 0.75);
const YELLOW = drop(0xffd25e, 1);
const PEARL = drop(0xffffff, 0.85);

/** A fixed, random-looking number from 0 to 1. */
const scatter = (i, salt) => Math.abs(Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453) % 1;

const sphere = new SphereGeometry(1, 48, 32);
const drops = Array.from({ length: 16 }, (_, i) => {
  const mesh = new Mesh(sphere, i % 5 === 1 ? YELLOW : i % 5 === 3 ? PEARL : MINT);
  scene.add(mesh);
  return {
    mesh,
    size: 0.2 + scatter(i, 1) * 0.72,
    column: scatter(i, 2) - 0.5,
    start: scatter(i, 3),
    depth: -1 - scatter(i, 4) * 5,
    pace: 0.6 + scatter(i, 5) * 0.8,
  };
});

let time = 0;
let spread = 1;

function resize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  spread = Math.max(6.4, camera.aspect * 12);
  draw();
}

function draw() {
  drops.forEach(({ mesh, size, column, start, depth, pace }, i) => {
    // Drops rise by themselves and a little more with the scroll, then start again below
    const climbed = (start * 15 + (time * 0.35 + scrollY * 0.003) * pace) % 15;
    mesh.position.set(column * spread + Math.sin(time * 0.5 + i) * 0.3, climbed - 7.5, depth);
    const squash = 1 + Math.sin(time * 2 + i) * 0.05;
    mesh.scale.set(size * squash, size / squash, size * squash);
  });
  renderer.render(scene, camera);
}

let previous = 0;
function tick(now) {
  time += Math.min((now - previous) / 1000, 0.05);
  previous = now;
  draw();
  requestAnimationFrame(tick);
}

document.body.prepend(canvas);
canvas.addEventListener("webglcontextlost", () => { canvas.hidden = true; });
new ResizeObserver(resize).observe(canvas);
resize();
if (!calm.matches) requestAnimationFrame(tick);
