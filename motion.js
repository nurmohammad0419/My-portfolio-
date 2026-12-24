// The 3D cards: the opening card and the website cards sway, the projects turn
// on a ring and the skills circle a globe, in front of landscapes that change from
// section to section. Visitors who prefer less motion keep
// the plain layout from styles.css, where every card can still be reached.

const TAU = Math.PI * 2;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/** Runs `step(seconds, elapsed)` on every frame while the element is on screen. */
function loop(element, step) {
  let frame = 0;
  let previous = 0;
  let time = 0;
  const tick = (now) => {
    const elapsed = Math.min((now - previous) / 1000, 0.05);
    previous = now;
    time += elapsed;
    step(time, elapsed);
    frame = requestAnimationFrame(tick);
  };
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (!entry.isIntersecting) return;
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  }, { rootMargin: "80px" }).observe(element);
}

/** Reports sideways drags. Vertical swipes still scroll the page. */
function onDrag(element, { start, move, end }) {
  let last = null;
  element.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.target.closest("a")) return;
    last = event.clientX;
    element.setPointerCapture(event.pointerId);
    start();
  });
  element.addEventListener("pointermove", (event) => {
    if (last === null) return;
    move(event.clientX - last);
    last = event.clientX;
  });
  const finish = () => {
    if (last === null) return;
    last = null;
    end();
  };
  element.addEventListener("pointerup", finish);
  element.addEventListener("pointercancel", finish);
}

/** Shows the landscape of the section in the middle of the screen. Near ground moves more than far ground. */
function followScenery() {
  const sections = [...document.querySelectorAll("[data-view]")];
  const views = [...document.querySelectorAll(".view")];
  let shown = views[0];
  let queued = false;
  const update = () => {
    queued = false;
    const middle = innerHeight / 2;
    const section = [...sections].reverse().find((s) => s.getBoundingClientRect().top <= middle) ?? sections[0];
    const view = views.find((v) => v.classList.contains(section.dataset.view));
    if (view !== shown) {
      shown.classList.remove("shown");
      view.classList.add("shown");
      shown = view;
    }
    if (calm.matches) return;
    const parts = sections.filter((s) => s.dataset.view === section.dataset.view);
    const top = parts[0].getBoundingClientRect().top;
    const bottom = parts[parts.length - 1].getBoundingClientRect().bottom;
    const passed = Math.max(0, Math.min(1, (middle - top) / (bottom - top))) - 0.5;
    view.querySelector(".far").style.transform = `translateY(${passed * 16}px)`;
    view.querySelector(".near").style.transform = `translateY(${passed * -52}px)`;
  };
  const queue = () => {
    if (!queued) requestAnimationFrame(update);
    queued = true;
  };
  const ready = () => document.querySelector(".scenery").classList.add("ready");
  if (document.readyState === "complete") ready();
  else addEventListener("load", ready);
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  update();
}

function swayIdCard() {
  const card = document.querySelector(".id-card");
  loop(card, (time) => {
    const y = Math.sin(time * 1.2) * 9;
    const turn = Math.sin(time * 0.8) * 17;
    const nod = Math.cos(time * 0.65) * 8;
    card.style.transform = `translateY(${y}px) rotateY(${turn}deg) rotateX(${nod}deg)`;
  });
}

function swayWebsites() {
  const holder = document.querySelector(".floating");
  const cards = [...holder.children];
  loop(holder, (time) => {
    cards.forEach((card, i) => {
      const phase = time * 0.9 + i * 1.7;
      card.style.transform = `translateY(${Math.sin(phase) * 7}px) rotateY(${Math.sin(phase * 0.8) * 6}deg) rotateX(${Math.cos(phase * 0.7) * 4}deg)`;
    });
  });
}

function turnProjects() {
  const ring = document.querySelector(".carousel");
  const cards = [...ring.children];
  if (cards.length < 4) return;
  const controls = document.querySelector(".controls");
  const pauseButton = controls.querySelector("[data-pause]");
  ring.parentElement.classList.add("ring");
  controls.hidden = false;

  const REST = 3.6; // seconds that each card faces the reader
  const angle = 360 / cards.length;
  let radius = 0;
  let position = 0; // in cards; grows without end
  let target = 0;
  let rested = 0;
  let paused = false;
  let dragging = false;
  let hovered = false;

  const measure = () => {
    radius = (cards[0].offsetWidth + 28) / 2 / Math.tan(Math.PI / cards.length);
  };
  new ResizeObserver(measure).observe(cards[0]);
  measure();

  const turn = (by) => {
    target = Math.round(target) + by;
    rested = 0;
  };
  for (const button of controls.querySelectorAll("[data-turn]")) {
    button.addEventListener("click", () => turn(Number(button.dataset.turn)));
  }
  pauseButton.addEventListener("click", () => {
    paused = !paused;
    pauseButton.setAttribute("aria-pressed", String(paused));
  });
  ring.addEventListener("pointerenter", (event) => { hovered = event.pointerType === "mouse"; });
  ring.addEventListener("pointerleave", () => { hovered = false; });

  let dragged = 0;
  onDrag(ring, {
    start() { dragging = true; dragged = 0; },
    move(pixels) {
      dragged -= pixels / (cards[0].offsetWidth + 28);
      target -= pixels / (cards[0].offsetWidth + 28);
      position = target;
    },
    end() {
      dragging = false;
      // A short flick is enough to reach the next card
      const nudge = Math.abs(dragged) > 0.12 && Math.abs(dragged) < 0.5 ? Math.sign(dragged) * 0.4 : 0;
      target = Math.round(target + nudge);
      rested = 0;
    },
  });

  loop(ring, (time, elapsed) => {
    if (!paused && !dragging && !hovered) {
      rested += elapsed;
      if (rested > REST) turn(1);
    }
    position += (target - position) * (1 - Math.exp(-elapsed * 5));
    const lean = -4 + Math.sin(time * 0.9) * 1.5;
    cards.forEach((card, i) => {
      card.style.transform = `translateZ(${-radius}px) rotateX(${lean}deg) rotateY(${(i - position) * angle}deg) translateZ(${radius}px)`;
    });
  });
}

function spinSkills() {
  const globe = document.querySelector(".skills");
  const tags = [...globe.children];
  if (tags.length < 6) return;
  globe.classList.add("globe");

  let spin = 0;
  let speed = 0.35;
  let dragging = false;
  let width = 0;
  let height = 0;
  const measure = () => {
    width = Math.min(globe.offsetWidth / 2 - 72, 340);
    height = globe.offsetHeight / 2 - 34;
  };
  new ResizeObserver(measure).observe(globe);
  measure();

  onDrag(globe, {
    start() { dragging = true; },
    move(pixels) {
      spin -= pixels / Math.max(width, 120);
      speed = Math.max(-3, Math.min(3, -pixels / 4));
    },
    end() { dragging = false; },
  });

  loop(globe, (time, elapsed) => {
    if (!dragging) {
      speed += (0.35 - speed) * (1 - Math.exp(-elapsed * 1.5));
      spin += speed * elapsed;
    }
    tags.forEach((tag, i) => {
      const y = 1 - 2 * (i + 0.5) / tags.length;
      const reach = Math.sqrt(1 - y * y);
      const around = i / 1.618034 % 1 * TAU - spin;
      const x = Math.sin(around) * reach;
      const depth = Math.cos(around) * reach;
      tag.style.transform = `translate(-50%, -50%) translate(${x * width}px, ${y * height}px) scale(${0.8 + 0.2 * depth})`;
      tag.style.opacity = 0.2 + 0.8 * ((depth + 1) / 2) ** 1.4;
      tag.style.zIndex = Math.round(depth * 100) + 100;
    });
  });
}

followScenery();
if (!calm.matches) {
  swayIdCard();
  swayWebsites();
  turnProjects();
  spinSkills();
}
// The two layouts are built differently, so a changed setting needs a fresh page
calm.addEventListener("change", () => location.reload());
