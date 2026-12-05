const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/main.js'), 'utf8');
const relay = source.slice(source.indexOf('// Desktop lyric widgets reuse'));
assert(relay.startsWith('// Desktop lyric widgets reuse'));
const handlers = {}, calls = [], emitted = [], resolvers = [];
const state = {hasSession:true,title:'Song A',artist:'Island',dur:180};
const context = {
  mediaState:state,
  listen:async(name,handler)=>{handlers[name]=handler;return ()=>{};},
  invoke:(command,args)=>{calls.push({command,args});return new Promise(resolve=>resolvers.push(resolve));},
  emit:async(name,payload)=>emitted.push({name,payload})
};
vm.runInNewContext(relay, context);
(async()=>{
  const request=key=>handlers['island-widget-lyrics-request']({payload:{key}});
  await request('forged song|artist');
  assert.equal(calls.length,0);
  const first=request('Song A|Island');
  const duplicate=request('Song A|Island');
  assert.equal(calls.length,1);
  assert.equal(calls[0].command,'fetch_lyrics_smart');
  assert.equal(calls[0].args.title,'Song A');
  resolvers.shift()({lines:[{time:0,text:'Dòng một'},{time:5,text:'Dòng hai'}]});
  await Promise.all([first,duplicate]);
  assert.equal(emitted.length,2);
  assert.equal(emitted[0].payload.lines.length,2);
  await request('Song A|Island');
  assert.equal(calls.length,1,'same-song requests reuse the cached promise');
  state.title='Song B';
  const stale=request('Song B|Island');
  state.title='Song C';
  const current=request('Song C|Island');
  const before=emitted.length;
  resolvers.shift()({lines:[{time:0,text:'Stale line'}]});
  await stale;
  assert.equal(emitted.length,before,'old replies do not reach desktop widgets');
  resolvers.shift()({lines:[{time:0,text:'Current line'}]});
  await current;
  assert.equal(emitted.at(-1).payload.key,'Song C|Island');
  state.hasSession=false;
  await request('Song C|Island');
  assert.equal(calls.length,3);
  console.log('WIDGET_LYRICS_MAIN_PERMISSION_RELAY_DEDUPE_STALE: PASS');
})().catch(error=>{console.error(error);process.exitCode=1;});
