// Fills the page from content/profile.json. Empty values and values that still
// start with "TODO:" are left out, along with any block that ends up empty.

// Paths are relative to this file, because the published site keeps each version in a folder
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
    element("p", joined([item.start, item.end].map(formatDate), " – "), "when"),
    element("h3", isWebLink(item.link) ? link(title, item.link) : title),
    where && element("p", where, "where"),
  ];
  const rest = [
    has(item.description) && element("p", item.description),
    highlights.length > 0 && element("ul", highlights),
  ].filter(Boolean);
  return element("article", rest.length > 0 ? foldable(head, rest) : head);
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

function photo(profile) {
  if (!has(profile.photo)) return null;
  const image = element("img");
  image.src = local(profile.photo);
  image.alt = has(profile.name) ? `Portrait of ${profile.name}` : "";
  return image;
}

function render(profile) {
  if (has(profile.name)) {
    fill("name", profile.name);
    document.title = joined([profile.name, profile.profession], " | ");
    document.querySelector('meta[name="description"]').content =
      `${joined([profile.name, profile.profession], ", ")}: projects, experience, skills and contact.`;
  }
  fill("profession", joined([profile.profession, profile.tagline], ", "));
  fill("place", joined([profile.location], ""));
  fill("intro", introduction(profile.intro));
  fill("photo", photo(profile));

  fill("projects", (profile.projects ?? []).filter(({ name }) => has(name))
    .map((item) => record(item.name, item)));
  fill("experience", (profile.experience ?? []).filter(({ role }) => has(role))
    .map((item) => record(item.role, item)));

  const digital = (profile.digitalProjects ?? []).filter(({ name }) => has(name));
  fill("digitalProjects", digital.map(digitalRecord));
  document.getElementById("online").hidden = digital.length === 0;
  document.querySelector('nav a[href="#online"]').hidden = digital.length === 0;

  fill("skills", listItems(profile.skills));
  fill("technicalSkills", listItems(profile.technicalSkills));
  fill("languages", listItems(profile.languages));
  fill("licenses", listItems(profile.licenses));
  fill("education", (profile.education ?? []).filter(({ degree }) => has(degree))
    .map(({ degree, institution, year }) => element("li", joined([degree, institution, formatDate(year)], ", "))));

  const { email, links = [] } = profile.contact ?? {};
  fill("contact", [
    has(email) && element("li", link(email, `mailto:${email.trim()}`)),
    ...webLinks(links),
  ]);
}

fetch(local(PROFILE))
  .then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then((profile) => {
    render(profile);
    // The page is complete without this, so a failure here is harmless
    import("./motion.js").catch((error) => console.warn("No 3D cards", error));
  })
  .catch((error) => {
    console.error(`Could not load ${PROFILE}`, error);
    for (const section of document.querySelectorAll("main > section")) section.hidden = true;
    document.getElementById("notice").hidden = false;
  });
