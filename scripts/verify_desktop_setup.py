"""Browser smoke checks using installed Edge; requires Python playwright."""
import json, threading, functools, tempfile
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
OUT = Path(tempfile.gettempdir()) / "island-verify" / "desktop-setup"
OUT.mkdir(parents=True, exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "src")))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
MOCK = r"""
window.__calls = []; window.__handlers = {};
window.__packs = [{id:'rung_xanh',title:'Rừng Xanh'},{id:'goku',title:'Chiến Binh Saiya'},{id:'robot',title:'Robot Tương Lai'},{id:'pastel_bloom',title:'Pastel Bloom'}];
window.__TAURI__ = {event:{listen:async (name,fn)=>{window.__handlers[name]=fn;return ()=>{}},emit:async()=>{}},core:{invoke:async (cmd,args={})=>{
  window.__calls.push({cmd,args});
  if(cmd==='list_monitors') return {monitors:[{id:'SCREEN:A',index:0,name:'Màn 1',width:1920,height:1080,primary:true,scale_factor:1},{id:'SCREEN:B',index:1,name:'Màn 2',width:1920,height:1080,scale_factor:1},{id:'SCREEN:C',index:2,name:'Màn 3',width:1080,height:1920,scale_factor:1,portrait:true}]};
  if(cmd==='list_theme_packs') return window.__packs;
  if(cmd==='get_active_theme_state') return {active_pack_id:'rung_xanh',mode:'static',fit_mode:'fill',pause_on_battery:true,can_undo:true};
  if(cmd==='load_data_file') return args.filename==='settings.txt' ? '{}' : '[]';
  if(cmd==='load_widget_snapshot') return {content:'[]',revision:1};
  if(cmd==='pick_theme_bg_file') return 'D:/Video/my-video.mp4';
  if(cmd==='set_theme_pack_media') {const pk=window.__packs.find(p=>p.id===args.packId);pk.saved_video_path=args.path;pk.saved_video_exists=!!args.path;return null;}
  if(cmd==='apply_theme_pack') return {status_message:'Đã áp dụng cho màn đã chọn'};
  if(cmd==='get_system_media') return {has_session:true,playing:true,title:'Pastel evening',artist:'Island preview',thumbnail_b64:''};
  return null;
}}};
"""
errors=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
  page=browser.new_page(viewport={"width":860,"height":680},device_scale_factor=1)
  page.add_init_script(MOCK)
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(base+'/settings.html')
  page.locator('.nav-item').filter(has_text='Desktop &').click()
  page.locator('.desktop-theme-option').last.wait_for()
  assert page.locator('.desktop-theme-option').count()==13
  page.locator('.desktop-theme-option').filter(has_text='Pastel Bloom').click()
  page.locator('.desktop-monitor-picker button').filter(has_text='Tất cả').click()
  assert page.locator('.desktop-monitor-picker button[aria-pressed="true"]').count()==4
  page.locator('#desktopBgMode').select_option('video')
  page.get_by_role('button',name='Áp dụng cho màn đã chọn',exact=True).click()
  assert page.evaluate("window.__calls.filter(x=>x.cmd==='apply_theme_pack').length")==0, 'Missing video must not apply'
  page.get_by_role('button',name='Chọn video…',exact=True).click()
  page.get_by_text('Video đã nhớ cho',exact=False).wait_for()
  page.get_by_role('button',name='Áp dụng cho màn đã chọn',exact=True).click()
  args=page.evaluate("window.__calls.filter(x=>x.cmd==='apply_theme_pack').at(-1).args")
  assert args['packId']=='pastel_bloom' and args['mode']=='video'
  assert args['targetMonitorIds']==['SCREEN:A','SCREEN:B','SCREEN:C'] and args['pauseOnBattery'] is True
  assert page.locator('.desktop-setup').evaluate('(e)=>e.scrollWidth<=e.clientWidth')
  page.screenshot(path=str(OUT/'settings-860-bottom.png'))
  page.locator('.desktop-intro').scroll_into_view_if_needed()
  page.screenshot(path=str(OUT/'settings-860.png'))
  page.set_viewport_size({'width':680,'height':680})
  assert page.locator('.desktop-setup').evaluate('(e)=>e.scrollWidth<=e.clientWidth')
  page.screenshot(path=str(OUT/'settings-680.png'))
  page.evaluate("document.documentElement.dataset.themeMode='light'")
  page.screenshot(path=str(OUT/'settings-light.png'))
  page.set_viewport_size({'width':1920,'height':1080})
  page.goto(base+'/widgets.html?mon=SCREEN:A')
  page.wait_for_timeout(300)
  page.evaluate("""() => {
    placedWidgets = [
      ['mist_rail',16,64,'md',{}],['bloom_clock',160,32,'lg',{}],
      ['quote',160,176,'sm',{quote:"It's not hard, it's just new.",author:'Hug yourself'}],
      ['bloom_day',1376,32,'lg',{}],['mist_listening',1504,192,'sm',{}],
      ['bloom_media',1392,512,'lg',{}],['robot_date',1504,752,'lg',{color1:'#17131e',color2:'#e83b54',appearance:'bloom'}]
    ].map(([type,x,y,size,opts],i)=>normalizeWidget({id:'bloom-'+i,type,x,y,size,style:'frameless',opts:{color1:'#fff',color2:'#d8b4fe',lang:'en',...opts},monitor_id:'SCREEN:A'}));
    widgetMedia={has_session:true,playing:true,title:'Pastel evening',artist:'Island preview',thumbnail_b64:''};
    hwSnapshot={audio_peak:0.5,audio_spectrum:Array(16).fill(70)};
    renderWidgets();
    document.body.style.background='linear-gradient(110deg,#8398ba,#b99cbe)';
  }""")
  page.evaluate('document.fonts.ready')
  assert page.locator('.widget-card').count()==7
  page.screenshot(path=str(OUT/'pastel-widgets-1920.png'))
  assert page.locator('.wc-bloom-wave polyline').get_attribute('points')!='0,24 480,24'
  page.evaluate("hwSnapshot.audio_peak=0; syncMistVisualizerSpectrum()")
  assert page.locator('.wc-bloom-wave polyline').evaluate("e=>e.getAttribute('points').split(' ').every(p=>p.endsWith(',24.00'))")
  page.evaluate("widgetMedia.title='<img src=x onerror=alert(1)>'; updateWidgetsTick('media')")
  assert page.locator('.wc-bloom-title').inner_text()=='<img src=x onerror=alert(1)>'
  assert page.locator('.wc-bloom-title img').count()==0
  page.evaluate("widgetMedia.thumbnail_b64='data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=='; updateWidgetsTick('media')")
  page.locator('.wc-bloom-art img').wait_for()
  page.wait_for_function("document.querySelector('.wc-bloom-art img').naturalWidth===1")
  page.locator('.wc-bloom-controls button[data-media-act="play_pause"]').click()
  assert page.evaluate("window.__calls.some(x=>x.cmd==='media_control')"), 'media control should invoke native command'
  assert not errors, errors
  browser.close()
 print(json.dumps({'ui':'PASS','three_monitor_apply':args,'widget_count':7,'page_errors':errors},ensure_ascii=True))
finally:
 server.shutdown()
