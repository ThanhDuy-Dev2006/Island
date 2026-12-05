"""Run isolated Island Music UI checks in installed Edge; no SoundCloud account needed."""
import functools, json, tempfile, threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=Path(tempfile.gettempdir())/'island-verify'/'music-ui';OUT.mkdir(parents=True,exist_ok=True)
MOCK=r"""
window.__calls=[];window.__events={};
const tracks=[{id:1,title:'Một chiều bình yên',artist:'Island studio',duration_ms:210000,is_go_plus:false},{id:2,title:'Neon Rain',artist:'Night tapes',duration_ms:185000,is_go_plus:true},{id:3,title:'<img src=x onerror=alert(1)>',artist:'Untrusted & artist',duration_ms:240000}];
window.__tracks=tracks;
window.__state={queue:[],index:null,current:null,favorites:[],recent:[],playlists:[],playing:false,loading:false,quality:'',volume:0.7,repeat:false,source:'system',user:null,position:0,duration:0};
window.__TAURI__={window:{getCurrentWindow:()=>({close:async()=>window.__closed=true,minimize:async()=>window.__minimized=true})},event:{listen:async(name,fn)=>{window.__events[name]=fn;return ()=>{}}},core:{invoke:async(cmd,args={})=>{
 window.__calls.push({cmd,args});const s=window.__state;
 if(cmd==='music_state')return structuredClone(args.full===false?Object.fromEntries(Object.entries(s).filter(([key])=>!['queue','favorites','recent','playlists'].includes(key))):s);
 if(cmd==='music_catalog'){
  if(args.query==='error')throw new Error('Không có mạng. Hàng đợi được giữ nguyên.');
  if(args.query==='slow')await new Promise(r=>setTimeout(r,400));
  if(args.query==='fast')return {tracks:[{...tracks[0],title:'Fast result'}],has_more:false};
  if(args.section==='playlists')return {playlists:[{id:20,title:'Chill together',creator:'Island',track_count:3}]};
  return {tracks:args.query==='slow'?[{...tracks[0],title:'Stale result'}]:tracks,has_more:false};
 }
 if(cmd==='music_set_eq'){s.eq_enabled=args.enabled;s.eq_gains=args.gains;return structuredClone(s);}
 if(cmd==='music_login'){s.auth_busy=true;return null;}
 if(cmd==='music_disconnect'){s.user=null;s.auth_busy=false;return null;}
 if(cmd==='music_action'){
  if(args.action==='play'){s.queue=(args.ids||[args.trackId]).map(id=>tracks.find(t=>t.id===id));s.index=s.queue.findIndex(t=>t.id===args.trackId);s.current=s.queue[s.index];s.playing=true;s.duration=s.current.duration_ms/1000;s.source='island';s.recent=[s.current];}
  if(args.action==='play_index'){s.index=args.value;s.current=s.queue[s.index];s.playing=true;}
  if(args.action==='play_pause')s.playing=!s.playing;
  if(args.action==='favorite'){if(s.favorites.some(t=>t.id===args.trackId))s.favorites=s.favorites.filter(t=>t.id!==args.trackId);else s.favorites.push(tracks.find(t=>t.id===args.trackId));}
  if(args.action==='enqueue')s.queue.push(tracks.find(t=>t.id===args.trackId));
  if(args.action==='remove_queue')s.queue.splice(args.value,1);
  if(args.action==='new_playlist')s.playlists.push({id:'local-1',title:args.name,tracks:[]});
  if(args.action==='add_playlist')s.playlists.find(p=>p.id===args.name).tracks.push(tracks.find(t=>t.id===args.trackId));
  if(args.action==='source')s.source=args.name;
  if(args.action==='volume')s.volume=args.value;
  if(args.action==='seek')s.position=args.value;
  if(args.action==='repeat')s.repeat=!s.repeat;
  if(args.action==='next'&&s.index+1<s.queue.length){s.index++;s.current=s.queue[s.index];}
  return structuredClone(s);
 }
 return null;
}}};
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
  page.add_init_script(MOCK);page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(f'http://127.0.0.1:{server.server_port}/music.html')
  page.get_by_role('heading',name='Hôm nay bạn muốn nghe gì?').wait_for()
  page.screenshot(path=str(OUT/'music-discover-1120.png'))
  page.locator('#searchInput').fill('chill');page.locator('#searchInput').press('Enter')
  page.locator('.track-row').last.wait_for()
  assert page.locator('.track-row').count()==3
  assert page.locator('.track-row').last.locator('.track-title').inner_text()=='<img src=x onerror=alert(1)>'
  assert page.locator('.track-title img').count()==0
  page.locator('.row-play').first.click()
  assert page.locator('#currentTitle').inner_text()=='Một chiều bình yên'
  page.locator('#playPause').click();assert page.evaluate('window.__state.playing') is False
  page.locator('#playPause').click();assert page.evaluate('window.__state.playing') is True
  page.locator('.track-row').first.get_by_role('button',name='Yêu thích trên Island',exact=True).click()
  assert page.evaluate('window.__state.favorites.length')==1
  page.locator('#toggleQueue').click();assert page.locator('.queue-item').count()==3
  page.screenshot(path=str(OUT/'music-search-queue-1120.png'))
  page.locator('#closeQueue').click()
  page.locator('#newPlaylist').click();page.locator('#playlistName').fill('Nhạc của tôi')
  page.locator('#playlistForm').get_by_role('button',name='Tạo playlist',exact=True).click()
  assert page.evaluate('window.__state.playlists.length')==1
  page.locator('#searchInput').fill('chill');page.locator('#searchInput').press('Enter')
  page.locator('.track-row').first.get_by_role('button',name='Tùy chọn Một chiều bình yên').click()
  page.get_by_role('button',name='Thêm vào playlist',exact=True).click()
  page.locator('#playlistChoices').get_by_role('button',name='Nhạc của tôi').click()
  assert page.evaluate('window.__state.playlists[0].tracks.length')==1
  page.locator('#openEq').click();page.locator('#eqPreset').select_option('bass');page.locator('#eqEnabled').check()
  assert page.evaluate('window.__state.eq_enabled') is True
  assert page.evaluate('window.__state.eq_gains[0]')==6
  page.locator('#eqDialog .dialog-close button').click()
  page.locator('#source').select_option('system');assert page.evaluate('window.__state.source')=='system'
  page.locator('#account').click();page.locator('#login').click()
  assert page.locator('#login').is_disabled()
  page.locator('#disconnect').click();assert page.evaluate('window.__state.auth_busy') is False
  page.locator('#accountDialog .dialog-close button').click()
  page.locator('#searchInput').fill('error');page.locator('#searchInput').press('Enter')
  page.locator('#status.error').wait_for();assert page.evaluate('window.__state.queue.length')==3
  page.locator('#searchInput').fill('slow');page.locator('#searchInput').press('Enter')
  page.locator('#searchInput').fill('fast');page.locator('#searchInput').press('Enter')
  page.wait_for_timeout(650)
  assert page.locator('.track-title').first.inner_text()=='Fast result'
  page.set_viewport_size({'width':800,'height':580})
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.screenshot(path=str(OUT/'music-800.png'))
  # The preview badge must appear even for a track whose original duration is full length.
  page.evaluate("window.__state.quality='PREVIEW 30S';window.__state.duration=30;window.__events['island-music-state']({payload:structuredClone(window.__state)})")
  assert page.locator('#quality').inner_text()=='NGHE THỬ 30 GIÂY'
  page.locator('#close').click();assert page.evaluate('window.__closed') is True
  assert page.evaluate('window.__state.queue.length')==3
  assert not errors,errors
  browser.close()
 print(json.dumps({'music_ui':'PASS','search_queue_favorites_playlists':'PASS','source_selection':'PASS','cancel_auth':'PASS','error_preserves_queue':'PASS','stale_requests_and_xss':'PASS','preview_and_close':'PASS','page_errors':errors}))
finally:server.shutdown()
