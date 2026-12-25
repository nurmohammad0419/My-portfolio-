// Runs site.js on index.html and saves the filled page, with the details that search
// engines read as structured data. Usage: node prerender.mjs <site folder>

import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { JSDOM } from "jsdom";

const site = process.argv[2];
const read = (name) => readFile(join(site, name), "utf8");
const profile = JSON.parse(await read("content/profile.json"));

const html = await read("index.html");
const address = html.match(/<link rel="canonical" href="([^"]+)">/)[1];
const { window } = new JSDOM(html, { url: address, runScripts: "outside-only" });
const { document } = window;

// What site.js needs from a browser. The boxes stay folded, as on a phone.
Object.defineProperty(document, "currentScript", { value: { src: `${address}site.js` } });
window.matchMedia = () => ({ matches: false });
window.fetch = async () => ({ ok: true, json: async () => profile });
window.console.warn = () => {}; // motion.js is not loaded here
window.eval(await read("site.js"));

const filled = () => document.querySelector('[data-field="contact"]').children.length > 0;
for (let tries = 0; !filled() && tries < 100; tries++) await wait(20);
if (!filled() || !document.getElementById("notice").hidden) throw new Error("site.js did not fill the page");

document.querySelector("noscript").remove();
document.getElementById("message").hidden = true; // The form needs its script

const has = (value) => typeof value === "string" && value.trim() !== "" && !value.startsWith("TODO:");
const current = profile.experience.find(({ end }) => end === "present");
const data = document.createElement("script");
data.type = "application/ld+json";
data.textContent = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  url: address,
  mainEntity: {
    "@type": "Person",
    name: profile.name,
    jobTitle: profile.profession,
    description: profile.intro,
    url: address,
    image: new URL(profile.photo, address).href,
    address: profile.location,
    worksFor: current && { "@type": "Organization", name: current.organization },
    knowsAbout: profile.skills.filter(has),
    knowsLanguage: profile.languages.filter(has),
    sameAs: profile.contact.links.map(({ url }) => url).filter(has),
  },
}).replaceAll("<", "\\u003c");
document.head.append(data);

await writeFile(join(site, "index.html"), `<!doctype html>\n${document.documentElement.outerHTML}\n`);
window.close();
