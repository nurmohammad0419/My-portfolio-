// Fills the page from the profile file of the chosen language. Empty values and
// values that still start with "TODO:" are left out, along with any block that
// ends up empty.

const LANGUAGES = {
  en: { file: "content/profile.json", locale: "en-US" },
  bn: { file: "content/profile.bn.json", locale: "bn-BD" },
};

// The English labels are the text already in index.html.
const BANGLA_LABELS = {
  skip: "মূল লেখায় যান",
  projects: "প্রজেক্ট",
  experience: "অভিজ্ঞতা",
  websites: "ওয়েবসাইট",
  websitesAndBots: "ওয়েবসাইট ও বট",
  skills: "দক্ষতা",
  contact: "যোগাযোগ",
  getInTouch: "যোগাযোগ করুন",
  previous: "আগেরটি",
  pause: "থামান",
  next: "পরেরটি",
  education: "শিক্ষা",
  software: "সফটওয়্যার",
  languages: "ভাষা",
  licences: "লাইসেন্স",
  loadError: "তথ্য আনা যায়নি। পেজটি আবার লোড করুন।",
};

const TEXT = {
  en: {
    present: "Present",
    types: { website: "Website", bot: "Bot" },
    inLanguages: (names) => `In ${names}`,
    portrait: (name) => `Portrait of ${name}`,
    description: (name) => `${name}: projects, experience, skills and contact.`,
  },
  bn: {
    present: "বর্তমান",
    types: { website: "ওয়েবসাইট", bot: "বট" },
    inLanguages: (names) => `ভাষা: ${names}`,
    portrait: (name) => `${name}-এর ছবি`,
    description: (name) => `${name}: প্রজেক্ট, অভিজ্ঞতা, দক্ষতা ও যোগাযোগ।`,
  },
};

const requested = new URLSearchParams(location.search).get("lang");
const language = Object.hasOwn(LANGUAGES, requested ?? "") ? requested : "en";
const text = TEXT[language];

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
  if (value.trim().toLowerCase() === "present") return text.present;
  const match = value.trim().match(/^(\d{4})(?:-(0[1-9]|1[0-2]))?$/);
  if (!match) return value;
  const [, year, month] = match;
  const options = { year: "numeric", timeZone: "UTC", ...(month && { month: "short" }) };
  return new Intl.DateTimeFormat(LANGUAGES[language].locale, options).format(Date.UTC(year, (month ?? 1) - 1));
}

function record(title, item) {
  const where = joined([item.organization, item.location], ", ");
  const highlights = listItems(item.highlights);
  return element("article", [
    element("p", joined([item.start, item.end].map(formatDate), " – "), "when"),
    element("div", [
      element("h3", isWebLink(item.link) ? link(title, item.link) : title),
      where && element("p", where, "where"),
      has(item.description) && element("p", item.description),
      highlights.length > 0 && element("ul", highlights),
    ]),
  ]);
}

function digitalRecord({ name, type, url, description, languages = [], links = [] }) {
  const languageNames = joined(languages, ", ");
  const channels = webLinks(links);
  return element("article", [
    element("p", text.types[type] ?? "", "when"),
    element("div", [
      element("h3", isWebLink(url) ? link(name, url) : name),
      languageNames && element("p", text.inLanguages(languageNames), "where"),
      has(description) && element("p", description),
      channels.length > 0 && element("ul", channels, "channels"),
    ]),
  ]);
}

function photo(profile) {
  if (!has(profile.photo)) return null;
  const image = element("img");
  image.src = profile.photo;
  image.alt = has(profile.name) ? text.portrait(profile.name) : "";
  return image;
}

function render(profile) {
  if (has(profile.name)) {
    fill("name", profile.name);
    document.title = joined([profile.name, profile.profession], " | ");
    document.querySelector('meta[name="description"]').content =
      text.description(joined([profile.name, profile.profession], ", "));
  }
  fill("profession", joined([profile.profession, profile.tagline], ", "));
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

document.documentElement.lang = language;
document.querySelector(`.languages a[lang="${language}"]`).setAttribute("aria-current", "true");
if (language === "bn") {
  for (const node of document.querySelectorAll("[data-label]")) {
    node.textContent = BANGLA_LABELS[node.dataset.label];
  }
}

fetch(LANGUAGES[language].file)
  .then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then((profile) => {
    render(profile);
    // The page is complete without these two, so a failure here is harmless
    import("./motion.js").catch((error) => console.warn("No 3D cards", error));
    import("./scene.js").catch((error) => console.warn("No 3D background", error));
  })
  .catch((error) => {
    console.error(`Could not load ${LANGUAGES[language].file}`, error);
    for (const section of document.querySelectorAll("main > section")) section.hidden = true;
    document.getElementById("notice").hidden = false;
  });
