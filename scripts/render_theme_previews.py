"""Render bundled theme previews from the actual widget renderer and source manifests."""
import re, json, threading, functools, io, tempfile
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(tempfile.gettempdir())/'island-verify'/'previews'; OUT.mkdir(parents=True,exist_ok=True)
source=(ROOT/'src-tauri/src/island_themes.rs').read_text(encoding='utf-8')
source=source[source.index('pub fn builtin_theme_manifests()'):source.index('fn builtin_pack_assets')]
packs=[]
for section in re.split(r'\bThemePackManifest\s*\{',source)[1:]:
    ident=re.search(r'\bid:\s*"([^"]+)"',section).group(1)
    title=re.search(r'\btitle:\s*"([^"]+)"',section).group(1)
    widgets=[]
    for w in re.split(r'\bThemeWidgetSpec\s*\{',section)[1:]:
        opts=re.search(r'opts:\s*serde_json::json!\((\{.*?\})\)',w,re.S).group(1)
        get=lambda key: re.search(r'\b'+key+r':\s*"([^"]+)"',w).group(1)
        widgets.append(dict(type=get('widget_type'),size=get('size'),style=get('style'),x=int(re.search(r'\bx:\s*(\d+)',w).group(1)),y=int(re.search(r'\by:\s*(\d+)',w).group(1)),opts=json.loads(opts)))
    packs.append(dict(id=ident,title=title,widgets=widgets))
assert len(packs)==4 and [len(p['widgets']) for p in packs]==[6,6,4,7]
(OUT/'theme-layouts.json').write_text(json.dumps(packs,ensure_ascii=False,indent=2),encoding='utf-8')
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'src')))
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
    errors=[]
    for pack in packs:
        print('Rendering '+pack['id'],flush=True)
        page=browser.new_page(viewport={'width':1920,'height':1080},timezone_id='Asia/Ho_Chi_Minh')
        page.add_init_script("window.__TAURI__={core:{invoke:async (cmd,args={})=>cmd==='load_data_file' ? (args.filename==='settings.txt' ? '{}' : '[]') : null}}")
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/widgets.html?mon=PREVIEW')
        page.wait_for_timeout(200)
        page.evaluate("""pack=>{
            themeMonitors=[{id:'PREVIEW',index:0,width:1920,height:1080,scale_factor:1,primary:true}];
            placedWidgets=pack.widgets.map((w,i)=>normalizeWidget({...w,id:'preview-'+i,monitorIds:['PREVIEW'],displayMode:'single'}));
            widgetMedia={has_session:true,playing:true,title:'Evening Breeze',artist:'Island',thumbnail_b64:''};
            widgetWeather={tempC:24,wmoCode:2,isDay:1};
            hwSnapshot={audio_peak:0.5,audio_spectrum:[12,24,42,65,82,95,68,48,34,28,20,16,14,12,8,4]};
            layoutLocked=true;renderWidgets(); widgetToast.hidden=true;
            document.body.style.background='#172033';
            document.querySelectorAll('.dw-gallery,.dw-editor,.dw-toast,.dw-arrange-bar').forEach(el=>el.hidden=true);
        }""",pack)
        print('Rendered DOM '+pack['id'],flush=True)
        page.evaluate('document.fonts.ready');page.wait_for_timeout(150)
        print('Fonts ready '+pack['id'],flush=True)
        bounds=page.locator('.widget-card').evaluate_all('''els=>{
            const rs=els.map(e=>e.getBoundingClientRect());
            return {left:Math.min(...rs.map(r=>r.left)),top:Math.min(...rs.map(r=>r.top)),right:Math.max(...rs.map(r=>r.right)),bottom:Math.max(...rs.map(r=>r.bottom))};
        }''')
        image=Image.open(io.BytesIO(page.screenshot(timeout=15000,animations='disabled'))).convert('RGB')
        image=image.crop((max(0,int(bounds['left'])-30),max(0,int(bounds['top'])-30),min(1920,int(bounds['right'])+30),min(1080,int(bounds['bottom'])+30)))
        scale=min(900/image.width,480/image.height)
        image=image.resize((round(image.width*scale),round(image.height*scale)),Image.Resampling.LANCZOS)
        stage=Image.new('RGB',(960,540),'#172033')
        stage.paste(image,((960-image.width)//2,(540-image.height)//2))
        stage.save(OUT/(pack['id']+'-widgets.jpg'),quality=92)
        stage.save(ROOT/'src/themes'/pack['id']/'preview.jpg',quality=92)
        page.close()
    assert not errors,errors
    browser.close()
 print('ACTUAL_WIDGET_PREVIEWS_PASS: '+', '.join(p['id'] for p in packs))
finally: server.shutdown()
