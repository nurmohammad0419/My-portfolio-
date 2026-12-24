// Everything that moves with the page. The cards never move on their own: they
// come in and lean away only as the page scrolls. The landscape behind them changes
// from section to section. Visitors who prefer less motion keep the plain
// layout from styles.css, where every card can still be reached.

const calm = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (value) => Math.max(0, Math.min(1, value));
const easeOut = (value) => 1 - (1 - value) ** 3;

const steps = [];
let queued = false;
// Read once per frame: asking the browser for these between style changes makes it lay out again
let scrolled = scrollY;
let screen = innerHeight;
function update() {
  queued = false;
  scrolled = scrollY;
  screen = innerHeight;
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

/** Each landscape opens out of its own sun, over the one before it, as its first
    section comes up the screen. Near ground moves more than far ground. */
function followScenery() {
  const suns = { valley: [22, 17], oasis: [76, 20], sea: [50, 56] };
  const views = [...document.querySelectorAll(".view")].map((view) => {
    const name = view.classList[1];
    return {
      view,
      sun: suns[name],
      sections: [...document.querySelectorAll(`[data-view="${name}"]`)].filter((section) => !section.hidden),
      near: view.querySelector(".near"),
      far: view.querySelector(".far"),
    };
  }).filter(({ sections }) => sections.length > 0);

  onScroll(() => {
    const opened = views.map(({ sections }, i) => {
      if (i === 0) return 1;
      const way = clamp((screen * 0.8 - (place(sections[0]).top - scrolled)) / (screen * 0.55));
      return calm.matches ? Math.round(way) : way;
    });
    views.forEach(({ view, sun, sections, near, far }, i) => {
      const shown = opened[i] > 0 && !(opened[i + 1] === 1);
      view.classList.toggle("shown", shown);
      if (!shown) return;
      const edge = opened[i] < 1 ? `circle(${opened[i] ** 1.6 * 125}vmax at ${sun[0]}% ${sun[1]}%)` : "none";
      view.style.clipPath = edge;
      if (calm.matches) return;
      const { top } = place(sections[0]);
      const end = place(sections[sections.length - 1]);
      const passed = clamp((scrolled + screen / 2 - top) / (end.top + end.height - top));
      far.style.transform = `translateY(${passed * 16 - 8}px) scale(${1 + passed * 0.06})`;
      near.style.transform = `translateY(${26 - passed * 52}px) scale(${1 + passed * 0.2})`;
    });
  });
  const ready = () => document.querySelector(".scenery").classList.add("ready");
  if (document.readyState === "complete") ready();
  else addEventListener("load", ready);
}

/** The button back to the top appears once the opening screen is behind the reader. */
function offerTop() {
  const button = document.querySelector(".to-top");
  onScroll(() => button.classList.toggle("shown", scrolled > screen * 0.8));
}

/** The opening card leans back and fades as it scrolls off. */
function leanIdCard() {
  const card = document.querySelector(".id-card");
  const photo = card.querySelector(".photo");
  onScroll(() => {
    const gone = clamp(scrolled / (place(card).top + place(card).height));
    card.style.transform = `perspective(1000px) translateY(${gone * 40}px) rotateX(${gone * 38}deg) scale(${1 - gone * 0.16})`;
    // Gone before its dark button could slide behind the text of the next box
    card.style.opacity = clamp((0.72 - gone) / 0.35);
    photo.style.transform = `translateY(${gone * -34}px) scale(${1 + gone * 0.1})`;
  });
}

/** The letters of each heading stand up one after another. */
function raiseHeadings() {
  for (const heading of document.querySelectorAll("h2")) {
    const text = heading.textContent;
    const letters = [];
    // Screen readers get the text, not the letters. Lines still break only between words.
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    for (const part of text.split(" ")) {
      const word = document.createElement("span");
      word.className = "word";
      for (const letter of part) {
        const span = document.createElement("span");
        span.className = "letter";
        span.textContent = letter;
        word.append(span);
        letters.push(span);
      }
      shown.append(word, " ");
    }
    heading.setAttribute("aria-label", text);
    heading.replaceChildren(shown);
    onScroll(() => {
      const seen = (screen - (place(heading).top - scrolled)) / screen;
      if (seen < -0.2 || seen > 1.3) return;
      letters.forEach((letter, i) => {
        const away = 1 - easeOut(clamp((seen - 0.04 - i * 0.018) / 0.2));
        letter.style.opacity = 1 - away;
        letter.style.transform = `translateY(${away * 45}px) rotateX(${away * -100}deg) rotateZ(${away * (i % 2 ? 16 : -16)}deg)`;
      });
    });
  }
}

// How a box comes in. `away` runs from 1, below the screen, to 0, in its place;
// `side` is -1 or 1 in turn.
const entrances = {
  // Swings in from the side
  swing: (away, side) => `translate(${side * away * 48}px, ${away * 70}px) rotateX(${away * -26}deg) rotateY(${side * away * -24}deg) scale(${1 - away * 0.1})`,
  // Folds down from its top edge, like the page of a wall calendar
  unfold: (away) => `translateY(${away * -30}px) rotateX(${away * -82}deg)`,
  // Flies up out of the depth
  fly: (away, side) => `translate(${side * away * -90}px, ${away * 120}px) rotateZ(${side * away * 14}deg) scale(${1 - away * 0.65})`,
  // Grows out of the pipe beside it
  sprout: (away, side) => `translateX(${side * away * 14}%) rotateY(${side * away * 75}deg) scale(${1 - away * 0.55})`,
};

/** Boxes come in as they scroll up the screen and lean away at the top of it. */
function moveBoxes(selector, entrance, start = 1.05) {
  const boxes = [...document.querySelectorAll(selector)];
  onScroll(() => {
    boxes.forEach((box, i) => {
      const { height } = place(box);
      const top = place(box).top - scrolled;
      if (top > screen * 1.3 || top + height < -screen * 0.3) return;
      const side = i % 2 ? -1 : 1;
      const away = 1 - easeOut(clamp((screen * start - top) / (screen * 0.4)));
      const gone = clamp(1 - (top + height) / (screen * 0.2));
      const origin = entrance === "unfold" ? "50% 0" : entrance === "sprout" ? `${side > 0 ? 100 : 0}% 50%` : "50% 50%";
      box.style.transformOrigin = away > 0 ? origin : "50% 100%";
      box.style.transform = `perspective(1100px) ${entrances[entrance](away, side)} rotateX(${gone * 24}deg) scale(${1 - gone * 0.06})`;
      box.style.setProperty("--shine", `${(1 - (top + height / 2) / screen) * 260 - 80}%`);
    });
  });
}

/** Lays a glass pipe that winds between the projects. Water runs down it with the page. */
function layPipe() {
  const trail = document.querySelector(".trail");
  const boxes = [...trail.children];
  if (boxes.length < 2) return;
  const make = (tag, name) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    node.setAttribute("class", name);
    return node;
  };
  const svg = make("svg", "pipe");
  svg.setAttribute("aria-hidden", "true");
  const lines = ["glass", "water", "glint"].map((name) => make("path", name));
  const joints = boxes.map(() => make("circle", "joint"));
  const drop = make("path", "drop");
  drop.setAttribute("d", "M0 16C-9 16-13 9-13 3C-13-5-4-12 0-22C4-12 13-5 13 3C13 9 9 16 0 16z");
  svg.append(...lines, ...joints, drop);
  trail.append(svg);
  const water = lines[1];

  let laid = null;
  let points = [];
  let samples = [];
  const lay = () => {
    laid = places;
    const { top, width, height } = place(trail);
    // The pipe passes each box on its free side
    points = boxes.map((box, i) => {
      const { top: y, width: w } = place(box);
      const gap = Math.min(36, (width - w) / 2);
      return [i % 2 ? width - w - gap : w + gap, y - top + Math.min(place(box).height / 2, 60)];
    });
    let line = `M${width / 2} -14`;
    let [x, y] = [width / 2, -14];
    samples = [{ at: 0, x, y }];
    for (const [nextX, nextY] of [...points, [width / 2, height + 40]]) {
      const middle = (y + nextY) / 2;
      line += `C${x} ${middle} ${nextX} ${middle} ${nextX} ${nextY}`;
      // Follow the curve here, because asking the browser for points on it is slow
      for (let i = 1; i <= 24; i++) {
        const t = i / 24;
        const u = 1 - t;
        const last = samples[samples.length - 1];
        const point = {
          x: x * (u ** 3 + 3 * u * u * t) + nextX * (3 * u * t * t + t ** 3),
          y: y * u ** 3 + middle * 3 * u * t + nextY * t ** 3,
        };
        point.at = last.at + Math.hypot(point.x - last.x, point.y - last.y);
        samples.push(point);
      }
      [x, y] = [nextX, nextY];
    }
    for (const path of lines) path.setAttribute("d", line);
    joints.forEach((joint, i) => {
      joint.setAttribute("cx", points[i][0]);
      joint.setAttribute("cy", points[i][1]);
    });
    const length = samples[samples.length - 1].at;
    water.setAttribute("pathLength", length);
    water.style.strokeDasharray = `${length} ${length}`;
  };

  onScroll(() => {
    if (laid !== places) lay();
    const top = place(trail).top - scrolled;
    if (top > screen * 1.2 || top + place(trail).height < -screen * 0.2) return;
    const last = samples[samples.length - 1];
    // The water keeps to the same height on the screen
    const level = calm.matches ? last.y : Math.max(samples[0].y, Math.min(last.y, screen * 0.68 - top));
    const next = Math.max(1, samples.findIndex(({ y }) => y >= level));
    const [a, b] = [samples[next - 1], samples[next]];
    const part = clamp((level - a.y) / (b.y - a.y || 1));
    const at = a.at + (b.at - a.at) * part;
    water.style.strokeDashoffset = last.at - at;
    const lean = Math.atan2(b.x - a.x, b.y - a.y) * -180 / Math.PI;
    drop.setAttribute("transform", `translate(${a.x + (b.x - a.x) * part} ${level}) rotate(${lean})`);
    drop.style.display = level >= last.y ? "none" : "";
    joints.forEach((joint, i) => {
      const reached = clamp((level - points[i][1] + 24) / 48);
      joint.classList.toggle("dry", reached < 0.5);
      joint.setAttribute("r", 7 + reached * 3 + Math.sin(reached * Math.PI) * 6);
    });
  });
}

/** The skills fly together onto their pane of glass. */
function gatherSkills() {
  const pane = document.querySelector(".skills");
  const tags = [...pane.children];
  onScroll(() => {
    const seen = (screen - (place(pane).top - scrolled)) / screen;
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
offerTop();
layPipe();
if (!calm.matches) {
  leanIdCard();
  raiseHeadings();
  moveBoxes(".trail article", "sprout", 0.95);
  moveBoxes("#experience article", "unfold");
  moveBoxes(".floating article", "fly");
  moveBoxes(".papers article", "unfold");
  moveBoxes(".about, .skills, .facts > div, .contact, .message", "swing");
  gatherSkills();
}
// The font and the pictures can still move things after the first look
new ResizeObserver(measureAgain).observe(document.body);
// The two layouts are built differently, so a changed setting needs a fresh page
calm.addEventListener("change", () => location.reload());
