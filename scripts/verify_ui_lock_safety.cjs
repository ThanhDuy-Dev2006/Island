// Regression guard for UI-thread/worker lock inversion in native hit testing.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : fs.readFileSync(path.join(root, 'src-tauri/src/lib.rs'), 'utf8');
let checked = 0;
for (const match of source.matchAll(/if let Ok\([^\n]*?\.lock\(\)\s*\{/g)) {
  let depth = 1, end = match.index + match[0].length;
  while (depth && end < source.length) {
    if (source[end] === '{') depth++;
    else if (source[end] === '}') depth--;
    end++;
  }
  const block = source.slice(match.index + match[0].length, end - 1);
  const line = source.slice(0, match.index).split('\n').length;
  assert(!/\.(hwnd|scale_factor|current_monitor|available_monitors|primary_monitor|with_webview)\s*\(/.test(block),
    `Tauri UI getter under a mutex at lib.rs:${line}: can deadlock a UI IPC writer`);
  checked++;
}
assert(checked > 20, 'Expected to inspect native shared-state critical sections');
console.log(`UI_MUTEX_GETTER_GUARD: PASS (${checked} critical sections)`);
