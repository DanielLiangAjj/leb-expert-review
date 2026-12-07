// The shell of the page: welcome (start or resume with a code), the home screen with every part, the top bar,
// saving and the download. The parts themselves are in key.js (check of an answer key), case.js (case study judging)
// and records.js (second reading of records).
import { h } from './dom.js';
import * as store from './storage.js';
import * as sync from './sync.js';
import * as api from './api.js';
import * as keyPart from './key.js';
import * as casePart from './case.js';
import * as recordPart from './records.js';

/** Stored with every answer; bump it whenever an answer format changes. */
export const APP_VERSION = '1.1';
const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32: no I, L, O, U
const CODE_RE = /^[0-9A-HJKMNP-TV-Z]{10}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BRAND = 'Expert review';
const PURPOSE = 'We built an evidence base automatically from the abstracts of randomized trials: for each abstract, a program writes down every result it states between two groups. '
  + 'Before we report how well the program reads, what it is measured against has to be checked by clinicians from outside the project. This page holds those checks. '
  + 'Each part has its own instructions and can be done on its own. Every answer is saved as you go, so you can stop at any point and continue later on this or another device.';
const DOT = {
  saved: ['Saved', 'All answers are saved on the server.'],
  saving: ['Saving…', 'Saving your latest answers to the server.'],
  offline: ['Offline', 'The server cannot be reached. Your answers are kept in this browser and will be sent automatically when the connection returns.'],
  local: ['This browser only', 'No server is configured: answers are saved in this browser only.'],
};

let session = null;   // {code, name, email, answers: Map "sheet/item" -> record, serverCompleted}
let syncInfo = sync.info();
let bannerSig = '';

const $ = (id) => document.getElementById(id);
const time = (iso) => Date.parse(iso) || 0;
const mount = (node) => $('main').replaceChildren(node);

export function initUI({ keys, caseData, recordData, compareData }) {
  const context = { session: () => session, saveRecord, renderTopbar, renderBanners, setWide, showHome, mount, version: APP_VERSION };
  keyPart.init(context, keys);
  casePart.init(context, caseData);
  recordPart.init(context, recordData, compareData);
  sync.onStatus((info) => { syncInfo = info; paintStatus(); });
  // The "Email me my code" menu closes on a click elsewhere and on Escape.
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element) || !event.target.closest('.mail-wrap')) closeMailMenus();
  });
  document.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeMailMenus(); });
}

/** The working screens use the full width; every other screen is a narrow column. */
function setWide(on) { $('main').classList.toggle('wide', on); }

export function showFatal(message) {
  $('topbar').hidden = true;
  mount(h('section', { class: 'panel' }, h('h1', {}, 'Something went wrong'), h('p', {}, message)));
}

// ---- the parts, as the welcome page and the home screen list them -------------------------------------------------

/** [{group, tag, title, what, size, minutes, total, done, open, unit}] in the order the page suggests. */
function parts() {
  const out = [];
  // The records come first: an answer key shows the findings of the same abstracts, and a reviewer who has seen it
  // would judge the records by it.
  for (const set of recordPart.all()) {
    out.push({
      group: 'Second reading of records', tag: 'Second reading', title: set.title, unit: 'records',
      what: `For ${recordPart.total(set)} single results our program wrote down from abstracts on ${set.area}, you say whether each is a correct reading of its abstract.`,
      size: `${recordPart.total(set)} records`, minutes: recordPart.minutes(set),
      total: recordPart.total(set), done: session ? recordPart.done(set) : 0, open: () => recordPart.open(set),
    });
  }
  for (const set of recordPart.allCompare()) {
    out.push({
      group: 'Comparison of programs', tag: 'Comparison', title: set.title, unit: 'records',
      what: `For ${recordPart.total(set)} single results that more than one program wrote down from abstracts on ${set.area}, you say whether each is a correct reading of its abstract. The page does not say which program wrote which.`,
      size: `${recordPart.total(set)} records`, minutes: recordPart.minutes(set),
      total: recordPart.total(set), done: session ? recordPart.done(set) : 0, open: () => recordPart.open(set),
    });
  }
  for (const K of keyPart.all()) {
    out.push({
      group: 'Check of the answer keys', tag: 'Answer key', title: K.title, unit: 'abstracts',
      what: `For 50 abstracts on ${K.area}, you say whether you agree with each result our answer key lists: Yes, No or Cannot decide.`,
      size: `50 abstracts, ${K.findings} findings`, minutes: K.minutes,
      total: keyPart.total(K), done: session ? keyPart.done(K) : 0, open: () => keyPart.open(K),
    });
  }
  if (casePart.available()) {
    out.push({
      group: 'Case study', tag: 'Case study', title: 'Trials three systematic reviews do not include', unit: 'papers',
      what: `For ${casePart.total()} reports of trials of a GLP-1 receptor agonist against placebo, you say whether the trial meets the inclusion criteria of a Cochrane review that does not include it.`,
      size: `${casePart.total()} papers`, minutes: casePart.minutes(),
      total: casePart.total(), done: session ? casePart.done() : 0, open: () => casePart.open(),
    });
  }
  return out;
}

const timeWords = keyPart.timeWords;

// ---- shared pieces --------------------------------------------------------------------------

function siteUrl() { return new URL('.', window.location.href).href; }

/** The message a reviewer sends to themself to keep the code. */
function codeMessage() {
  return {
    to: String(session.email),
    subject: 'My code for the expert review',
    body: `Your code: ${session.code}\n\nTo continue on any device, open ${siteUrl()} and enter the code under "Resume with a code".\n`,
  };
}

/** "Email me my code". The site has no mail server, and a plain mailto link does nothing on a computer with no mail
 *  program set up, so the button opens a short menu: the same message, already written and addressed to the reviewer,
 *  in Gmail, Outlook on the web or the computer's mail program, or copied to the clipboard. */
function emailCode(align = 'right') {
  const { to, subject, body } = codeMessage();
  const q = encodeURIComponent;
  const links = [
    ['Gmail', `https://mail.google.com/mail/?view=cm&fs=1&to=${q(to)}&su=${q(subject)}&body=${q(body)}`],
    ['Outlook on the web (work or school)', `https://outlook.office.com/mail/deeplink/compose?to=${q(to)}&subject=${q(subject)}&body=${q(body)}`],
    ['Outlook.com (personal)', `https://outlook.live.com/mail/0/deeplink/compose?to=${q(to)}&subject=${q(subject)}&body=${q(body)}`],
    ['The mail program on this computer', `mailto:${to.replace(/[?&#%\s]/g, q)}?subject=${q(subject)}&body=${q(body)}`],
  ];
  const copy = h('button', {
    type: 'button',
    onclick: async () => {
      let ok = true;
      try { await navigator.clipboard.writeText(`${subject}\n\n${body}`); } catch { ok = false; }
      copy.textContent = ok ? 'Copied: paste it into a message or a note' : 'Copy failed: write the code down';
      setTimeout(() => { copy.textContent = 'Copy the message'; }, 2500);
    },
  }, 'Copy the message');
  const menu = h('div', { class: `mail-menu${align === 'left' ? ' left' : ''}`, hidden: true },
    h('p', {}, 'Choose the mail you use. A message to yourself opens, already written; press Send there.'),
    links.map(([name, href]) => (href.startsWith('mailto:')
      ? h('a', { href }, name)
      : h('a', { href, target: '_blank', rel: 'noopener' }, name))),
    copy);
  const button = h('button', {
    type: 'button', class: 'btn-link', 'aria-haspopup': 'true',
    onclick: () => { const open = menu.hidden; closeMailMenus(); menu.hidden = !open; },
  }, 'Email me my code');
  return h('span', { class: 'mail-wrap' }, button, menu);
}

function closeMailMenus() {
  document.querySelectorAll('.mail-menu').forEach((m) => { m.hidden = true; });
}

async function copyCode(button) {
  const done = (ok) => {
    button.textContent = ok ? 'Copied' : 'Copy failed';
    setTimeout(() => { button.textContent = 'Copy'; }, 1600);
  };
  try {
    await navigator.clipboard.writeText(session.code);
    done(true);
  } catch {
    const tmp = h('textarea', { class: 'offscreen', readonly: true });
    tmp.value = session.code;
    document.body.append(tmp);
    tmp.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    tmp.remove();
    done(ok);
  }
}

function statusDot() {
  const node = h('span', { class: 'save-dot', role: 'status' });
  paintDot(node);
  return node;
}

function paintDot(node) {
  const [label, tip] = DOT[syncInfo.status] || DOT.saved;
  let text = tip;
  if (syncInfo.pending && (syncInfo.status === 'saving' || syncInfo.status === 'offline')) text += ` ${syncInfo.pending} waiting to be sent.`;
  if (syncInfo.refused) text += ` ${syncInfo.refused} refused by the server; kept in this browser and in the download.`;
  node.dataset.status = syncInfo.status;
  node.title = text;
  node.setAttribute('aria-label', text);
  node.replaceChildren(h('span', { class: 'dot', 'aria-hidden': 'true' }), h('span', { class: 'dot-label', 'aria-hidden': 'true' }, label));
}

/** label: the part on screen. count: where the reviewer is in it. progress: {done, total, title} of that part, or false. */
function renderTopbar({ label = '', count = '', home = false, progress = null } = {}) {
  const top = $('topbar');
  if (!session) { top.hidden = true; top.replaceChildren(); return; }
  const copy = h('button', { type: 'button', class: 'btn-link', onclick: () => copyCode(copy) }, 'Copy');
  top.hidden = false;
  top.replaceChildren(...[
    h('div', { class: 'tb-row' },
      h('div', { class: 'tb-left' },
        h('span', { class: 'brand' }, BRAND),
        home ? h('button', { type: 'button', class: 'btn btn-small', onclick: () => showHome() }, 'All parts') : null,
        label ? h('span', { class: 'tb-sheet' }, label) : null,
        count ? h('span', { class: 'tb-count' }, count) : null),
      h('div', { class: 'tb-right' },
        h('span', { class: 'code-chip', title: 'Your code is how you continue on another device: choose "Resume with a code" there.' },
          h('span', { class: 'code-label' }, 'Your code'), h('code', { class: 'code' }, session.code), copy),
        statusDot())),
    progress ? h('div', {
      class: 'progress', role: 'progressbar', 'aria-label': 'Progress in this part', 'aria-valuemin': 0, 'aria-valuemax': progress.total, 'aria-valuenow': progress.done,
      title: progress.title,
    }, h('div', { class: 'progress-fill', style: `width:${(progress.total ? (100 * progress.done) / progress.total : 0).toFixed(2)}%` })) : null].filter(Boolean));
}

function renderBanners() {
  const list = [];
  if (!api.configured()) list.push(['banner banner-local', 'Saving to this browser only (no server configured). Download your answers at the end.']);
  else if (syncInfo.status === 'offline') list.push(['banner banner-offline', "Offline: the server can't be reached right now. Your answers are kept in this browser and will be sent automatically when the connection returns."]);
  if (!store.storageWorks()) list.push(['banner banner-error', 'This browser is not keeping data between visits (private window or storage blocked). Keep this page open, and download your answers before you close it.']);
  const sig = JSON.stringify(list);
  if (sig === bannerSig) return;
  bannerSig = sig;
  $('banners').replaceChildren(...list.map(([cls, text]) => h('div', { class: cls }, text)));
}

function paintStatus() {
  document.querySelectorAll('.save-dot').forEach(paintDot);
  renderBanners();
}

function codeLine() {
  return h('p', { class: 'code-line' },
    'Your code is ', h('code', {}, session.code),
    '. Keep it: it is how you continue later or on another device (open this page and choose “Resume with a code”). ',
    emailCode('left'));
}

// ---- welcome --------------------------------------------------------------------------------

export function showWelcome() {
  setWide(false);
  session = null;
  renderTopbar();
  renderBanners();
  const list = parts();
  const totalMin = list.reduce((n, p) => n + p.minutes, 0);
  const table = h('table', { class: 'sheet-table' },
    h('thead', {}, h('tr', {}, h('th', {}, 'Part'), h('th', {}, 'What you judge'), h('th', { class: 'num' }, 'How many'), h('th', { class: 'num' }, 'Time'))),
    h('tbody', {}, list.map((p) => h('tr', {},
      h('td', {}, `${p.tag}: ${p.title}`), h('td', {}, p.what),
      h('td', { class: 'num' }, p.size), h('td', { class: 'num' }, timeWords(p.minutes))))),
    h('tfoot', {}, h('tr', {},
      h('td', {}, 'In all'), h('td', {}, 'in the order listed if you can, over as many sittings as you like'),
      h('td', { class: 'num' }, ''), h('td', { class: 'num' }, timeWords(totalMin)))));
  const current = store.getCurrent();
  mount(h('section', { class: 'welcome' },
    h('h1', {}, BRAND),
    h('p', { class: 'lede' }, PURPOSE),
    table,
    h('p', { class: 'muted' }, 'The times are estimates, not measured times. You may have been asked to do some of the parts only.'),
    h('p', { class: 'consent' }, 'Taking part is voluntary, and you can stop at any time. Your name and email are stored so we can credit and contact you. With each answer the page stores when it was saved and how long its screen was open, and at sign-up the type of browser. Nothing else about you is collected.'),
    current && current.code ? continuePanel(current) : [startPanel(), resumePanel()]));
  window.scrollTo(0, 0);
}

function continuePanel(cur) {
  const err = h('p', { class: 'form-error', role: 'alert' });
  const label = `Continue as ${cur.name}`;
  const go = h('button', {
    type: 'button', class: 'btn btn-primary',
    onclick: async () => {
      go.disabled = true;
      go.textContent = 'Loading…';
      const problem = await resume(cur.code);
      if (problem) { err.textContent = problem; go.disabled = false; go.textContent = label; }
    },
  }, label);
  const other = h('button', { type: 'button', class: 'btn-link', onclick: () => { store.clearCurrent(); showWelcome(); } }, 'I am someone else');
  return h('div', { class: 'panel' },
    h('h2', {}, 'Welcome back'),
    h('p', {}, 'This browser remembers you (code ', h('code', {}, cur.code), ').'),
    h('div', { class: 'actions' }, go, other),
    err);
}

function startPanel() {
  const name = h('input', { id: 'f-name', type: 'text', autocomplete: 'name', maxlength: 80, required: true });
  const email = h('input', { id: 'f-email', type: 'email', autocomplete: 'email', maxlength: 254, required: true });
  const err = h('p', { class: 'form-error', role: 'alert' });
  return h('form', {
    class: 'panel', novalidate: true,
    onsubmit: (event) => {
      event.preventDefault();
      const n = name.value.trim().replace(/\s+/g, ' ');
      const m = email.value.trim();
      if (n.length < 2 || n.length > 80) { err.textContent = 'Please enter your full name (2 to 80 characters).'; name.focus(); return; }
      if (m.length > 254 || !EMAIL_RE.test(m)) { err.textContent = 'Please enter a valid email address.'; email.focus(); return; }
      startNew(n, m);
    },
  },
  h('h2', {}, 'Start'),
  h('div', { class: 'fields' },
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Full name'), name),
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Email'), email)),
  err,
  h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn btn-primary' }, 'Start')));
}

function normalizeCode(text) {
  return String(text || '').toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
}

function resumePanel() {
  const input = h('input', {
    id: 'f-code', type: 'text', class: 'code-input', autocomplete: 'off', autocapitalize: 'characters',
    spellcheck: 'false', maxlength: 20, placeholder: 'for example 7K3QX9M2PA', 'aria-label': 'Your code',
  });
  const err = h('p', { class: 'form-error', role: 'alert' });
  const btn = h('button', { type: 'submit', class: 'btn' }, 'Resume');
  return h('form', {
    class: 'panel resume', novalidate: true,
    onsubmit: async (event) => {
      event.preventDefault();
      const code = normalizeCode(input.value);
      if (!CODE_RE.test(code)) { err.textContent = 'A code has 10 letters and digits, for example 7K3QX9M2PA.'; return; }
      err.textContent = '';
      btn.disabled = true;
      btn.textContent = 'Checking…';
      const problem = await resume(code);
      if (problem) { err.textContent = problem; btn.disabled = false; btn.textContent = 'Resume'; }
    },
  },
  h('h2', {}, 'Resume with a code'),
  h('p', { class: 'muted' }, 'Already started, here or on another device? Enter the code you were given.'),
  h('div', { class: 'inline' }, input, btn),
  err);
}

// ---- identity and resume --------------------------------------------------------------------

function newCode() {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => CODE_ALPHABET[b & 31]).join('');
}

const registerOp = (code, who) => ({ kind: 'register', code, name: who.name, email: who.email, user_agent: navigator.userAgent.slice(0, 500) });
const ratingOp = (code, sheet, itemId, rec) => ({
  kind: 'rating', code, sheet, item_id: itemId, answer: rec.answer,
  elapsed_ms: rec.elapsed_ms ?? null, client_ts: rec.client_ts, app_version: rec.app_version || APP_VERSION,
});

function startNew(name, email) {
  const code = newCode();
  const who = { name, email };
  store.setIdentity(code, who);
  store.setCurrent({ code, ...who });
  sync.enqueue(registerOp(code, who));
  session = { code, name, email, answers: new Map(), serverCompleted: false };
  showHome('', true);
}

/** Look the code up (server first, then this browser). Returns an error message, or null after moving on. */
async function resume(code) {
  const localWho = store.getIdentity(code);
  const local = store.loadAnswers(code);
  if (!api.configured()) {
    if (!localWho) return 'This code is not known in this browser, and no server is configured to look it up.';
    begin(code, localWho, local, undefined);
    return null;
  }
  let progress;
  try {
    progress = await api.getProgress(code);
  } catch (err) {
    if (localWho) {
      sync.markOffline();
      begin(code, localWho, local, undefined);
      return null;
    }
    if (err && err.retryable === false) return 'The server did not accept this code. Please check it and try again.';
    return "Can't reach the server right now. Check your connection and try again in a minute.";
  }
  if (!progress) {
    if (!localWho) return 'We could not find this code. Check it for typos, or start as a new reviewer.';
    // The server has never seen this code: register it from this browser and send what is stored here.
    sync.enqueue(registerOp(code, localWho));
    for (const [key, rec] of local) {
      const [sheet, itemId] = key.split('/');
      if (!store.isQueued(code, sheet, itemId)) sync.enqueue(ratingOp(code, sheet, itemId, rec));
    }
    begin(code, localWho, local, false);
    return null;
  }
  const who = { name: progress.name, email: progress.email };
  const server = new Map((progress.ratings || []).map((r) => [`${r.sheet}/${r.item_id}`, r]));
  for (const [key, r] of server) {
    const mine = local.get(key);
    if (!mine || time(r.client_ts) > time(mine.client_ts)) {
      const rec = { answer: r.answer, elapsed_ms: null, client_ts: r.client_ts, app_version: null };
      local.set(key, rec);
      const [sheet, itemId] = key.split('/');
      store.saveAnswer(code, sheet, itemId, rec);
    }
  }
  for (const [key, rec] of local) {
    const theirs = server.get(key);
    if (!theirs || time(rec.client_ts) > time(theirs.client_ts)) {
      const [sheet, itemId] = key.split('/');
      if (!store.isQueued(code, sheet, itemId)) sync.enqueue(ratingOp(code, sheet, itemId, rec));
    }
  }
  begin(code, who, local, Boolean(progress.completed_at));
  return null;
}

function begin(code, who, answers, serverCompleted) {
  store.setIdentity(code, who);
  store.setCurrent({ code, ...who });
  session = { code, name: who.name, email: who.email, answers, serverCompleted };
  showHome();
}

function saveRecord(sheet, itemId, record) {
  store.saveAnswer(session.code, sheet, itemId, record);
  session.answers.set(`${sheet}/${itemId}`, record);
  sync.enqueue(ratingOp(session.code, sheet, itemId, record));
}

// ---- the home screen: every part ---------------------------------------------------------------

function partCard({ tag, title, state, tone, what, time: timeText, actions }) {
  return h('div', { class: `part-card${tone ? ` ${tone}` : ''}` },
    h('div', { class: 'part-head' },
      h('span', { class: 'part-no' }, tag),
      h('h2', {}, title),
      h('span', { class: 'part-state' }, state)),
    h('p', {}, what),
    h('p', { class: 'muted' }, timeText),
    actions && actions.length ? h('div', { class: 'actions' }, actions) : null);
}

function downloadAnswers() {
  const rows = [...session.answers.entries()].map(([key, r]) => {
    const [sheet, itemId] = key.split('/');
    return { sheet, item_id: itemId, answer: r.answer, elapsed_ms: r.elapsed_ms, client_ts: r.client_ts, app_version: r.app_version };
  });
  const body = JSON.stringify({ code: session.code, name: session.name, email: session.email, downloaded_at: new Date().toISOString(), forms: rows }, null, 1);
  const url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
  const a = h('a', { href: url, download: `expert_review_${session.code}.json` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function showHome(flash = '', first = false) {
  setWide(false);
  renderTopbar({});
  renderBanners();
  const list = parts();
  const allDone = list.length > 0 && list.every((p) => p.done === p.total);
  const next = list.find((p) => p.done < p.total) || null;
  const local = !api.configured();
  if (allDone && !store.getFinished(session.code)) {
    // Every part is done: tell the server once.
    store.setFinished(session.code, new Date().toISOString());
    if (session.serverCompleted !== true) sync.enqueue({ kind: 'finish', code: session.code });
  }
  const groups = [];
  for (const p of list) {
    let g = groups.find((x) => x.name === p.group);
    if (!g) { g = { name: p.group, items: [] }; groups.push(g); }
    g.items.push(p);
  }
  mount(h('section', { class: 'home' },
    flash ? h('p', { class: 'note-done' }, flash) : null,
    h('h1', {}, allDone ? 'Thank you' : `Welcome, ${session.name}`),
    h('p', { class: 'lede' }, allDone ? 'You have finished every part.'
      : 'Please do the parts in the order listed if you can: the single records first, then the answer keys. Each can be done over as many sittings as you like. You may have been asked to do some of them only. Stop whenever you like and come back with your code.'),
    first ? codeLine() : null,
    groups.map((g) => [
      h('h2', { class: 'group-title' }, g.name),
      g.items.map((p) => partCard({
        tag: p.tag, title: p.title,
        tone: p.done === p.total ? 'done' : (p === next ? 'now' : ''),
        state: p.done === p.total ? 'Done' : (p.done ? `${p.done} of ${p.total} ${p.unit} done` : 'Not started'),
        what: p.what,
        time: `${p.size}. ${timeWords(p.minutes)[0].toUpperCase()}${timeWords(p.minutes).slice(1)}, an estimate. No clock.`,
        actions: [h('button', { type: 'button', class: `btn${p === next ? ' btn-primary' : ''}`, onclick: p.open },
          p.done === p.total ? 'Open again' : (p.done ? 'Continue' : 'Start'))],
      }))]),
    first ? null : codeLine(),
    local ? h('div', { class: 'warn-box' }, 'Your answers are in this browser only. Please download them and send the file to the study team.')
      : h('p', { class: 'muted' }, 'Your answers are saved on the server when the dot at the top says Saved. A downloaded copy is a useful backup.'),
    h('div', { class: 'actions' },
      h('button', { type: 'button', class: `btn${local && allDone ? ' btn-primary' : ''}`, onclick: downloadAnswers }, 'Download my answers'),
      h('button', { type: 'button', class: 'btn-link', onclick: () => { if (!sync.hasPending() || window.confirm('Some answers are still being sent. Leave anyway? They stay in this browser.')) { store.clearCurrent(); showWelcome(); } } }, 'Sign out of this browser'))));
  window.scrollTo(0, 0);
}

export const _test = { normalizeCode, parts };
