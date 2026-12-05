"""Regression checks for card/row playback, >200 tracks, real discovery loading,
combined likes, pagination, errors and cached/slow navigation. No account needed.
"""
import ast, functools, json, tempfile, threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=Path(tempfile.gettempdir())/'island-verify'/'music-interactions';OUT.mkdir(parents=True,exist_ok=True)
tree=ast.parse((ROOT/'scripts/verify_music_ui.py').read_text(encoding='utf-8'))
MOCK=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='MOCK' for t in n.targets))
EXTRA=r"""
const originalInvoke=window.__TAURI__.core.invoke;
window.__TAURI__.core.invoke=async(cmd,args={})=>{
 if(cmd==='music_catalog'&&args.section==='discover'){
   window.__calls.push({cmd,args});if(window.__discoveryError)throw new Error('Mất kết nối SoundCloud');
   return {tracks:window.__tracks.map(t=>({...t,title:args.query+' '+t.title})),has_more:false};
 }
 if(cmd==='music_catalog'&&args.section==='likes'){
   window.__calls.push({cmd,args});if(window.__likesError)throw new Error('Không tải được lượt thích');
   return {tracks:args.offset?[{...window.__tracks[1],id:5}]:[window.__tracks[1]],has_more:!args.offset};
 }
 if(cmd==='music_action'&&args.action==='play'&&window.__large){
   window.__calls.push({cmd,args});if(!args.ids.includes(args.trackId))throw new Error('Selected song missing');
   Object.assign(window.__state,{queue:window.__large.filter(t=>args.ids.includes(t.id)),current:window.__large.find(t=>t.id===args.trackId),playing:true});
   return structuredClone(window.__state);
 }
 return originalInvoke(cmd,args);
};
"""
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'src')))
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
  page=browser.new_page(viewport={'width':1120,'height':740})
  page.add_init_script(MOCK+EXTRA);page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/music.html')
  page.locator('.discovery-grid .track-row').first.wait_for()
  assert page.locator('#results .track-row').count()==3
  assert page.locator('.row-play').first.inner_text()==''
  page.locator('.track-art').first.click()
  assert page.evaluate('window.__state.current.id')==1
  calls=page.evaluate("window.__calls.filter(c=>c.cmd==='music_action').length")
  page.locator('.track-artist').first.click()
  assert page.evaluate("window.__calls.filter(c=>c.cmd==='music_action').length")==calls
  page.locator('.track-row').nth(1).focus();page.keyboard.press('Enter')
  assert page.evaluate('window.__state.current.id')==2
  page.locator('.track-row').nth(2).focus();page.keyboard.press('Space')
  assert page.evaluate('window.__state.current.id')==3
  page.locator('[data-nav="discover"]').click()
  assert page.evaluate("window.__calls.filter(c=>c.cmd==='music_catalog'&&c.args.section==='discover'&&c.args.query==='lofi chill').length")==1
  page.locator('[data-discover="piano ambient"]').click()
  assert 'piano ambient' in page.locator('.track-title').first.inner_text()
  # Local and SoundCloud likes must be visible together without modifying the remote account.
  page.evaluate("Object.assign(window.__state,{user:{id:7,username:'Test listener'},favorites:[window.__tracks[0]]});window.__events['island-music-state']({payload:structuredClone(window.__state)})")
  page.locator('[data-nav="favorites"]').click()
  page.wait_for_function("document.querySelectorAll('.track-row').length===2")
  assert page.locator('#favoriteCount').inner_text()=='2'
  page.locator('[data-favorite-filter="soundcloud"]').click();assert page.locator('.track-row').count()==1
  page.locator('#loadMore').click();page.wait_for_function("document.querySelectorAll('.track-row').length===2")
  assert page.evaluate("window.__calls.filter(c=>c.cmd==='music_catalog'&&c.args.section==='likes').at(-1).args.offset")==1
  page.locator('[data-favorite-filter="island"]').click();assert page.locator('.track-row').count()==1
  page.locator('[data-favorite-filter="all"]').click();assert page.locator('#results .track-row').count()==3
  page.screenshot(path=str(OUT/'music-favorites-1120.png'))
  # Clicking the heart must not bubble into starting playback.
  calls=page.evaluate("window.__calls.filter(c=>c.cmd==='music_action'&&c.args.action==='play').length")
  page.locator('[data-favorite]').first.click()
  assert page.evaluate("window.__calls.filter(c=>c.cmd==='music_action'&&c.args.action==='play').length")==calls
  # Selected track 450 must be present in a bounded queue, not excluded by slice(0,200).
  page.evaluate("window.__large=Array.from({length:500},(_,i)=>({...window.__tracks[0],id:i+1,title:'Song '+(i+1)}));window.__state.favorites=window.__large;window.__events['island-music-state']({payload:structuredClone(window.__state)})")
  page.locator('[data-favorite-filter="island"]').click()
  page.locator('[data-track="450"] .track-art').click()
  assert page.evaluate('window.__state.current.id')==450
  assert page.evaluate("window.__calls.filter(c=>c.cmd==='music_action'&&c.args.action==='play').at(-1).args.ids.length")<=200
  page.locator('[data-nav="discover"]').click()
  page.screenshot(path=str(OUT/'music-discover-1120.png'))
  page.set_viewport_size({'width':800,'height':580})
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.screenshot(path=str(OUT/'music-discover-800.png'))
  # Refresh errors retain saved likes and show a useful retry, rather than an empty library.
  page.evaluate('window.__likesError=true')
  page.locator('[data-nav="favorites"]').click();page.locator('#reloadView').click()
  page.locator('#status.error').wait_for();assert page.locator('.track-row').count()>=500
  assert not errors,errors
  browser.close()
 print(json.dumps({'discovery_and_cache':'PASS','row_artwork_keyboard_play':'PASS','selected_track_450':'PASS','combined_likes_and_pagination':'PASS','heart_no_accidental_play':'PASS','error_preserves_library':'PASS','responsive':'PASS','page_errors':errors}))
finally:server.shutdown()
