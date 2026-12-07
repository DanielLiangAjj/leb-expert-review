// The case study judging. Reports of trials of a GLP-1 receptor agonist against placebo that a Cochrane review of the
// same drug does not include: for each, does the trial meet the review's own inclusion criteria?
// Nothing our program read from a paper is shown here (and none of it is in data/case.json).
// Stored as one form per paper: sheet 'case', item C01 ... C61.
import { h } from './dom.js';
import * as store from './storage.js';

const SHEET = 'case';
const VERDICTS = [
  ['eligible', 'Eligible', 'The trial meets the review’s inclusion criteria.'],
  ['not_eligible', 'Not eligible', 'It fails at least one criterion.'],
  ['other_report', 'Another report of a trial the review includes', 'The same trial as one on the review’s list, in a further paper.'],
  ['unsure', 'Cannot decide', 'Neither the abstract nor the paper settles it.'],
];
const REASONS = [
  ['not_obesity', 'Obesity is not a primary inclusion criterion: the aim is diabetes or another condition'],
  ['not_adults', 'Not adults'],
  ['short', 'Less than six months of treatment'],
  ['design', 'Not a randomized trial with parallel groups (cross-over, one group, not randomized)'],
  ['surgery', 'Includes a strategy with bariatric surgery'],
  ['not_placebo', 'The drug of the review is not compared with placebo'],
  ['other', 'Another reason (write it below)'],
];
const COMMENT_MAX = 1000;
let ui = null;
let data = null;    // data/case.json

export function init(context, caseData) { ui = context; data = caseData; }
export const available = () => Boolean(data && data.papers && data.papers.length);
export const total = () => (available() ? data.papers.length : 0);
export const minutes = () => (available() ? data.minutes : 0);
const isDone = (p) => ui.session().answers.has(`${SHEET}/${p.id}`);
export const done = () => (available() ? data.papers.filter(isDone).length : 0);
const nextOpen = () => data.papers.find((p) => !isDone(p)) || null;
const two = (n) => String(n).padStart(2, '0');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function bar(count) {
  ui.renderTopbar({ label: 'Case study', count, home: true, progress: { done: done(), total: total(), title: `${done()} of ${total()} papers done` } });
  ui.renderBanners();
}

export function open() {
  if (!available()) { ui.showHome(); return; }
  if (!done() && !store.loadDraft(ui.session().code, SHEET, 'C-intro')) { showIntro(); return; }
  showList();
}

function criteriaBox(review) {
  const c = data.criteria;
  return h('div', { class: 'criteria' },
    h('h3', {}, review ? `The criteria of the ${review.drug} review` : 'The criteria of the three reviews'),
    h('p', {}, 'A trial is included when all of these hold:'),
    h('ul', {}, c.include.map((x) => h('li', {}, review ? x.replace('The drug of the review', cap(review.drug)) : x))),
    h('p', {}, 'A trial is excluded when one of these holds:'),
    h('ul', {}, c.exclude.map((x) => h('li', {}, x))),
    h('p', { class: 'muted small' }, c.source));
}

function reviewLink(review) {
  return h('a', { href: `https://pubmed.ncbi.nlm.nih.gov/${review.pmid}/`, target: '_blank', rel: 'noopener' }, `${review.title.replace(/\.$/, '')} (Cochrane review, ${review.year})`);
}

function showIntro() {
  ui.setWide(false);
  bar('');
  const reviews = Object.values(data.reviews);
  const before = data.papers.filter((p) => p.when === 'before').length;
  ui.mount(h('section', { class: 'intro' },
    h('p', { class: 'eyebrow' }, 'Case study'),
    h('h1', {}, 'Trials three systematic reviews do not include'),
    h('p', { class: 'lede' }, `Three Cochrane reviews ask how body weight changes with semaglutide, liraglutide or tirzepatide compared with placebo in adults living with obesity. Their last search was on ${data.search_date}. Our evidence base holds ${total()} reports of trials of these drugs against placebo that the reviews neither include nor list as excluded. For each one we ask you: does the trial meet the review’s own inclusion criteria?`),
    h('div', { class: 'panel' },
      h('h2', {}, 'What you do'),
      h('ol', { class: 'rule-list' },
        h('li', {}, 'Read the abstract on the left. The review it is judged against and that review’s criteria are on the right.'),
        h('li', {}, 'Choose one of four answers: ', h('strong', {}, 'Eligible'), ', ', h('strong', {}, 'Not eligible'), ', ', h('strong', {}, 'Another report of a trial the review includes'), ' or ', h('strong', {}, 'Cannot decide'), '.'),
        h('li', {}, 'Give your reason. With Not eligible, tick the criterion the trial fails; with the other answers, write a line.'),
        h('li', {}, 'If the abstract does not settle it, a link opens the paper’s page at PubMed, from where the full text can be reached. Please use it whenever you are not sure.'),
        h('li', {}, 'Press “Save and go to the next paper”. You can reopen a paper you have done and change it.')),
      h('p', {}, 'Two people judge every paper independently, and a third settles the papers on which they differ. Please do not compare answers with your colleague until you are both done.'),
      h('p', {}, 'You are not shown what our program read from these papers, so that your judgement does not depend on it.')),
    h('div', { class: 'panel' },
      h('h2', {}, 'The reviews and their criteria'),
      h('ul', { class: 'rule-list' }, reviews.map((r) => h('li', {}, reviewLink(r), `: ${r.included.length} trials included; ${data.papers.filter((p) => p.review === r.drug).length} papers to judge here.`))),
      criteriaBox(null),
      h('p', {}, `${before} of the ${total()} papers were published before the reviews’ last search, so a trial judged eligible among them is one the review missed. The other ${total() - before} were published after it; the review could not have included them, and the question is the same: would the trial meet the criteria?`),
      h('p', {}, 'For “another report of a trial the review includes”, each screen lists the trials the review includes, with their registry numbers, beside the registry number of the paper.')),
    h('div', { class: 'panel' },
      h('h2', {}, 'How long'),
      h('p', {}, `${total()} papers, about two minutes each: about ${Math.round(minutes() / 60)} hours in all. That figure is an estimate, not a measured time. There is no clock, and you can stop after any paper and come back with your code.`)),
    h('div', { class: 'actions' },
      h('button', {
        type: 'button', class: 'btn btn-primary',
        onclick: () => { store.saveDraft(ui.session().code, SHEET, 'C-intro', { seen: new Date().toISOString() }); const p = nextOpen(); if (p) showPaper(p); else showList(); },
      }, done() ? 'Continue' : 'Start with paper 01'),
      h('button', { type: 'button', class: 'btn', onclick: () => ui.showHome() }, 'Back to all parts'))));
  window.scrollTo(0, 0);
}

function showList() {
  ui.setWide(false);
  bar(`${done()} of ${total()} papers done`);
  const next = nextOpen();
  ui.mount(h('section', { class: 'intro' },
    h('p', { class: 'eyebrow' }, 'Case study'),
    h('h1', {}, 'Trials three systematic reviews do not include'),
    h('p', { class: 'lede' }, done() === total() ? `All ${total()} papers are done. Thank you. You can still reopen one and change it.`
      : `${done()} of ${total()} papers done. Stop whenever you like: what you have saved counts.`),
    h('div', { class: 'actions' },
      next ? h('button', { type: 'button', class: 'btn btn-primary', onclick: () => showPaper(next) }, `${done() ? 'Continue' : 'Start'} with paper ${two(next.no)}`) : null,
      h('button', { type: 'button', class: 'btn', onclick: showIntro }, 'Read the instructions again'),
      h('button', { type: 'button', class: 'btn', onclick: () => ui.showHome() }, 'Back to all parts')),
    h('table', { class: 'seq items' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Paper'), h('th', {}, 'Review'), h('th', {}, 'Journal and year'), h('th', {}, ''))),
      h('tbody', {}, data.papers.map((p) => {
        const finished = isDone(p);
        const can = finished || p === next;
        return h('tr', { class: finished ? 'done' : (p === next ? 'now' : '') },
          h('td', {}, two(p.no)),
          h('td', {}, cap(p.review)),
          h('td', {}, `${p.journal}, ${p.year}`),
          h('td', {}, can ? h('button', { type: 'button', class: 'btn-link', onclick: () => showPaper(p) }, finished ? 'Done. Open again' : 'Open') : h('span', { class: 'muted' }, 'Later')));
      })))));
  window.scrollTo(0, 0);
}

function showPaper(p) {
  ui.setWide(true);
  bar(`Paper ${p.no} of ${total()}`);
  const review = data.reviews[p.review];
  const code = ui.session().code;
  const saved = ui.session().answers.get(`${SHEET}/${p.id}`);
  const draft = store.loadDraft(code, SHEET, p.id);
  const old = (draft && draft.state) || (saved && saved.answer) || {};
  const state = { verdict: old.verdict || '', reasons: [...(old.reasons || [])], comment: old.comment || '', opened_paper: Boolean(old.opened_paper) };
  const opened = Date.now();
  const before = (draft && draft.ms) || 0;
  const keep = () => store.saveDraft(code, SHEET, p.id, { state, ms: before + (Date.now() - opened) });
  const err = h('p', { class: 'form-error', role: 'alert' });

  const paper = h('aside', { class: 'source-pane' },
    h('h2', { class: 'pane-title' }, `Paper ${two(p.no)} of ${total()}`),
    h('p', { class: 'paper-title' }, p.title),
    h('p', { class: 'paper-meta' }, `${p.journal}, ${p.year}.`),
    h('ul', { class: 'facts-list' },
      h('li', {}, h('span', { class: 'fact-name' }, 'Registry number'), h('span', {}, p.ncts.length ? p.ncts.join(', ') : 'none found for this paper')),
      h('li', {}, h('span', { class: 'fact-name' }, 'Published'), h('span', {}, p.when === 'before'
        ? `before the review’s last search (${data.search_date})`
        : `after the review’s last search (${data.search_date}): the review could not have included it`)),
      h('li', {}, h('span', { class: 'fact-name' }, 'The paper'),
        h('span', {}, h('a', { href: `https://pubmed.ncbi.nlm.nih.gov/${p.pmid}/`, target: '_blank', rel: 'noopener', onclick: () => { state.opened_paper = true; keep(); } }, 'open its page at PubMed'),
          ' (a new tab; the full text is linked from there)'))),
    p.sections.map((s) => h('p', { class: 'abs' }, s.label ? h('span', { class: 'abs-label' }, `${s.label} `) : null, s.text)));

  const reasonBox = h('div', { class: 'reason-list', hidden: state.verdict !== 'not_eligible' },
    h('p', { class: 'muted' }, 'Which criterion does the trial fail? Tick every one that applies.'),
    REASONS.map(([value, text]) => h('label', {},
      h('input', {
        type: 'checkbox', value, checked: state.reasons.includes(value),
        onchange: (e) => { state.reasons = e.target.checked ? [...new Set([...state.reasons, value])] : state.reasons.filter((x) => x !== value); keep(); },
      }),
      h('span', {}, text))));
  const options = VERDICTS.map(([value, label, meaning]) => h('label', { class: 'answer' },
    h('input', {
      type: 'radio', name: 'case-verdict', value, checked: state.verdict === value,
      onchange: () => { state.verdict = value; reasonBox.hidden = value !== 'not_eligible'; keep(); },
    }),
    h('span', {}, h('span', { class: 'answer-label' }, label), h('span', { class: 'answer-meaning' }, meaning))));

  const form = h('form', {
    class: 'form-pane', novalidate: true,
    onsubmit: (event) => {
      event.preventDefault();
      const text = state.comment.trim();
      const reasons = state.verdict === 'not_eligible' ? REASONS.map(([v]) => v).filter((v) => state.reasons.includes(v)) : [];
      if (!state.verdict) { err.textContent = 'Please choose an answer.'; return; }
      if (state.verdict === 'not_eligible' && !reasons.length && !text) { err.textContent = 'With “Not eligible”, please tick the criterion the trial fails, or write your reason.'; return; }
      if (state.verdict === 'not_eligible' && reasons.includes('other') && !text) { err.textContent = 'You ticked “Another reason”: please write it in the box.'; return; }
      if (state.verdict === 'other_report' && !text) { err.textContent = 'Please write which included trial this paper reports.'; return; }
      if (['eligible', 'unsure'].includes(state.verdict) && !text) { err.textContent = state.verdict === 'eligible' ? 'Please write your reason in a line (for example the population and the length of treatment).' : 'With “Cannot decide”, please write what is unclear.'; return; }
      const at = new Date();
      ui.saveRecord(SHEET, p.id, {
        answer: { task: 'case', no: p.no, pmid: p.pmid, review: p.review, when: p.when, verdict: state.verdict, reasons, comment: text,
          opened_paper: state.opened_paper, version: data.version, changed: Boolean(saved) },
        elapsed_ms: before + (Date.now() - opened), client_ts: at.toISOString(), app_version: ui.version,
      });
      store.clearDraft(code, SHEET, p.id);
      const next = nextOpen();
      if (next && !saved) showPaper(next); else showList();
    },
  },
  h('h2', { class: 'pane-title' }, 'Judged against'),
  h('p', {}, reviewLink(review), `. Last search: ${data.search_date}.`),
  criteriaBox(review),
  h('details', { class: 'guide' },
    h('summary', {}, `The ${review.included.length} trials this review includes`),
    h('ul', { class: 'included-list' }, review.included.map((t) => h('li', {}, t.study, t.ncts.length ? ` (${t.ncts.join(', ')})` : '')))),
  h('p', { class: 'ask' }, `Does this trial meet the inclusion criteria of the ${review.drug} review?`),
  h('div', { class: 'answer-list' }, options),
  reasonBox,
  h('div', { class: 'q' },
    h('div', { class: 'q-head' }, h('span', { class: 'q-title' }, 'Your reason')),
    h('textarea', { rows: 2, maxlength: COMMENT_MAX, placeholder: 'A line is enough. With “another report”: which trial.', oninput: (e) => { state.comment = e.target.value; keep(); } }, state.comment)),
  err,
  h('div', { class: 'submit-row' },
    h('button', { type: 'submit', class: 'btn btn-primary' }, saved ? 'Save my change' : (p.no < total() ? 'Save and go to the next paper' : 'Save')),
    h('button', { type: 'button', class: 'btn', onclick: () => { keep(); showList(); } }, 'Stop here')));

  ui.mount(h('section', { class: 'work' }, paper, form));
  window.scrollTo(0, 0);
}
