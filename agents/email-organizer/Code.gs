/**
 * ইমেইল গোছানোর এজেন্ট
 *
 * রোজ সকালে নতুন ইমেইল দেখে জরুরিগুলোর ছোট তালিকা একটি Google Doc-এ লেখে।
 * Gmail শুধু পড়তে পারে: ইমেইল পাঠানো, মোছা বা বদলানোর অনুমতি এর নেই।
 *
 * চালু করতে start, এখনই তালিকা পেতে runNow, বন্ধ করতে stop চালান।
 */

// ---------- এই অংশটুকু নিজের মতো বদলাতে পারেন ----------

const SETTINGS = {
  // রোজ কয়টার দিকে চলবে (০ থেকে ২৩)
  hour: 8,

  // এদের ইমেইল সব সময় জরুরি। পুরো ঠিকানা বা শুধু ডোমেইন লিখুন।
  // যেমন: ['boss@example.com', 'example.org']
  importantSenders: [],

  // এদের ইমেইল কখনো জরুরি নয়
  ignoredSenders: [],

  // এই শব্দ থাকলে ইমেইল জরুরি হওয়ার সম্ভাবনা বাড়ে
  urgentWords: [
    'urgent', 'asap', 'important', 'deadline', 'due', 'overdue', 'reminder',
    'action required', 'final notice', 'interview', 'invoice', 'payment',
    'security alert', 'expires', 'expiring',
    'জরুরি', 'শেষ তারিখ', 'সাক্ষাৎকার', 'ইন্টারভিউ', 'পেমেন্ট', 'বিল', 'আজকের মধ্যে',
  ],

  // একবারে সর্বোচ্চ কতগুলো ইমেইল দেখবে
  maxMessages: 200,
};

// ---------- এর নিচে বদলানোর দরকার নেই ----------

const URGENT_SCORE = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_LOOKBACK_DAYS = 7;
const DOC_TITLE = 'আমার জরুরি ইমেইল';

/** রোজকার সময় ঠিক করে এবং প্রথম তালিকাটি বানায়। */
function start() {
  deleteTriggers_();
  ScriptApp.newTrigger('runNow').timeBased().everyDays(1).atHour(SETTINGS.hour).create();
  runNow();
}

/** এজেন্ট বন্ধ করে। পুরোনো তালিকার Doc থেকে যায়। */
function stop() {
  deleteTriggers_();
  console.log('এজেন্ট বন্ধ হয়েছে।');
}

/** নতুন ইমেইল দেখে তালিকা লেখে। */
function runNow() {
  const props = PropertiesService.getScriptProperties();
  const now = Date.now();
  const since = lookbackStart(now, Number(props.getProperty('lastRun')));

  const result = fetchEmails_(since);
  const digest = buildDigest(result.emails, SETTINGS);
  const account = Gmail.Users.getProfile('me').emailAddress;
  const url = writeDoc_(props, digest, { since, now, account, truncated: result.truncated });

  // সব ঠিকমতো শেষ হলে তবেই সময়টা মনে রাখে, যাতে ব্যর্থ হলে ইমেইল বাদ না পড়ে
  props.setProperty('lastRun', String(now));
  console.log('জরুরি ' + digest.urgent.length + 'টি। তালিকা: ' + url);
}

function deleteTriggers_() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
}

/** কমপক্ষে গত ২৪ ঘণ্টা, আর আগের দিন না চললে তখন থেকে (সর্বোচ্চ ৭ দিন)। */
function lookbackStart(now, lastRun) {
  const dayAgo = now - DAY_MS;
  if (!lastRun) return dayAgo;
  return Math.max(Math.min(lastRun, dayAgo), now - MAX_LOOKBACK_DAYS * DAY_MS);
}

function fetchEmails_(since) {
  const query = 'in:inbox -from:me after:' + Math.floor(since / 1000);
  const ids = [];
  let pageToken;
  do {
    const page = Gmail.Users.Messages.list('me', {
      q: query,
      maxResults: Math.min(100, SETTINGS.maxMessages - ids.length),
      pageToken,
    });
    (page.messages || []).forEach((m) => ids.push(m.id));
    pageToken = page.nextPageToken;
  } while (pageToken && ids.length < SETTINGS.maxMessages);

  const emails = ids.map((id) => toEmail(Gmail.Users.Messages.get('me', id, {
    format: 'metadata',
    metadataHeaders: ['From', 'Subject', 'List-Unsubscribe'],
  })));
  return { emails, truncated: Boolean(pageToken) };
}

/** Gmail-এর উত্তর থেকে দরকারি অংশটুকু নেয়। */
function toEmail(message) {
  const headers = {};
  ((message.payload && message.payload.headers) || []).forEach((h) => {
    headers[h.name.toLowerCase()] = h.value;
  });
  const from = headers.from || '';
  const bracketed = from.match(/^(.*)<([^<>]+)>\s*$/);
  const address = (bracketed ? bracketed[2] : from).trim().toLowerCase();
  const name = bracketed ? bracketed[1].trim().replace(/^"(.*)"$/, '$1') : '';
  return {
    threadId: message.threadId,
    address,
    name: name || address || '(অজানা প্রেরক)',
    subject: headers.subject || '(বিষয় নেই)',
    snippet: decodeEntities(message.snippet || ''),
    labels: message.labelIds || [],
    isBulk: Boolean(headers['list-unsubscribe']),
  };
}

function decodeEntities(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return text.replace(/&(?:#(\d+)|(amp|lt|gt|quot|apos));/g, (_, code, name) => (
    code ? String.fromCodePoint(Number(code)) : named[name]
  ));
}

function matchesSender(address, list) {
  return list.some((entry) => {
    const wanted = entry.trim().toLowerCase().replace(/^@/, '');
    if (!wanted) return false;
    return address === wanted || address.endsWith('@' + wanted) || address.endsWith('.' + wanted);
  });
}

/** ইংরেজি শব্দ পুরো মিলতে হবে ("residue"-র ভেতরের "due" নয়); বাংলায় বিভক্তি থাকে, তাই শুরু মিললেই হয়। */
function findWord(text, words) {
  return words.find((word) => {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const isLatin = /^[\x00-\x7F]+$/.test(word);
    const end = isLatin ? '(?![\\p{L}\\p{M}\\p{N}])' : '';
    return new RegExp('(?<![\\p{L}\\p{M}\\p{N}])' + escaped + end, 'iu').test(text);
  });
}

/** ইমেইল কতটা জরুরি তার নম্বর ও কারণ। */
function scoreEmail(email, settings) {
  if (matchesSender(email.address, settings.ignoredSenders)) return { score: -10, reasons: [] };

  let score = 0;
  const reasons = [];
  const add = (points, reason) => {
    score += points;
    if (reason) reasons.push(reason);
  };
  const has = (label) => email.labels.includes(label);

  if (matchesSender(email.address, settings.importantSenders)) add(10, 'আপনার জরুরি প্রেরক');
  if (has('STARRED')) add(3, 'তারকা দেওয়া');
  if (has('IMPORTANT')) add(2, 'Gmail জরুরি মনে করছে');

  const inSubject = findWord(email.subject, settings.urgentWords);
  const inSnippet = findWord(email.snippet, settings.urgentWords);
  if (inSubject) add(2, 'বিষয়ে "' + inSubject + '" আছে');
  else if (inSnippet) add(1, 'লেখায় "' + inSnippet + '" আছে');

  const isAutomatic = email.isBulk || /^(no-?reply|do-?not-?reply|notifications?|newsletter)\b/.test(email.address);
  if (!isAutomatic) add(1, 'সরাসরি কোনো ব্যক্তির লেখা মনে হচ্ছে');
  if (email.isBulk) add(-2);
  if (isPromotion(email)) add(-3);

  return { score, reasons };
}

function isPromotion(email) {
  return ['CATEGORY_PROMOTIONS', 'CATEGORY_SOCIAL', 'CATEGORY_FORUMS']
    .some((label) => email.labels.includes(label));
}

/** একই কথোপকথন একবারই দেখায় (সবচেয়ে জরুরি ইমেইলটি), তারপর তিন ভাগে সাজায়। */
function buildDigest(emails, settings) {
  const byThread = new Map();
  emails.forEach((email) => {
    const item = Object.assign({}, email, scoreEmail(email, settings));
    const existing = byThread.get(email.threadId);
    if (!existing || item.score > existing.score) byThread.set(email.threadId, item);
  });

  const items = Array.from(byThread.values()).sort((a, b) => b.score - a.score);
  const urgent = items.filter((i) => i.score >= URGENT_SCORE);
  const rest = items.filter((i) => i.score < URGENT_SCORE);
  return {
    urgent,
    others: rest.filter((i) => !isPromotion(i)),
    promotionCount: rest.filter(isPromotion).length,
  };
}

function openDoc_(props) {
  const id = props.getProperty('docId');
  if (id) {
    try {
      return DocumentApp.openById(id);
    } catch (e) {
      console.warn('আগের Doc খোলা যায়নি, নতুন বানানো হচ্ছে: ' + e.message);
    }
  }
  const doc = DocumentApp.create(DOC_TITLE);
  props.setProperty('docId', doc.getId());
  return doc;
}

function writeDoc_(props, digest, info) {
  const doc = openDoc_(props);
  const body = doc.getBody();
  const heading = DocumentApp.ParagraphHeading;
  const time = (ms) => Utilities.formatDate(new Date(ms), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');

  // আগের লাইনের লিংক ও স্টাইল যেন নতুন লাইনে না আসে, তাই প্রতিবার ঠিক করে দেয়
  const line = (text, style, url) => {
    const paragraph = body.appendParagraph(text);
    paragraph.setHeading(style || heading.NORMAL);
    if (text) paragraph.editAsText().setLinkUrl(url || null);
  };
  const link = (item) => 'https://mail.google.com/mail/?authuser=' +
    encodeURIComponent(info.account) + '#all/' + item.threadId;

  body.clear();
  line(DOC_TITLE, heading.HEADING1);
  line(time(info.since) + ' থেকে ' + time(info.now) + ' পর্যন্ত আসা ইমেইল');
  if (info.truncated) {
    line('ইমেইল অনেক বেশি ছিল, তাই শুধু সবচেয়ে নতুন ' + SETTINGS.maxMessages + 'টি দেখা হয়েছে।');
  }

  line('জরুরি (' + digest.urgent.length + ')', heading.HEADING2);
  if (!digest.urgent.length) line('জরুরি কিছু পাওয়া যায়নি।');
  digest.urgent.forEach((item) => {
    line(item.subject, heading.HEADING3, link(item));
    line('প্রেরক: ' + item.name);
    if (item.snippet) line(item.snippet);
    line('কেন জরুরি: ' + item.reasons.join(', '));
  });

  line('অন্যান্য (' + digest.others.length + ')', heading.HEADING2);
  digest.others.forEach((item) => line(item.name + ': ' + item.subject, heading.NORMAL, link(item)));

  line('প্রচার ও সোশ্যাল: ' + digest.promotionCount + 'টি', heading.HEADING2);

  doc.saveAndClose();
  return doc.getUrl();
}
