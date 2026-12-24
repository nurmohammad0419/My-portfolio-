// content/profile.json থেকে আসল তথ্য এনে পেজের নমুনা লেখার জায়গায় বসায়।
// "TODO:" দিয়ে শুরু বা খালি মান বাদ যায়, তাই সেখানে নমুনা থেকে যায়।

const has = (value) =>
  typeof value === "string" && value.trim() !== "" && !value.trim().startsWith("TODO:");

const isWebLink = (value) => has(value) && /^https?:\/\//i.test(value.trim());

function element(tag, content, className) {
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

function setField(name, content) {
  document.querySelector(`[data-field="${name}"]`).replaceChildren(content);
}

function setList(name, items) {
  if (items.length) document.querySelector(`[data-list="${name}"]`).replaceChildren(...items);
}

function formatDate(value) {
  if (!has(value)) return "";
  if (value.trim().toLowerCase() === "present") return "বর্তমান";
  const match = value.trim().match(/^(\d{4})(?:-(0[1-9]|1[0-2]))?$/);
  if (!match) return value;
  const [, year, month] = match;
  const options = { year: "numeric", timeZone: "UTC", ...(month && { month: "long" }) };
  return new Intl.DateTimeFormat("bn-BD", options).format(Date.UTC(year, (month ?? 1) - 1));
}

function historyItem(title, place, item) {
  const when = [item.start, item.end].map(formatDate).filter(Boolean).join(" – ");
  return element("article", [
    element("p", when, "when"),
    element("div", [
      element("h3", title),
      has(place) && element("p", place, "where"),
      has(item.description) && element("p", item.description),
    ]),
  ]);
}

function render(profile) {
  if (has(profile.name)) {
    setField("name", profile.name);
    document.title = `${profile.name} | পোর্টফোলিও`;
    document.querySelector('meta[name="description"]').content =
      `${profile.name}: পরিচয়, দক্ষতা, প্রজেক্ট, অভিজ্ঞতা ও যোগাযোগ।`;
  }
  if (has(profile.profession)) setField("profession", profile.profession);
  if (has(profile.intro)) setField("intro", profile.intro);
  if (has(profile.photo)) {
    const photo = element("img");
    photo.src = profile.photo;
    photo.alt = has(profile.name) ? `${profile.name}-এর ছবি` : "প্রোফাইল ছবি";
    setField("photo", photo);
  }

  setList("skills", (profile.skills ?? []).filter(has).map((skill) => element("li", skill)));

  setList("projects", (profile.projects ?? []).filter((item) => has(item.name)).map((item) =>
    element("article", [
      element("h3", isWebLink(item.link) ? link(item.name, item.link) : item.name),
      has(item.description) && element("p", item.description),
    ])));

  setList("experience", (profile.experience ?? []).filter((item) => has(item.role))
    .map((item) => historyItem(item.role, item.organization, item)));

  setList("education", (profile.education ?? []).filter((item) => has(item.degree))
    .map((item) => historyItem(item.degree, item.institution, item)));

  const { email, links = [] } = profile.contact ?? {};
  if (has(email)) setField("email", link(email, `mailto:${email.trim()}`));
  setList("links", links.filter((item) => has(item.label) && isWebLink(item.url))
    .map((item) => element("li", link(item.label, item.url))));

  // সব নমুনা সরে গেলে খসড়ার নোটও সরে যায়
  if (!document.querySelector("main .todo")) document.getElementById("draft-note").remove();
}

fetch("content/profile.json")
  .then((response) => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then(render)
  .catch((error) => console.warn("content/profile.json পড়া যায়নি, নমুনা লেখা দেখানো হচ্ছে।", error));
