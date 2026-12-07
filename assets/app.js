// Entry point: read the Supabase settings, load the data files, then show the welcome screen.
import * as config from '../config.js';
import * as api from './api.js';
import * as sync from './sync.js';
import { initUI, showWelcome, showFatal } from './views.js';

const KEY_FILES = ['data/key_mdd.json', 'data/key_t2d.json', 'data/key_ob.json'];

async function loadConfig() {
  let url = config.SUPABASE_URL || '';
  let key = config.SUPABASE_ANON_KEY || '';
  // config.local.js (git-ignored) overrides config.js for local testing. It never exists on
  // GitHub Pages, so the lookup is skipped there (no 404 in the console).
  if (!/\.github\.io$/.test(window.location.hostname)) {
    try {
      const local = await import('../config.local.js');
      if (typeof local.SUPABASE_URL === 'string') url = local.SUPABASE_URL;
      if (typeof local.SUPABASE_ANON_KEY === 'string') key = local.SUPABASE_ANON_KEY;
    } catch {
      // no local override
    }
  }
  return { url, key };
}

async function getJSON(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

async function main() {
  const { url, key } = await loadConfig();
  api.configure(url, key);
  let keys;
  let caseData;
  let recordData;
  let compareData;
  try {
    // Every part must load: a reviewer must never see a part as done or absent because a file was slow.
    [keys, caseData, recordData, compareData] = await Promise.all([
      Promise.all(KEY_FILES.map(getJSON)), getJSON('data/case.json'), getJSON('data/records.json'), getJSON('data/compare.json')]);
  } catch {
    showFatal('The page could not load its data. Check your connection and reload the page.');
    return;
  }
  initUI({ keys, caseData, recordData, compareData });
  sync.start();
  showWelcome();
}

main();
