// Everything that moves with the page. The cards never move on their own: they
// swing in, turn and lean away only as the page scrolls. The landscape behind them
// changes from section to section. Visitors who prefer less motion keep the plain
// layout from styles.css, where every card can still be reached.

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (value) => Math.max(0, Math.min(1, value));
const easeOut = (value) => 1 - (1 - value) ** 3;

const steps = [];
let queued = false;
function update() {
  queued = false;
  for (const step of steps) step();
}
function queueUpdate() {
  if (!queued) requestAnimationFrame(update);
  queued = true;
}
/** Runs `step` now, and again on every frame in which the page scrolls or changes size. */
function onScroll(step) {
  steps.push(step);
  step();
}
addEventListener("scroll", queueUpdate, { passive: true });
addEventListener("resize", measureAgain);

/** An element's place on the page without its own transform. Kept until the
    layout changes, so that scrolling never makes the browser measure anything. */
let places = new Map();
function place(element) {
  if (!places.has(element)) {
    let top = 0;
    for (let e = element; e; e = e.offsetParent) top += e.offsetTop;
    places.set(element, { top, height: element.offsetHeight, width: element.offsetWidth });
  }
  return places.get(element);
}
function measureAgain() {
  places = new Map();
  queueUpdate();
}

/** Shows the landscape of the section in the middle of the screen. Near ground moves more than far ground. */
function followScenery() {
  const sections = [...document.querySelectorAll("[data-view]")];
  const views = [...document.querySelectorAll(".view")];
  let shown = views[0];
  onScroll(() => {
    const middle = innerHeight / 2;
    const section = [...sections].reverse().find((s) => place(s).top - scrollY <= middle) ?? sections[0];
    const view = views.find((v) => v.classList.contains(section.dataset.view));
    if (view !== shown) {
      shown.classList.remove("shown");
      view.classList.add("shown");
      shown = view;
    }
    if (calm.matches) return;
    const parts = sections.filter((s) => s.dataset.view === section.dataset.view);
    const top = place(parts[0]).top - scrollY;
    const end = place(parts[parts.length - 1]);
    const bottom = end.top + end.height - scrollY;
    const passed = Math.max(0, Math.min(1, (middle - top) / (bottom - top))) - 0.5;
    view.querySelector(".far").style.transform = `translateY(${passed * 16}px)`;
    view.querySelector(".near").style.transform = `translateY(${passed * -52}px)`;
  });
  const ready = () => document.querySelector(".scenery").classList.add("ready");
  if (document.readyState === "complete") ready();
  else addEventListener("load", ready);
}

/** The opening card leans back and sinks away behind the page as it scrolls off. */
function leanIdCard() {
  const card = document.querySelector(".id-card");
  const photo = card.querySelector(".photo");
  onScroll(() => {
    const gone = clamp(scrollY / (place(card).top + place(card).height));
    card.style.transform = `perspective(1000px) translateY(${gone * 90}px) rotateX(${gone * 38}deg) scale(${1 - gone * 0.16})`;
    photo.style.transform = `translateY(${gone * -34}px) scale(${1 + gone * 0.1})`;
  });
}

/** Cards swing in from alternating sides, then lean away at the top of the screen. */
function swingCards() {
  const cards = [...document.querySelectorAll(".about, #experience article, .floating article, .skills, .facts > div")];
  onScroll(() => {
    cards.forEach((card, i) => {
      const { height } = place(card);
      const top = place(card).top - scrollY;
      if (top > innerHeight * 1.3 || top + height < -innerHeight * 0.3) return;
      const away = 1 - easeOut(clamp((innerHeight * 1.05 - top) / (innerHeight * 0.5)));
      const gone = clamp(1 - (top + height) / (innerHeight * 0.3));
      const side = i % 2 ? 1 : -1;
      card.style.transform = `perspective(1100px) translate(${side * away * 48}px, ${away * 70}px) rotateX(${gone * 24 - away * 26}deg) rotateY(${side * away * -24}deg) scale(${1 - away * 0.1 - gone * 0.06})`;
      card.style.setProperty("--shine", `${(1 - (top + height / 2) / innerHeight) * 260 - 80}%`);
    });
  });
}

/** The projects stay on screen while the scrolling page turns them past on a ring. */
function turnProjects() {
  const section = document.getElementById("projects");
  const pin = section.querySelector(".pin");
  const ring = section.querySelector(".carousel");
  const cards = [...ring.children];
  if (cards.length < 4) return;
  const last = cards.length - 1;
  section.classList.add("pinned");
  section.style.setProperty("--turns", last);
  const controls = section.querySelector(".controls");
  controls.hidden = false;

  const angle = 360 / cards.length;
  let position = 0;
  const length = () => place(section).height - place(pin).height;
  const go = (by) => {
    const card = Math.max(0, Math.min(last, Math.round(position) + by));
    scrollTo({ top: place(section).top + card / last * length(), behavior: "smooth" });
  };
  for (const button of controls.querySelectorAll("[data-turn]")) {
    button.addEventListener("click", () => go(Number(button.dataset.turn)));
  }
  // A sideways swipe turns to the next card too
  let from = null;
  ring.addEventListener("pointerdown", (event) => { from = event.clientX; });
  addEventListener("pointerup", (event) => {
    if (from !== null && Math.abs(event.clientX - from) > 40) go(event.clientX < from ? 1 : -1);
    from = null;
  });
  addEventListener("pointercancel", () => { from = null; });

  onScroll(() => {
    // On a very low screen the heading may scroll off, but never the card or the buttons
    pin.style.top = `${Math.min(0, innerHeight - place(pin).height)}px`;
    const start = place(section).top - scrollY;
    if (start > innerHeight || start + place(section).height < 0) return;
    const exact = clamp(-start / length()) * last;
    // Each card rests facing the reader for a while before the next one turns in
    const part = clamp((exact % 1 - 0.22) / 0.56);
    position = Math.floor(exact) + part * part * (3 - 2 * part);
    const radius = (place(cards[0]).width + 28) / 2 / Math.tan(Math.PI / cards.length);
    cards.forEach((card, i) => {
      const turned = (i - position) * angle;
      const front = Math.cos(turned * Math.PI / 180);
      card.style.opacity = clamp((front - 0.1) * 4);
      card.style.zIndex = Math.round(front * 100) + 100;
      card.style.transform = `perspective(1300px) translateZ(${-radius}px) rotateX(-3deg) rotateY(${turned}deg) translateZ(${radius}px)`;
      card.style.setProperty("--shine", `${(position - i) * 160 + 60}%`);
    });
  });
}

/** The skills fly together onto their pane of glass. */
function gatherSkills() {
  const pane = document.querySelector(".skills");
  const tags = [...pane.children];
  onScroll(() => {
    const seen = (innerHeight - (place(pane).top - scrollY)) / innerHeight;
    if (seen < -0.3 || seen > 3) return;
    tags.forEach((tag, i) => {
      const away = 1 - easeOut(clamp((seen - 0.08 - i / tags.length * 0.3) / 0.38));
      const around = i * 2.4;
      tag.style.opacity = 1 - away;
      tag.style.transform = `translate(${Math.cos(around) * away * 130}px, ${(Math.sin(around) * 60 + 90) * away}px) rotate(${Math.sin(around) * away * 40}deg) scale(${1 - away * 0.5})`;
    });
  });
}

followScenery();
if (!calm.matches) {
  leanIdCard();
  turnProjects();
  swingCards();
  gatherSkills();
}
// The font and the pictures can still move things after the first look
new ResizeObserver(measureAgain).observe(document.body);
// The two layouts are built differently, so a changed setting needs a fresh page
calm.addEventListener("change", () => location.reload());
