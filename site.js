// Fills the page from content/profile.json. Empty values and values that still
// start with "TODO:" are left out, along with any block that ends up empty.

// When the site is published, .github/prerender runs this file once and saves the filled
// page, so that search engines can read it. In the browser it fills the page again.

// The details sit next to this file, because the published site keeps each version in a
// folder. Pictures and the CV use their address outside that folder, which stays the same
// from one version to the next, so that search engines can keep it.
const SCRIPT = document.currentScript.src;
const local = (path) => new URL(path, SCRIPT).href;
const PROFILE = "content/profile.json";

const has = (value) =>
  typeof value === "string" && value.trim() !== "" && !value.trim().startsWith("TODO:");

const isWebLink = (value) => has(value) && /^https?:\/\//i.test(value.trim());

const joined = (values, separator) => values.filter(has).join(separator);

function element(tag, content = [], className = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...[content].flat().filter(Boolean));
  return node;
}

function link(text, href) {
  const node = element("a", text);
  node.href = href;
  return node;
}

const listItems = (values = []) => values.filter(has).map((value) => element("li", value));

const webLinks = (links) => links
  .filter(({ label, url }) => has(label) && isWebLink(url))
  .map(({ label, url }) => element("li", link(label, url)));

function fill(name, content) {
  const target = document.querySelector(`[data-field="${name}"]`);
  const nodes = [content].flat().filter(Boolean);
  target.replaceChildren(...nodes);
  const block = target.closest(".facts > div") ?? target;
  block.hidden = nodes.length === 0;
}

function formatDate(value) {
  if (!has(value)) return "";
  if (value.trim().toLowerCase() === "present") return "Present";
  const match = value.trim().match(/^(\d{4})(?:-(0[1-9]|1[0-2]))?$/);
  if (!match) return value;
  const [, year, month] = match;
  const options = { year: "numeric", timeZone: "UTC", ...(month && { month: "short" }) };
  return new Intl.DateTimeFormat("en-US", options).format(Date.UTC(year, (month ?? 1) - 1));
}

/** A box that shows its head, and the rest when it is opened. Wide screens start with it open. */
function foldable(head, rest) {
  const box = element("details", [element("summary", element("div", head)), element("div", rest, "rest")]);
  box.open = matchMedia("(min-width: 56.01rem)").matches;
  return box;
}

function record(title, item) {
  const where = joined([item.organization, item.location], ", ");
  const highlights = listItems(item.highlights);
  const head = [
    element("p", joined([item.start, item.end].map(formatDate), " to "), "when"),
    element("h3", isWebLink(item.link) ? link(title, item.link) : title),
    where && element("p", where, "where"),
  ];
  const rest = [
    has(item.description) && element("p", item.description),
    highlights.length > 0 && element("ul", highlights),
    gallery(item.photos),
  ].filter(Boolean);
  return element("article", rest.length > 0 ? foldable(head, rest) : head);
}

/** A project on the map. motion.js reads where it is from the data attributes. */
function stop(item) {
  const node = element("article", [
    element("h3", isWebLink(item.link) ? link(item.name, item.link) : item.name),
    element("p", joined([item.start, item.end].map(formatDate), " to "), "when"),
    element("p", joined([item.organization, item.location], ", "), "where"),
    has(item.description) && element("p", item.description),
    gallery(item.photos),
  ]);
  if (item.map?.length === 2) {
    [node.dataset.lon, node.dataset.lat] = item.map;
    node.dataset.place = item.location;
  }
  return node;
}

/** Opens a photo over the page. */
function view({ src, caption }) {
  const viewer = document.querySelector(".viewer");
  const image = viewer.querySelector("img");
  image.src = src;
  image.alt = caption;
  viewer.querySelector("p").textContent = caption;
  viewer.showModal();
}

function photoButton(src, caption, tag = "") {
  const image = element("img");
  image.src = src;
  image.alt = caption;
  image.loading = "lazy";
  const button = element("button", [image, tag && element("span", tag)], "photo-button");
  button.type = "button";
  button.addEventListener("click", () => view({ src, caption: joined([tag, caption], ": ") }));
  return button;
}

/** Work photos. An entry is one photo, { src, caption }, or a comparison, { before, after, caption }. */
function gallery(photos = []) {
  const figures = photos.map(({ src, before, after, caption = "" }) => {
    const pictures = has(before) && has(after)
      ? [photoButton(before, caption, "Before"), photoButton(after, caption, "After")]
      : has(src) && [photoButton(src, caption)];
    return pictures && element("figure", [element("div", pictures), has(caption) && element("figcaption", caption)]);
  }).filter(Boolean);
  return figures.length > 0 && element("div", figures, "gallery");
}

/** The first sentence, with the others folded away. */
function introduction(text) {
  if (!has(text)) return null;
  const first = text.trim().match(/^.+?[.!?](?=\s)/)?.[0];
  if (!first) return element("p", text);
  return foldable(element("p", first), element("p", text.trim().slice(first.length).trim()));
}

function digitalRecord({ name, url, description, languages = [], links = [] }) {
  const languageNames = joined(languages, ", ");
  const channels = webLinks(links);
  return element("article", [
    element("div", [
      element("h3", isWebLink(url) ? link(name, url) : name),
      languageNames && element("p", `In ${languageNames}`, "where"),
      has(description) && element("p", description),
      channels.length > 0 && element("ul", channels, "channels"),
    ]),
  ]);
}

/** A licence or certificate. With an `image` it shows the paper itself. */
function paper({ name, detail, image }) {
  return element("article", [
    has(image) && photoButton(image, name),
    element("div", [element("h3", name), has(detail) && element("p", detail, "where")]),
  ]);
}

/** The site has no server, so the visitor's own email app opens with the message written in it. */
function messageForm(email) {
  const form = document.getElementById("message");
  form.hidden = !has(email);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const { name, message } = Object.fromEntries(new FormData(form));
    const subject = encodeURIComponent(`Portfolio message from ${name}`);
    const body = encodeURIComponent(`${message}\n\n${name}`);
    location.href = `mailto:${email.trim()}?subject=${subject}&body=${body}`;
    form.querySelector("[role=status]").textContent =
      `Your email app should open now. Press send there. If it does not open, write to ${email}.`;
  });
}

function photo({ name }, src) {
  if (!has(src)) return null;
  const image = element("img");
  image.src = src;
  image.alt = has(name) ? `${name} at work` : "";
  return image;
}

function render(profile) {
  if (has(profile.name)) fill("name", profile.name);
  fill("profession", joined([profile.profession, profile.tagline], ", "));
  fill("place", joined([profile.location], ""));
  fill("intro", introduction(profile.intro));
  document.getElementById("about").hidden = !has(profile.intro);
  fill("workPhoto", photo(profile, [profile.workPhoto, profile.photo].find(has)));
  fill("contactPhoto", photo(profile, profile.contactPhoto));

  fill("projects", (profile.projects ?? []).filter(({ name }) => has(name))
    .map(stop));
  fill("experience", (profile.experience ?? []).filter(({ role }) => has(role))
    .map((item) => record(item.role, item)));

  const digital = (profile.digitalProjects ?? []).filter(({ name }) => has(name));
  fill("digitalProjects", digital.map(digitalRecord));
  document.getElementById("online").hidden = digital.length === 0;
  document.querySelector('nav a[href="#online"]').hidden = digital.length === 0;

  fill("skills", listItems(profile.skills));
  fill("technicalSkills", listItems(profile.technicalSkills));
  fill("languages", listItems(profile.languages));
  const licenses = (profile.licenses ?? []).map((item) => (typeof item === "string" ? { name: item } : item));
  const education = (profile.education ?? []).map(({ degree, institution, year, image }) =>
    ({ name: degree, detail: joined([institution, formatDate(year)], ", "), image }));
  const papers = [...licenses, ...education].filter(({ name }) => has(name));
  fill("certificates", papers.map(paper));
  document.getElementById("certificates").hidden = papers.length === 0;

  const cv = document.querySelector('[data-field="cv"]');
  cv.hidden = !has(profile.cv);
  if (has(profile.cv)) {
    cv.href = profile.cv;
    cv.download = profile.cv.split("/").pop();
  }

  const { email, whatsapp, links = [] } = profile.contact ?? {};
  fill("contact", [
    has(whatsapp) && element("li", link("Message on WhatsApp", `https://wa.me/${whatsapp.replace(/\D/g, "")}`), "whatsapp"),
    has(email) && element("li", link(email, `mailto:${email.trim()}`)),
    ...webLinks(links),
  ]);
  messageForm(email);
}

fetch(local(PROFILE))
  .then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then((profile) => {
    render(profile);
    // The page is complete without this, so a failure here is harmless
    import("./motion.js").catch((error) => console.warn("No map", error));
  })
  .catch((error) => {
    console.error(`Could not load ${PROFILE}`, error);
    // The published page already holds the details
    if (document.querySelector('[data-field="projects"]').children.length > 0) return;
    for (const section of document.querySelectorAll("main > section")) section.hidden = true;
    document.getElementById("notice").hidden = false;
  });
