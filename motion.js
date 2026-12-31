// The map beside the projects. As the page scrolls, the map travels from one
// project to the next. It never moves on its own. Drawn with SVG and CSS only,
// because WebGL does not start on some phones.

import { COUNTRY, LAND, project } from "./map.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const wide = matchMedia("(min-width: 56.01rem)");
const clamp = (value) => Math.max(0, Math.min(1, value));
const mix = (from, to, t) => from + (to - from) * t;
/** Starts and ends slowly. Visitors who prefer less motion get a jump instead. */
const ease = (t) => (calm.matches ? Math.round(t) : t * t * (3 - 2 * t));

const map = document.querySelector(".map");
const drawing = map.querySelector("g");
const travelled = map.querySelector(".travelled");
const pinBox = map.querySelector(".pins");
const articles = [...document.querySelectorAll(".stops > article")];

// A project without a place keeps the map where it was
let last = null;
const stops = articles.map(({ dataset }) => {
  if (dataset.lon) last = { ...project(+dataset.lon, +dataset.lat), place: dataset.place };
  return last;
});
for (let i = stops.length - 1; i >= 0; i--) stops[i] ??= stops[i + 1];

const line = (points) => `M${points.map(({ x, y }) => `${x} ${y}`).join("L")}`;
const same = (a, b) => a.x === b.x && a.y === b.y;
const COUNTRY_MIDDLE = { x: 960, y: 830 };

if (stops[0]) {
  map.querySelector(".land").setAttribute("d", LAND);
  map.querySelector(".country").setAttribute("d", COUNTRY);
  map.querySelector(".road").setAttribute("d", line(stops));

  const towns = stops.filter((stop, i) => stops.findIndex((other) => same(other, stop)) === i);
  const pins = towns.map(({ place }) => {
    const pin = document.createElement("div");
    const name = document.createElement("b");
    name.textContent = place;
    pin.append(document.createElement("i"), name);
    return pin;
  });
  pinBox.replaceChildren(...pins);

  let queued = false;
  function draw() {
    queued = false;
    const width = map.clientWidth;
    const height = map.clientHeight;
    const box = map.getBoundingClientRect();
    if (box.bottom < -200 || box.top > innerHeight + 200) return;
    const tops = articles.map((article) => article.getBoundingClientRect().top);
    const reading = wide.matches ? innerHeight * .4 : box.bottom + 90;
    const far = Math.min(width / 2150, height / 1850);
    const near = Math.max(width, 330) / 620;

    const at = Math.max(0, tops.findLastIndex((top) => top <= reading));
    const here = stops[at];
    const next = stops[at + 1] ?? here;
    // The whole country first. The map moves in as it reaches the top of the screen.
    const arrived = clamp(1 - box.top / 150);
    const towards = ease(clamp(1 - ((tops[at + 1] ?? Infinity) - reading) / 260));
    const spot = { x: mix(here.x, next.x, towards), y: mix(here.y, next.y, towards) };
    // On a long way the map moves out half way, to show both ends
    const distance = Math.min(1, Math.hypot(here.x - next.x, here.y - next.y) / 900);
    const close = near * (1 - Math.sin(Math.PI * towards) * .62 * distance);

    const start = ease(arrived);
    const scale = mix(far, close, start);
    const left = width / 2 - mix(COUNTRY_MIDDLE.x, spot.x, start) * scale;
    const top = height * .52 - mix(COUNTRY_MIDDLE.y, spot.y, start) * scale;
    drawing.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
    travelled.setAttribute("d", line([...stops.slice(0, at + 1), spot]));

    const current = towards > .6 ? next : here;
    towns.forEach((town, i) => {
      pins[i].style.transform = `translate(${left + town.x * scale}px, ${top + town.y * scale}px)`;
      pins[i].classList.toggle("on", arrived > .5 && same(town, current));
    });
  }
  function queue() {
    if (!queued) requestAnimationFrame(draw);
    queued = true;
  }
  addEventListener("scroll", queue, { passive: true });
  new ResizeObserver(queue).observe(document.body);
  new ResizeObserver(queue).observe(map);
  draw();
} else {
  map.hidden = true;
}

// The button back to the top, once the first screen is left behind
const button = document.querySelector(".to-top");
const showButton = () => button.classList.toggle("shown", scrollY > innerHeight);
addEventListener("scroll", showButton, { passive: true });
showButton();
