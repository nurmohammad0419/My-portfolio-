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

function record(title, item) {
  const where = joined([item.organization, item.location], ", ");
  const highlights = listItems(item.highlights);
  return element("article", [
    element("h3", isWebLink(item.link) ? link(title, item.link) : title),
    where && element("p", where, "where"),
    element("p", joined([item.start, item.end].map(formatDate), " – "), "when"),
    has(item.description) && element("p", item.description),
    highlights.length > 0 && element("ul", highlights, "highlights"),
  ]);
}

function digitalRecord({ name, url, description, languages = [], links = [] }) {
  const languageNames = joined(languages, ", ");
  const channels = webLinks(links);
  return element("article", [
    element("h3", isWebLink(url) ? link(name, url) : name),
    languageNames && element("p", `In ${languageNames}`, "where"),
    has(description) && element("p", description),
    channels.length > 0 && element("ul", channels, "channels"),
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
  fill("profession", joined([profile.profession], ""));
  fill("work", joined([profile.profession, profile.tagline], ", "));
  fill("place", joined([profile.location], ""));
  fill("intro", joined([profile.intro], ""));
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

// The sections leave room for the 3D world. Without WebGL they close up to a plain page.
const page = document.documentElement.classList;
if (document.createElement("canvas").getContext("webgl2")) page.add("has-world");

fetch(local(PROFILE))
  .then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then(async (profile) => {
    render(profile);
    if (!page.contains("has-world")) return;
    try {
      const [{ startWorld }] = await Promise.all([
        import("./world/world.js"),
        document.fonts.load('800 40px "Anek Bangla"').catch(() => {}), // The signs are painted with it
      ]);
      startWorld(profile);
    } catch (error) {
      console.warn("No 3D world", error);
      page.remove("has-world");
    }
  })
  .catch((error) => {
    console.error(`Could not load ${PROFILE}`, error);
    page.remove("has-world");
    for (const section of document.querySelectorAll("main > section")) section.hidden = true;
    document.getElementById("notice").hidden = false;
  });
