const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('src/main.js', 'utf8');
const start = source.indexOf('function sendNotchBounds(');
const end = source.indexOf('\nfunction syncNotchBounds(', start);
assert(start >= 0 && end > start);
const pending = [];
const ctx = vm.createContext({
  getEffectiveScale: () => 1,
  getFloatingTopOffset: () => 6,
  invoke: (command, args) => new Promise((resolve, reject) => pending.push({ command, args, resolve, reject }))
});
vm.runInContext('let lastSentBoundsKey = ""; let notchBoundsRequestSeq = 0;\n' + source.slice(start, end), ctx);
const send = (w) => vm.runInContext(`sendNotchBounds(${w}, 100, true, 1)`, ctx);
const flush = () => new Promise(resolve => setImmediate(resolve));
(async () => {
  send(500); send(500);
  assert.equal(pending.length, 1, 'deduplicate in-flight bounds');
  pending[0].reject(new Error('simulated IPC failure')); await flush();
  send(500);
  assert.equal(pending.length, 2, 'same bounds can retry after rejection');
  pending[1].resolve(); await flush(); send(500);
  assert.equal(pending.length, 2, 'successful bounds stay cached');
  send(510); send(520); send(510);
  assert.equal(pending.length, 5);
  pending[4].resolve(); pending[2].reject(new Error('old same-key failure')); await flush();
  send(510);
  assert.equal(pending.length, 5, 'stale failure cannot invalidate a newer identical success');
  pending[3].resolve(); await flush();
  console.log('NOTCH_BOUNDS_IPC_FAILURE_AND_REORDER: OK');
})().catch(e => { console.error(e); process.exitCode = 1; });
