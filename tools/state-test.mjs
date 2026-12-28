// Exercise the shipped draw, restore and announcement code without animations or a live audience.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
function part(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert.ok(a >= 0 && b > a);
  return source.slice(a, b);
}
let seed = 731;
const window = { crypto: { getRandomValues(values) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  values[0] = seed;
} } };
const api = runInNewContext([
  'const SCHEMA_VERSION=1, MIN_BATCH=1, MAX_BATCH=50; let state, pendingAbsence;',
  part('const defaultState =', 'function sanitizePrefs'),
  part('function sanitizeHistoryEntry', 'function loadJSON'),
  part('function randomIndex', 'function showToast'),
  part('function pickFromPool', 'function runRollAnimation'),
  part('function formatHistoryText', 'async function copyHistory'),
  '({load:s=>state=sanitizeState(s), draw:(n,absent)=>{pendingAbsence=absent;finalizeDraw(pickFromPool(n),!!absent);return state},formatHistoryText,clampBatch})'
].join('\n'), {window, structuredClone, resetConfirmButtons(){}, playTone(){}, saveState(){}, renderStage(){}});
assert.deepEqual([0,1,3,50,99,''].map(api.clampBatch), [1,1,3,50,50,1]);
let draws = 0;
for (let size=1;size<=120;size++) {
  const names = Array.from({length:size},(_,i)=>'['+i+']');
  let s = api.load({pool:names, prize:'首獎'});
  while (s.pool.length) {
    const k = s.history.length ? api.clampBatch(seed % 60) : 1;
    const absent = s.history.length === 1 ? s.history[0] : null;
    const n = s.pool.length, expected = Math.min(n,absent?1:k);
    s = api.draw(absent?1:k,absent);
    draws++;
    assert.equal(s.pool.length,n-expected);
    assert.equal(s.lastBatchIds.length,expected);
    assert.equal(s.nextOrder,s.history.length+1);
    assert.deepEqual([...s.pool,...s.history.map(h=>h.name)].sort(),names.slice().sort());
    s=api.load(JSON.parse(JSON.stringify(s)));
    if (absent) {
      assert.equal(s.history[0].status,'void');
      assert.ok(!api.formatHistoryText().includes(absent.name));
      assert.ok(api.formatHistoryText(true).includes(absent.name));
    }
  }
}
console.log('PASS 120 pools, 7260 entries, %d draws, no reuse after redraw/restore, void omitted from announcement',draws);
