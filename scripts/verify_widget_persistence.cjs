const fs = require("fs");
const vm = require("vm");
const assert = require("assert");
const path = require("path");
const source = fs.readFileSync(path.join(__dirname, "../src/widgets.js"), "utf8");
const code = source.slice(source.indexOf('let widgetsBaselineRaw ='), source.indexOf('function getWidgetDataNeeds()'));
const initial = [{id:"w", monitorLayouts:{A:{x:10}, B:{x:20}}, opts:{title:"old"}}];
const raw = x => JSON.stringify(x);
function context(invoke) {
  const errors = [];
  const ctx = vm.createContext({placedWidgets:structuredClone(initial), invoke,
    normalizeWidget: x => ({...x}), renderWidgets:()=>{}, showUndoToast: x=>errors.push(x),
    migrateLegacyWidgets:()=>false, getPrimaryMonitorId:()=>"A", themeMonitors:[]});
  vm.runInContext(code, ctx);
  vm.runInContext(`widgetsBaselineRaw = ${JSON.stringify(raw(initial))}`, ctx);
  return {ctx,errors};
}
(async()=>{
  const calls=[];
  const {ctx}=context((name,args)=>new Promise((resolve,reject)=>calls.push({name,args,resolve,reject})));
  ctx.placedWidgets[0].monitorLayouts.A.x=111;
  const first=ctx.saveWidgetsData();
  ctx.placedWidgets[0].monitorLayouts.B.x=222;
  const second=ctx.saveWidgetsData();
  await new Promise(setImmediate);
  assert.equal(calls.length,1,"One request per window must be in flight");
  assert.equal(JSON.parse(calls[0].args.baseContent)[0].monitorLayouts.A.x,10);
  const canonical=structuredClone(initial);canonical[0].monitorLayouts.A.x=111;
  calls[0].resolve({content:raw(canonical),revision:1});
  await first;await new Promise(setImmediate);
  assert.equal(calls.length,2);
  assert.equal(JSON.parse(calls[1].args.baseContent)[0].monitorLayouts.A.x,111);
  const newest=structuredClone(canonical);newest[0].monitorLayouts.B.x=999;newest[0].opts.title="remote";
  ctx.stageWidgetSnapshot(raw(newest),9);
  calls[1].resolve({content:calls[1].args.content,revision:2});
  await second;
  assert.equal(ctx.placedWidgets[0].monitorLayouts.A.x,111);
  assert.equal(ctx.placedWidgets[0].monitorLayouts.B.x,999,"Late IPC reply must not replace a newer event");
  assert.equal(ctx.placedWidgets[0].opts.title,"remote");
  const fail=context(async()=>{throw new Error("disk full")});
  fail.ctx.placedWidgets[0].opts.title="unsaved";
  assert.equal(await fail.ctx.saveWidgetsData(),false);
  assert.equal(fail.ctx.placedWidgets[0].opts.title,"unsaved");
  assert.equal(fail.errors.length,1);
  const corrupt=context(async()=>"invalid json");
  await corrupt.ctx.loadWidgetsData();
  assert.equal(corrupt.ctx.placedWidgets[0].id,"w");
  assert.equal(corrupt.errors.length,1);
  console.log("WIDGET_PERSISTENCE_QUEUE_REVISION_AND_ERRORS: OK");
})().catch(err=>{console.error(err);process.exitCode=1;});
