// A second reading of records. A record is one result our program wrote down from an abstract: a population, two
// groups, an outcome and a direction, with the sentence it was read from. The project has judged each of these records
// itself; here a reviewer judges them again without seeing that judgement (it is not in data/records.json).
// Stored as one form per record: sheet second_mdd or second_ob, item R01 ... R40.
//
// The comparison of programs uses the same screen and the same sheets (items R101 ...). Its records were written down by
// more than one program, and a few were changed on purpose; nothing in data/compare.json says which is which.
import { h } from './dom.js';
import * as store from './storage.js';

const CHOICES = [['correct', 'Correct'], ['not_correct', 'Not correct'], ['unsure', 'Cannot decide']];
const COMMENT_MAX = 1000;
let ui = null;
let sets = [];      // [{id, sheet, kind, version, title, area, minutes, items}]; kind is 'second' or 'compare'

export function init(context, data, compareData) {
  ui = context;
  const usable = (d, kind) => ((d && d.sets) || []).filter((s) => s.items && s.items.length).map((s) => ({ ...s, kind, version: (d && d.version) || '' }));
  sets = [...usable(data, 'second'), ...usable(compareData, 'compare')];
}
export const all = () => sets.filter((S) => S.kind === 'second');
export const allCompare = () => sets.filter((S) => S.kind === 'compare');
const compare = (S) => S.kind === 'compare';
const introKey = (S) => (compare(S) ? 'R-intro-compare' : 'R-intro');
const heading = (S) => (compare(S) ? `${total(S)} records from more than one program` : `A second reading of ${total(S)} records`);
function timeWords(min) {
  if (Math.round(min / 60) === 1 && min <= 75) return 'one hour';
  if (min < 90) return `${Math.round(min)} minutes`;
  const q = Math.round(min / 15) * 15;
  return q % 60 ? `${Math.floor(q / 60)} h ${q % 60} min` : `${q / 60} hours`;
}
export const total = (S) => S.items.length;
export const minutes = (S) => S.minutes;
const isDone = (S, it) => ui.session().answers.has(`${S.sheet}/${it.id}`);
export const done = (S) => S.items.filter((it) => isDone(S, it)).length;
const nextOpen = (S) => S.items.find((it) => !isDone(S, it)) || null;
const two = (n) => String(n).padStart(2, '0');
const label = (S) => `${compare(S) ? 'Comparison of programs' : 'Second reading'}: ${S.title.toLowerCase()}`;

function bar(S, count) {
  ui.renderTopbar({ label: label(S), count, home: true, progress: { done: done(S), total: total(S), title: `${done(S)} of ${total(S)} records done` } });
  ui.renderBanners();
}

export function open(S) {
  if (!S) { ui.showHome(); return; }
  if (!done(S) && !store.loadDraft(ui.session().code, S.sheet, introKey(S))) { showIntro(S); return; }
  showList(S);
}

function rules() {
  return h('ul', { class: 'rule-list' },
    h('li', {}, h('strong', {}, 'Correct: '), 'the abstract states this result. For the population named, the outcome compares between the first group and the second as the record says, and the sentence quoted is a sentence of the abstract that states it.'),
    h('li', {}, h('strong', {}, 'Not correct: '), 'the direction is wrong, the groups, the outcome or the population are not those of the sentence, or the sentence states no result between these two groups (a baseline characteristic, for example). Every record is not correct when the paper is not a report of a randomized trial in humans with two or more compared groups.'),
    h('li', {}, h('strong', {}, 'Cannot decide: '), 'the abstract can be read both ways, or the direction is right and the sentence quoted is not the one that states it.'));
}

function conventions() {
  return h('ul', { class: 'rule-list' },
    h('li', {}, 'The direction is about the value of the outcome as the record names it, not about benefit: a larger weight loss is “higher” when the outcome is weight loss and “lower” when the outcome is body weight.'),
    h('li', {}, 'A difference the abstract reports as not significant is “no difference”. A record that gives the direction the abstract states for such a difference (a trend) is also accepted.'),
    h('li', {}, 'A result told for each of the two groups, with no test between them, counts: a reader can compare the two groups from it. The direction is the one the words or the numbers show.'),
    h('li', {}, 'The same two groups in the other order with the opposite direction is the same result.'),
    h('li', {}, 'A result for a subgroup is correct only when the abstract reports it within that subgroup by name.'));
}

function showIntro(S) {
  ui.setWide(false);
  bar(S, '');
  ui.mount(h('section', { class: 'intro' },
    h('p', { class: 'eyebrow' }, label(S)),
    h('h1', {}, heading(S)),
    h('p', { class: 'lede' }, compare(S)
      ? `A record is one result a program wrote down from an abstract: a population, two groups, an outcome, a direction, and the sentence it was read from. These ${total(S)} records, on the abstracts of the ${S.area} answer key, were written down by more than one program. We want to know how often each program reads an abstract correctly, and that judgement has to come from a clinician outside the project.`
      : `A record is one result our program wrote down from an abstract: a population, two groups, an outcome, a direction, and the sentence it was read from. The project has judged each record on the abstracts of the ${S.area} answer key as correct or not, in a single reading. Each of those calls is a judgement, so it needs a second reader. You are that reader.`),
    h('div', { class: 'panel' },
      h('h2', {}, 'What you do'),
      h('ol', { class: 'rule-list' },
        h('li', {}, 'Read the abstract on the left. The sentence the record was read from is underlined.'),
        h('li', {}, 'Read the record on the right and answer one question: is this record a correct reading of the abstract? ', h('strong', {}, 'Correct'), ', ', h('strong', {}, 'Not correct'), ' or ', h('strong', {}, 'Cannot decide'), '.'),
        h('li', {}, 'With Not correct or Cannot decide, write what is wrong or unclear. A comment is welcome with Correct too.'),
        h('li', {}, 'Press “Save and go to the next record”. You can reopen a record you have done and change it.')),
      compare(S)
        ? h('p', {}, 'The page does not say which program wrote which record, so that your reading does not depend on it. A few records were changed by us on purpose, so that we can measure how often a wrong record is noticed; the page does not say which. Please do not expect any particular share of the records to be right or wrong.')
        : h('p', {}, 'We do not show you our own answer, so that your reading is independent of ours. There is no right answer to guess: where your reading and ours differ, that is a result too. The 40 records are a mix; please do not expect any particular share of them to be right or wrong.'),
      h('p', {}, 'Please judge from the abstract alone, and please do not compare answers with your colleague until you are both done.')),
    h('div', { class: 'panel' },
      h('h2', {}, 'The three answers'),
      rules(),
      h('h2', {}, 'Five conventions'),
      conventions()),
    h('div', { class: 'panel' },
      h('h2', {}, 'How long'),
      h('p', {}, `${total(S)} records, about a minute and a half each: about ${timeWords(S.minutes)} in all. That figure is an estimate, not a measured time. Several records can come from the same abstract. There is no clock, and you can stop after any record and come back with your code.`)),
    h('div', { class: 'actions' },
      h('button', {
        type: 'button', class: 'btn btn-primary',
        onclick: () => { store.saveDraft(ui.session().code, S.sheet, introKey(S), { seen: new Date().toISOString() }); const it = nextOpen(S); if (it) showItem(S, it); else showList(S); },
      }, done(S) ? 'Continue' : 'Start with record 01'),
      h('button', { type: 'button', class: 'btn', onclick: () => ui.showHome() }, 'Back to all parts'))));
  window.scrollTo(0, 0);
}

function showList(S) {
  ui.setWide(false);
  bar(S, `${done(S)} of ${total(S)} records done`);
  const next = nextOpen(S);
  ui.mount(h('section', { class: 'intro' },
    h('p', { class: 'eyebrow' }, label(S)),
    h('h1', {}, heading(S)),
    h('p', { class: 'lede' }, done(S) === total(S) ? `All ${total(S)} records are done. Thank you. You can still reopen one and change it.`
      : `${done(S)} of ${total(S)} records done. Stop whenever you like: what you have saved counts.`),
    h('div', { class: 'actions' },
      next ? h('button', { type: 'button', class: 'btn btn-primary', onclick: () => showItem(S, next) }, `${done(S) ? 'Continue' : 'Start'} with record ${two(next.no)}`) : null,
      h('button', { type: 'button', class: 'btn', onclick: () => showIntro(S) }, 'Read the instructions again'),
      h('button', { type: 'button', class: 'btn', onclick: () => ui.showHome() }, 'Back to all parts')),
    h('div', { class: 'panel' },
      h('div', { class: 'chips' }, S.items.map((it) => {
        const finished = isDone(S, it);
        const can = finished || it === next;
        return h('button', {
          type: 'button', class: `chip${finished ? ' done' : ''}${it === next ? ' now' : ''}`, disabled: !can,
          title: finished ? 'Done. Open again' : (can ? 'Open' : 'Later'), onclick: () => showItem(S, it),
        }, `${it.no}${finished ? ' ✓' : ''}`);
      })))));
  window.scrollTo(0, 0);
}

function marked(segs) {
  return segs.map((s) => (s.r ? h('span', { class: 'kq on' }, s.t) : s.t));
}

function showItem(S, it) {
  ui.setWide(true);
  bar(S, `Record ${it.no} of ${total(S)}`);
  const r = it.record;
  const code = ui.session().code;
  const saved = ui.session().answers.get(`${S.sheet}/${it.id}`);
  const draft = store.loadDraft(code, S.sheet, it.id);
  const old = (draft && draft.state) || (saved && saved.answer) || {};
  const state = { choice: old.choice || '', comment: old.comment || '' };
  const opened = Date.now();
  const before = (draft && draft.ms) || 0;
  const keep = () => store.saveDraft(code, S.sheet, it.id, { state, ms: before + (Date.now() - opened) });
  const err = h('p', { class: 'form-error', role: 'alert' });

  const abstract = h('aside', { class: 'source-pane' },
    h('h2', { class: 'pane-title' }, 'The abstract'),
    h('p', { class: 'paper-title' }, marked(it.title)),
    h('p', { class: 'paper-meta' }, `${it.journal}, ${it.year}.`),
    it.sections.map((s) => h('p', { class: 'abs' }, s.label ? h('span', { class: 'abs-label' }, `${s.label} `) : null, marked(s.segs))),
    h('p', { class: 'muted small' }, 'Underlined: the sentence the record was read from. Judge from this abstract alone.'));

  const buttons = CHOICES.map(([value, text]) => h('button', {
    type: 'button', class: `choice${state.choice === value ? ' selected' : ''}`, 'data-value': value, 'aria-pressed': state.choice === value ? 'true' : 'false',
    onclick: () => {
      state.choice = value;
      buttons.forEach((b) => { const on = b.dataset.value === value; b.classList.toggle('selected', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
      keep();
    },
  }, text));

  const form = h('form', {
    class: 'form-pane', novalidate: true,
    onsubmit: (event) => {
      event.preventDefault();
      const text = state.comment.trim();
      if (!state.choice) { err.textContent = 'Please choose an answer.'; return; }
      if (state.choice !== 'correct' && !text) { err.textContent = state.choice === 'not_correct' ? 'With “Not correct”, please write what is wrong.' : 'With “Cannot decide”, please write what is unclear.'; return; }
      const at = new Date();
      ui.saveRecord(S.sheet, it.id, {
        answer: { task: compare(S) ? 'compare' : 'second', set: S.id, no: it.no, choice: state.choice, comment: text, version: S.version, changed: Boolean(saved) },
        elapsed_ms: before + (Date.now() - opened), client_ts: at.toISOString(), app_version: ui.version,
      });
      store.clearDraft(code, S.sheet, it.id);
      const next = nextOpen(S);
      if (next && !saved) showItem(S, next); else showList(S);
    },
  },
  h('h2', { class: 'pane-title' }, `Record ${two(it.no)} of ${total(S)}`),
  h('div', { class: 'rec-card' },
    h('dl', {},
      h('dt', {}, 'Population'), h('dd', {}, r.population),
      h('dt', {}, 'First group'), h('dd', {}, r.first),
      h('dt', {}, 'Second group'), h('dd', {}, r.second),
      h('dt', {}, 'Outcome'), h('dd', {}, r.outcome),
      h('dt', {}, 'Direction'), h('dd', { class: 'dir' }, r.says))),
  h('p', { class: 'sentence' }, 'Read from: ', `“${r.sentence}”`),
  r.more.map((q) => h('p', { class: 'sentence' }, 'Also quoted: ', `“${q}”`)),
  h('p', { class: 'ask' }, 'Is this record a correct reading of the abstract?'),
  h('div', { class: 'choices' }, buttons),
  h('div', { class: 'q' },
    h('div', { class: 'q-head' }, h('span', { class: 'q-title' }, 'Comment (needed with “Not correct” and “Cannot decide”, welcome otherwise)')),
    h('textarea', { rows: 2, maxlength: COMMENT_MAX, oninput: (e) => { state.comment = e.target.value; keep(); } }, state.comment)),
  h('details', { class: 'guide' }, h('summary', {}, 'The three answers and the five conventions'), rules(), conventions()),
  err,
  h('div', { class: 'submit-row' },
    h('button', { type: 'submit', class: 'btn btn-primary' }, saved ? 'Save my change' : (it.no < total(S) ? 'Save and go to the next record' : 'Save')),
    h('button', { type: 'button', class: 'btn', onclick: () => { keep(); showList(S); } }, 'Stop here')));

  ui.mount(h('section', { class: 'work' }, abstract, form));
  window.scrollTo(0, 0);
}
