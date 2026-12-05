"""Browser regressions for Settings collections, clipping and batch widget edits."""
import ast,functools,json,tempfile,threading
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(tempfile.gettempdir())/'island-verify'/'settings-collections';OUT.mkdir(parents=True,exist_ok=True)
def literal(file,name):
    return next(ast.literal_eval(n.value) for n in ast.parse((ROOT/'scripts'/file).read_text(encoding='utf-8')).body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id==name for t in n.targets))
MOCK=literal('verify_desktop_setup.py','MOCK')+literal('verify_desktop_management.py','EXTRA')+r"""
window.__widgetRaw=JSON.stringify([{id:'manual',type:'quote',x:100,y:200,size:'md',monitorIds:['SCREEN:A'],opts:{quote:'Giữ ghi chú'}}]);
const collectionTestInvoke=window.__TAURI__.core.invoke;
window.__TAURI__.core.invoke=async(cmd,args={})=>{
 if(cmd==='load_data_file'&&args.filename==='desktop_widgets.txt')return window.__widgetRaw;
 if(cmd==='save_widget_changes'){
   window.__calls.push({cmd,args});if(window.__failSave)throw new Error('Test save failure');
   window.__widgetRaw=args.content;return {content:args.content,revision:++window.__revision};
 }
 return collectionTestInvoke(cmd,args);
};
"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'src')))
threading.Thread(target=server.serve_forever,daemon=True).start();errors=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
  page=browser.new_page(viewport={'width':1100,'height':900});page.add_init_script(MOCK)
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/settings.html')
  page.locator('.nav-item').filter(has_text='Desktop &').click()
  page.wait_for_function("document.querySelectorAll('.desktop-theme-option').length===13")
  page.locator('.desktop-theme-option').filter(has_text='Mộc Quang').click()
  assert not page.locator('#desktopBgMode').is_visible()
  assert not page.locator('.desktop-performance').is_visible()
  page.locator('.desktop-monitor-picker button').filter(has_text='Tất cả').click()
  page.evaluate('window.__calls=[]')
  apply=page.get_by_role('button',name='Thêm widget cho màn đã chọn',exact=True)
  apply.click();page.wait_for_function("JSON.parse(window.__widgetRaw).length===16")
  saved=page.evaluate('JSON.parse(window.__widgetRaw)')
  assert saved[0]['id']=='manual'
  assert len({w['monitorIds'][0] for w in saved[1:]})==3
  assert not page.evaluate("__calls.some(c=>/wallpaper|apply_theme|set_theme/.test(c.cmd))")
  apply.click();page.wait_for_function("!document.querySelector('.desktop-apply .primary').disabled")
  assert page.evaluate('JSON.parse(__widgetRaw).length')==16
  # Reapply on one monitor preserves the other two and manual content.
  page.locator('.desktop-monitor-picker button').filter(has_text='Tất cả').click()
  apply.click();page.wait_for_function("!document.querySelector('.desktop-apply .primary').disabled")
  assert page.evaluate('JSON.parse(__widgetRaw).length')==16
  before=page.evaluate('__widgetRaw');page.evaluate('__failSave=true')
  page.locator('.desktop-theme-option').filter(has_text='Dạ Lam').click();apply.click()
  page.wait_for_function("!document.querySelector('.desktop-apply .primary').disabled")
  assert page.evaluate('__widgetRaw')==before
  page.evaluate('__failSave=false')
  page.locator('.desktop-intro').scroll_into_view_if_needed()
  page.screenshot(path=str(OUT/'settings-13-choices.png'))
  page.goto(f'http://127.0.0.1:{server.server_port}/widgets.html?mon=SCREEN:A')
  page.wait_for_function('themeMonitors.length>0')
  page.evaluate("placedWidgets=buildReferencePresetWidgets('forest_glow','SCREEN:A');widgetsBaselineRaw=JSON.stringify(placedWidgets);renderWidgets();window.__handlers['island-open-widget-gallery']({payload:{view:'active'}})")
  checks=page.locator('.dwg-bulk-check');assert checks.count()==5
  checks.nth(0).check();checks.nth(1).check()
  page.locator('#widgetBulkSize').select_option('lg')
  page.locator('#widgetBulkUseColor1').check();page.locator('#widgetBulkColor1').fill('#123456')
  before=page.evaluate('JSON.stringify(placedWidgets.slice(2))')
  assert page.evaluate('applyBulkWidgetEdits()') is True
  assert page.evaluate("placedWidgets.slice(0,2).every(w=>w.size==='lg'&&w.opts.color1==='#123456'&&Object.values(w.monitorLayouts).every(l=>l.size==='lg'))")
  assert page.evaluate('JSON.stringify(placedWidgets.slice(2))')==before
  page.locator('#widgetBulkAll').click();assert page.locator('.dwg-bulk-check:checked').count()==5
  page.screenshot(path=str(OUT/'batch-editor.png'))
  before=page.evaluate('JSON.stringify(placedWidgets)');page.evaluate('__failSave=true')
  page.locator('#widgetBulkSize').select_option('sm',timeout=3000)
  assert page.evaluate('applyBulkWidgetEdits()') is False
  assert page.evaluate('JSON.stringify(placedWidgets)')==before
  page.evaluate('__failSave=false')
  page.locator('#widgetBulkClear').click();assert page.locator('.dwg-bulk-check:checked').count()==0
  page.locator('#btnCloseGallery').click()
  # All reference cards keep their scaled dimensions; text/rail are contained.
  geometry=[]
  for width,height in [(1920,1080),(1280,720),(960,540)]:
   page.set_viewport_size({'width':width,'height':height})
   for id in page.evaluate('REFERENCE_WIDGET_PRESETS.map(p=>p.id)'):
    page.evaluate("([id,width,height])=>{themeMonitors[0]={...themeMonitors[0],width,height};placedWidgets=buildReferencePresetWidgets(id,'SCREEN:A');renderWidgets();document.querySelectorAll('.widget-card').forEach((c,i)=>c.querySelector('.wc-body').innerHTML=buildWidgetInnerHtml(placedWidgets[i]).replaceAll('Saturday','Wednesday'))}",[id,width,height])
    page.evaluate('document.fonts.ready')
    overlaps=page.locator('.widget-card').evaluate_all('cards=>cards.flatMap((c,i)=>cards.flatMap((other,j)=>{if(i>=j)return [];const a=c.getBoundingClientRect(),b=other.getBoundingClientRect();return Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1?[[c.dataset.refStyle,other.dataset.refStyle,{a:a.toJSON(),b:b.toJSON()}]]:[]}))')
    assert not overlaps,(id,width,overlaps)
    result=page.locator('.widget-card[data-ref-style]').evaluate_all("""cards=>cards.map(card=>{const r=card.getBoundingClientRect();return {style:card.dataset.refStyle,w:r.width,h:r.height,children:[...card.querySelectorAll('.ref-quote-text,.ref-poster-over,.ref-week-vertical,.wc-mrail')].map(e=>{const b=e.getBoundingClientRect();return {class:e.className,left:b.left-r.left,top:b.top-r.top,right:b.right-r.right,bottom:b.bottom-r.bottom}})}})""")
    geometry.append({'id':id,'width':width,'cards':result})
    for card in result:
     for child in card['children']:
      assert child['left']>=-1 and child['top']>=-1 and child['right']<=1 and child['bottom']<=1,(id,width,card)
  (OUT/'geometry.json').write_text(json.dumps(geometry,indent=2),encoding='utf-8')
  assert not errors,errors
  print(json.dumps({'settings_13_choices':'PASS','widget_only_multi_monitor_idempotence_save_failure':'PASS','batch_selection_size_colors_failure':'PASS','geometry_9_sets_3_resolutions':'PASS','page_errors':errors,'screenshots':str(OUT)}))
  browser.close()
finally:server.shutdown()
