"""Validate the nine widget-only collections; optionally render shipped thumbnails."""
import argparse
import ast
import functools
import json
import tempfile
import threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=Path(tempfile.gettempdir())/'island-verify'/'widget-collections'
OUT.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser();parser.add_argument('--render-thumbnails',action='store_true');options=parser.parse_args()
def literal(file,name):
    tree=ast.parse((ROOT/'scripts'/file).read_text(encoding='utf-8'))
    return next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id==name for t in n.targets))
MOCK=literal('verify_desktop_setup.py','MOCK')+literal('verify_desktop_management.py','EXTRA')

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'src')))
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[];report={}
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
        page=browser.new_page(viewport={'width':1920,'height':1080},device_scale_factor=1)
        page.add_init_script(MOCK + r"""
const collectionsInvoke=window.__TAURI__.core.invoke;
window.__TAURI__.core.invoke=async(cmd,args={})=>{
 if(cmd==='save_widget_changes'&&window.__failSave)throw new Error('Test save failure');
 if(cmd==='get_system_media'&&window.__testMedia)return structuredClone(window.__testMedia);
 return collectionsInvoke(cmd,args);
};
""")
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/widgets.html?mon=SCREEN:A')
        page.wait_for_function('typeof buildReferencePresetWidgets==="function"&&themeMonitors.length>0')
        page.evaluate("""() => {
          widSettings.widgetsEnabled=true;widgetsStage.hidden=false;layoutLocked=true;
          hwSnapshot={...hwSnapshot,battery_pct:86,is_charging:false,audio_peak:60,audio_spectrum:Array.from({length:16},(_,i)=>25+Math.sin(i)*20)};
        }""")
        profiles=page.evaluate('REFERENCE_WIDGET_PRESETS.map(p=>({id:p.id,title:p.title,tone:p.tone||"dark",count:p.items.length}))')
        assert len(profiles)==9
        for p in profiles:
            page.evaluate("""p=>{
              document.body.style.background=p.tone==='light'?'repeating-conic-gradient(#e5e7e5 0% 25%,#f1f2ef 0% 50%) 0/28px 28px':'repeating-conic-gradient(#34383a 0% 25%,#3a3f41 0% 50%) 0/28px 28px';
              placedWidgets=buildReferencePresetWidgets(p.id,'SCREEN:A');renderWidgets();
            }""",p)
            page.evaluate('document.fonts.ready')
            page.wait_for_timeout(120)
            assert page.locator('.widget-card').count()==p['count'],p
            assert page.locator('.widget-card:not(.style-frameless)').count()==0
            assert page.locator('video').count()==0
            if p['id']=='scarlet_night':
                page.evaluate("referenceLyrics={key:`${widgetMedia.title}|${widgetMedia.artist}`,ready:true,requestedAt:Date.now(),lines:[{time:0,text:'Một giai điệu cho ngày mới.'},{time:1,text:'Giữ một khoảng bình yên cho chính mình.'},{time:100,text:'Để âm nhạc tiếp tục cùng bạn.'}]};syncReferenceLyricsInPlace()")
            bounds=page.locator('.widget-card').evaluate_all('(items)=>items.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom}})')
            assert all(b['x']>=0 and b['y']>=0 and b['right']<=1921 and b['bottom']<=1081 for b in bounds),(p,bounds)
            screenshot=OUT/(p['id']+'.png');page.screenshot(path=str(screenshot))
            if options.render_thumbnails:
                dest=ROOT/'src/assets/widget-collections'/f"{p['id']}.webp";dest.parent.mkdir(parents=True,exist_ok=True)
                image=Image.open(screenshot).convert('RGB');image.resize((640,360),Image.Resampling.LANCZOS).save(dest,'WEBP',quality=88)
        # Keep manual and other-monitor widgets; reapply does not duplicate the collection.
        page.evaluate("""() => {
          placedWidgets=[normalizeWidget({id:'manual',type:'quote',monitorIds:['SCREEN:A'],opts:{quote:'Giữ nguyên ghi chú'}}),normalizeWidget({id:'other',type:'digital',monitorIds:['SCREEN:B']})];
          widgetsBaselineRaw=JSON.stringify(placedWidgets);selectedThemeMonitorIds=['SCREEN:A','SCREEN:B'];window.__calls=[];
        }""")
        assert page.evaluate("applyReferenceWidgetPreset('emerald_stream')") is True
        assert page.evaluate("placedWidgets.some(w=>w.id==='manual')&&placedWidgets.some(w=>w.id==='other')")
        assert page.evaluate("placedWidgets.filter(w=>w.opts.collectionId==='emerald_stream').length")==8
        assert page.evaluate("applyReferenceWidgetPreset('emerald_stream')") is True
        assert page.evaluate("placedWidgets.filter(w=>w.opts.collectionId==='emerald_stream').length")==8
        assert not page.evaluate("window.__calls.some(c=>/wallpaper|apply_theme|set_theme|desktop_icons/.test(c.cmd))")
        # Selecting just one monitor never removes that same collection from another screen.
        page.evaluate("selectedThemeMonitorIds=['SCREEN:A']")
        assert page.evaluate("applyReferenceWidgetPreset('emerald_stream')") is True
        assert page.evaluate("placedWidgets.filter(w=>w.opts.collectionId==='emerald_stream'&&w.monitorIds.includes('SCREEN:B')).length")==4
        # Saving failures are reported and do not discard the previous arrangement.
        before=page.evaluate('JSON.stringify(placedWidgets)')
        page.evaluate("window.__failSave=true")
        assert page.evaluate("applyReferenceWidgetPreset('paper_jade')") is False
        assert page.evaluate('JSON.stringify(placedWidgets)')==before
        page.evaluate("window.__failSave=false")
        # Lyrics stay text, synchronize to media position and ignore stale song responses.
        page.evaluate("""() => {
          window.__testMedia={has_session:true,playing:false,title:'Test song',artist:'Island',position_secs:12,duration_secs:100};widgetMedia=window.__testMedia;
          placedWidgets=buildReferencePresetWidgets('scarlet_night','SCREEN:A');renderWidgets();
          syncReferenceLyricsInPlace();
          window.__handlers['island-widget-lyrics']({payload:{key:'Test song|Island',lines:[{time:0,text:'Dòng trước'},{time:10,text:'<img src=x onerror=alert(1)>'},{time:20,text:'Dòng sau'}]}});
        }""")
        assert page.locator('[data-ref-line="current"]').inner_text()=='<img src=x onerror=alert(1)>'
        assert page.locator('.ref-lyric-lines img').count()==0
        page.evaluate("window.__handlers['island-widget-lyrics']({payload:{key:'stale',lines:[{time:0,text:'Wrong song'}]}})")
        assert 'Wrong song' not in page.locator('.ref-lyric-lines').inner_text()
        # Editing remains available for each reconstructed component.
        page.evaluate('openWidgetEditor(placedWidgets[0].id)')
        assert page.locator('#widgetEditor').is_visible()
        page.evaluate('closeWidgetEditor()')
        page.set_viewport_size({'width':1280,'height':720})
        page.evaluate("themeMonitors[0]={...themeMonitors[0],width:1280,height:720};placedWidgets=buildReferencePresetWidgets('midnight_blue','SCREEN:A');renderWidgets()")
        assert page.locator('.widget-card').evaluate_all('(items)=>items.every(e=>{const r=e.getBoundingClientRect();return r.right<=1281&&r.bottom<=721})')
        page.evaluate("window.__handlers['island-open-widget-gallery']({payload:{view:'themes'}})")
        assert page.locator('.dwg-reference-card').count()==9
        page.screenshot(path=str(OUT/'gallery.png'))
        assert not errors,errors
        browser.close()
    sheet=Image.new('RGB',(1980,1200),'#16191b')
    for i,p in enumerate(profiles):
        im=Image.open(OUT/(p['id']+'.png')).convert('RGB').resize((640,360),Image.Resampling.LANCZOS)
        x=(i%3)*660;y=(i//3)*400;sheet.paste(im,(x+10,y+30));ImageDraw.Draw(sheet).text((x+10,y+8),p['id'],fill='white')
    sheet.save(OUT/'all-collections.jpg')
    print(json.dumps({'collections':9,'widget_only_preserve_wallpaper':'PASS','monitor_preservation_idempotence_save_failure':'PASS','lyrics_sync_xss_stale':'PASS','edit_and_scale_gallery':'PASS','page_errors':errors,'screenshots':str(OUT)},ensure_ascii=False))
finally:server.shutdown()
