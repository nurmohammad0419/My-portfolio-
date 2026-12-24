// নকল ইমেইল দিয়ে Code.gs পরীক্ষা করে। চালাতে: node --test agents/email-organizer/test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const DAY = 24 * 60 * 60 * 1000;
const code = fs.readFileSync(path.join(__dirname, 'Code.gs'), 'utf8');

function message(id, from, subject, { snippet = '', labels = [], bulk = false, thread = id } = {}) {
  const headers = [{ name: 'From', value: from }, { name: 'Subject', value: subject }];
  if (bulk) headers.push({ name: 'List-Unsubscribe', value: '<https://example.com/u>' });
  return { id, threadId: thread, snippet, labelIds: ['INBOX', ...labels], payload: { headers } };
}

// Google-এর সার্ভিসগুলোর নকল। এজেন্ট যা যা ডাকে শুধু তা-ই আছে, তাই পাঠানোর চেষ্টা করলে টেস্ট ভাঙবে।
function load(messages = [], { failDoc = false } = {}) {
  const state = { props: {}, lines: [], triggers: [], queries: [], docsCreated: 0 };
  const doc = {
    getId: () => 'doc1',
    getUrl: () => 'https://docs.example/doc1',
    saveAndClose: () => { if (failDoc) throw new Error('save failed'); },
    getBody: () => ({
      clear: () => { state.lines = []; },
      appendParagraph: (text) => {
        const entry = { text };
        state.lines.push(entry);
        return {
          setHeading: (h) => { entry.heading = h; },
          editAsText: () => ({ setLinkUrl: (u) => { entry.url = u; } }),
        };
      },
    }),
  };
  const context = vm.createContext({
    console: { log() {}, warn() {} },
    Gmail: { Users: {
      getProfile: () => ({ emailAddress: 'me@example.com' }),
      Messages: {
        list: (_, { q, maxResults, pageToken }) => {
          state.queries.push(q);
          const from = Number(pageToken || 0);
          const next = from + maxResults;
          return {
            messages: messages.length ? messages.slice(from, next).map(({ id }) => ({ id })) : undefined,
            nextPageToken: next < messages.length ? String(next) : undefined,
          };
        },
        get: (_, id) => messages.find((m) => m.id === id),
      },
    } },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: (k) => state.props[k] ?? null,
      setProperty: (k, v) => { state.props[k] = v; },
    }) },
    DocumentApp: {
      ParagraphHeading: { NORMAL: 'N', HEADING1: 'H1', HEADING2: 'H2', HEADING3: 'H3' },
      create: () => { state.docsCreated += 1; return doc; },
      openById: () => doc,
    },
    ScriptApp: {
      getProjectTriggers: () => [...state.triggers],
      deleteTrigger: (t) => { state.triggers = state.triggers.filter((x) => x !== t); },
      newTrigger: (name) => {
        const t = { name };
        const b = {
          timeBased: () => b,
          everyDays: () => b,
          atHour: (h) => { t.hour = h; return b; },
          create: () => { state.triggers.push(t); },
        };
        return b;
      },
    },
    Session: { getScriptTimeZone: () => 'Asia/Riyadh' },
    Utilities: { formatDate: (d) => d.toISOString() },
  });
  vm.runInContext(code + '\n;globalThis.SETTINGS = SETTINGS;', context);
  return { agent: context, state };
}

const section = (lines, title) => {
  const start = lines.findIndex((l) => l.heading === 'H2' && l.text.startsWith(title));
  const end = lines.findIndex((l, i) => i > start && l.heading === 'H2');
  return lines.slice(start, end === -1 ? undefined : end).map((l) => l.text).join('\n');
};

test('ইমেইল তিন ভাগে সাজিয়ে Doc-এ লেখে', () => {
  const { agent, state } = load([
    message('a', 'Rahim <rahim@example.com>', 'Interview tomorrow', { snippet: 'Don&#39;t be late' }),
    message('b', 'করিম <karim@example.com>', 'জরুরি কাগজপত্র'),
    message('c', 'Shop <news@shop.example>', 'Final notice: urgent sale', { bulk: true, labels: ['CATEGORY_PROMOTIONS'] }),
    message('d', 'Friend <friend@example.com>', 'কেমন আছো'),
  ]);
  agent.runNow();
  const urgent = section(state.lines, 'জরুরি');
  assert.match(urgent, /জরুরি \(2\)/);
  assert.match(urgent, /Interview tomorrow/);
  assert.match(urgent, /Don't be late/);
  assert.match(urgent, /জরুরি কাগজপত্র/);
  assert.match(section(state.lines, 'অন্যান্য'), /কেমন আছো/);
  assert.match(section(state.lines, 'প্রচার'), /1টি/);
  const linked = state.lines.find((l) => l.text === 'Interview tomorrow');
  assert.equal(linked.url, 'https://mail.google.com/mail/?authuser=me%40example.com#all/a');
});

test('ইনবক্স খালি থাকলেও চলে', () => {
  const { agent, state } = load();
  agent.runNow();
  assert.match(section(state.lines, 'জরুরি'), /জরুরি কিছু পাওয়া যায়নি/);
});

test('নিজের জরুরি ও বাদ দেওয়া প্রেরক মানে', () => {
  const { agent } = load();
  const settings = { ...agent.SETTINGS, importantSenders: ['@office.example'], ignoredSenders: ['spam@x.example'] };
  const score = (m) => agent.scoreEmail(agent.toEmail(m), settings).score;
  assert.ok(score(message('a', 'hr@office.example', 'hello', { bulk: true })) >= 3);
  assert.ok(score(message('b', 'x@notoffice.example', 'hello')) < 3);
  assert.ok(score(message('c', 'spam@x.example', 'urgent', { labels: ['STARRED', 'IMPORTANT'] })) < 3);
});

test('শব্দের ভেতরের অংশ মেলায় না, বাংলা বিভক্তি মেলায়', () => {
  const { agent } = load();
  const words = agent.SETTINGS.urgentWords;
  assert.equal(agent.findWord('residue report', words), undefined);
  assert.equal(agent.findWord('Payment DUE today', ['due']), 'due');
  assert.equal(agent.findWord('পেমেন্টের খবর', words), 'পেমেন্ট');
  assert.equal(agent.findWord('মোবিল কিনুন', words), undefined);
});

test('একই কথোপকথন একবার দেখায়', () => {
  const { agent, state } = load([
    message('a', 'r@example.com', 'hello', { thread: 't' }),
    message('b', 'r@example.com', 'urgent', { thread: 't' }),
  ]);
  agent.runNow();
  assert.match(section(state.lines, 'জরুরি'), /জরুরি \(1\)/);
  assert.match(section(state.lines, 'অন্যান্য'), /\(0\)/);
});

test('সীমার বেশি ইমেইল থাকলে জানায়', () => {
  const { agent, state } = load(Array.from({ length: 250 }, (_, i) => message('m' + i, 'r@example.com', 'hi')));
  agent.runNow();
  assert.match(section(state.lines, 'অন্যান্য'), /\(200\)/);
  assert.ok(state.lines.some((l) => l.text.includes('সবচেয়ে নতুন 200টি')));
});

test('কতদিন পেছনে দেখবে', () => {
  const { agent } = load();
  const now = 100 * DAY;
  assert.equal(agent.lookbackStart(now, 0), now - DAY);
  assert.equal(agent.lookbackStart(now, now - 1000), now - DAY);
  assert.equal(agent.lookbackStart(now, now - 3 * DAY), now - 3 * DAY);
  assert.equal(agent.lookbackStart(now, now - 30 * DAY), now - 7 * DAY);
});

test('Doc লেখা ব্যর্থ হলে সময় মনে রাখে না', () => {
  const { agent, state } = load([], { failDoc: true });
  assert.throws(() => agent.runNow(), /save failed/);
  assert.equal(state.props.lastRun, undefined);
});

test('start বারবার চালালেও একটিই ট্রিগার ও একটিই Doc, stop সব বন্ধ করে', () => {
  const { agent, state } = load();
  agent.start();
  agent.start();
  assert.equal(state.triggers.length, 1);
  assert.equal(state.triggers[0].name, 'runNow');
  assert.equal(state.docsCreated, 1);
  agent.stop();
  assert.equal(state.triggers.length, 0);
});

test('অনুমতি শুধু পড়ার', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'appsscript.json'), 'utf8'));
  const mail = manifest.oauthScopes.filter((s) => /mail/.test(s));
  assert.deepEqual(mail, ['https://www.googleapis.com/auth/gmail.readonly']);
});
