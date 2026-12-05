//! Island's Tauri adapter for the GPL-3.0 MotlySCL backend.
use crate::motly::{
    api::SoundCloudClient,
    audio::{
        engine::{AudioEngine, PlayTrackRequest, PlaybackSnapshot},
        eq::EqParams,
    },
    models::{AppEvent, Track, User},
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{
    collections::HashMap,
    path::PathBuf,
    sync::{
        Arc, Mutex, OnceLock,
        atomic::{AtomicBool, Ordering},
    },
};
use tauri::{Emitter, Manager};

static MUSIC: OnceLock<Arc<Music>> = OnceLock::new();

#[derive(Clone, Default, Serialize, Deserialize)]
struct Library {
    #[serde(default)]
    recent: Vec<Track>,
    #[serde(default)]
    favorites: Vec<Track>,
    #[serde(default)]
    playlists: Vec<LocalPlaylist>,
    #[serde(default)]
    prefer_island: bool,
    #[serde(default)]
    eq_enabled: bool,
    #[serde(default)]
    eq_gains: [f32; 10],
}
#[derive(Clone, Serialize, Deserialize)]
struct LocalPlaylist {
    id: String,
    title: String,
    tracks: Vec<Track>,
}
#[derive(Default, Serialize, Deserialize)]
struct Account {
    token: Option<String>,
    session: Option<String>,
    host: Option<String>,
    user: Option<User>,
}
#[derive(Default)]
struct Data {
    library: Library,
    account: Account,
    catalog: HashMap<u64, Track>,
    queue: Vec<Track>,
    index: Option<usize>,
    generation: u64,
    auth_generation: u64,
    auth_busy: bool,
    auth_cancel: Arc<AtomicBool>,
    loading: bool,
    ended: bool,
    error: String,
    quality: String,
    volume: f32,
    repeat: bool,
}
pub struct Music {
    app: tauri::AppHandle,
    dir: PathBuf,
    client: SoundCloudClient,
    data: Mutex<Data>,
    engine: Mutex<Option<Arc<AudioEngine>>>,
    tx: crossbeam_channel::Sender<AppEvent>,
    eq: Arc<EqParams>,
    rt: tokio::runtime::Handle,
    network: tokio::sync::Semaphore,
    likes_cursors: Mutex<HashMap<(u64, usize), String>>,
}

fn find_track(d: &Data, id: u64) -> Option<&Track> {
    d.catalog.get(&id)
        .or_else(|| d.queue.iter().find(|t| t.id == id))
        .or_else(|| d.library.recent.iter().find(|t| t.id == id))
        .or_else(|| d.library.favorites.iter().find(|t| t.id == id))
        .or_else(|| d.library.playlists.iter().flat_map(|p| &p.tracks).find(|t| t.id == id))
}

fn build_play_queue(d: &Data, chosen: u64, wanted: &[u64]) -> Result<(Vec<Track>, usize), String> {
    let selected = find_track(d, chosen).cloned().ok_or("Bài hát không còn trong danh sách, hãy tải lại")?;
    if wanted.len() > 200 { return Err("Chọn tối đa 200 bài một lần".into()); }
    let mut seen = std::collections::HashSet::new();
    let mut queue: Vec<Track> = wanted.iter().filter(|id| seen.insert(**id))
        .filter_map(|id| find_track(d, *id).cloned()).collect();
    let index = if let Some(index) = queue.iter().position(|t| t.id == chosen) { index } else {
        if queue.len() == 200 { queue.pop(); }
        queue.push(selected);
        queue.len() - 1
    };
    Ok((queue, index))
}

fn public_track(t: &Track) -> Value {
    json!({"id":t.id,"title":t.title,"artist":t.artist,"duration_ms":t.duration_ms,
        "artwork_url":safe_art(t.artwork_url.as_deref()),"permalink_url":t.permalink_url,
        "is_go_plus":t.is_go_plus,"liked":t.liked})
}
fn public_tracks(rows: &[Track]) -> Vec<Value> {
    rows.iter().map(public_track).collect()
}
fn safe_art(raw: Option<&str>) -> Option<String> {
    let u = url::Url::parse(raw?).ok()?;
    (u.scheme() == "https"
        && u.host_str()
            .is_some_and(|h| h == "sndcdn.com" || h.ends_with(".sndcdn.com")))
    .then(|| u.to_string())
}
fn allowed(window: &tauri::Window, write: bool) -> Result<(), String> {
    crate::ensure_window_allowed(
        window.label(),
        if write {
            &["music"]
        } else {
            &["music", "main", "notch_*", "settings", "desktop_widgets*"]
        },
    )
}
fn read_json<T: serde::de::DeserializeOwned + Default>(path: PathBuf) -> T {
    std::fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn should_restart_on_toggle(ended: bool, snapshot: &PlaybackSnapshot) -> bool {
    ended || !snapshot.has_track
}

impl Music {
    fn get(app: tauri::AppHandle) -> Result<Arc<Self>, String> {
        if let Some(m) = MUSIC.get() {
            return Ok(m.clone());
        }
        let dir = crate::data_base_dir();
        let library: Library = read_json(dir.join("music_library.json"));
        let eq = Arc::new(EqParams::default());
        eq.set(library.eq_enabled, &library.eq_gains, true);
        let account = std::fs::read_to_string(dir.join("music_account.dat"))
            .ok()
            .and_then(|s| crate::dpapi_decrypt_text(&s).ok())
            .and_then(|s| serde_json::from_str::<Account>(&s).ok())
            .unwrap_or_default();
        let client = SoundCloudClient::new(account.token.clone(), None)?;
        let (tx, rx) = crossbeam_channel::unbounded();
        let m = Arc::new(Self {
            app,
            dir,
            client,
            data: Mutex::new(Data {
                library,
                account,
                catalog: HashMap::new(),
                queue: Vec::new(),
                index: None,
                generation: 0,
                auth_generation: 0,
                auth_busy: false,
                auth_cancel: Arc::new(AtomicBool::new(false)),
                loading: false,
                ended: false,
                error: String::new(),
                quality: String::new(),
                volume: 0.7,
                repeat: false,
            }),
            engine: Mutex::new(None),
            tx,
            eq,
            rt: tauri::async_runtime::handle().inner().clone(),
            network: tokio::sync::Semaphore::new(3),
            likes_cursors: Mutex::new(HashMap::new()),
        });
        if MUSIC.set(m.clone()).is_err() {
            return Ok(MUSIC.get().unwrap().clone());
        }
        let worker = m.clone();
        std::thread::Builder::new()
            .name("island-music-events".into())
            .spawn(move || {
                let (session, host, user) = {
                    let d = worker.data.lock().unwrap();
                    (
                        d.account.session.clone(),
                        d.account.host.clone(),
                        d.account.user.clone(),
                    )
                };
                worker.rt.block_on(async {
                    worker.client.set_oauth_api_host(host).await;
                    worker.client.set_oauth_session_id(session).await;
                    worker.client.set_user_id(user.map(|u| u.id)).await;
                });
                while let Ok(event) = rx.recv() {
                    worker.on_event(event);
                }
            })
            .map_err(|e| e.to_string())?;
        Ok(m)
    }
    fn engine(&self) -> Arc<AudioEngine> {
        let mut slot = self.engine.lock().unwrap();
        slot.get_or_insert_with(|| {
            let app_for_repaint = self.app.clone();
            Arc::new(AudioEngine::new(
                self.rt.clone(),
                self.dir.join("music_cache"),
                0.7,
                1.0,
                None,
                self.eq.clone(),
                self.tx.clone(),
                Arc::new(AtomicBool::new(false)),
                Arc::new(move || {
                    if let Some(m) = MUSIC.get() {
                        m.emit();
                    } else {
                        crate::emit_to_allowed_windows(
                            &app_for_repaint,
                            &["main", "notch_*", "desktop_widgets", "desktop_widgets_*"],
                            "island-media-updated",
                            json!({"internal":true}),
                        );
                    }
                }),
            ))
        })
        .clone()
    }
    fn save_library(&self, d: &Data) -> Result<(), String> {
        crate::atomic_write_file(
            &self.dir.join("music_library.json"),
            &serde_json::to_vec(&d.library).map_err(|e| e.to_string())?,
        )
    }
    fn commit_library(&self, d: &mut Data, previous: Library) -> Result<(), String> {
        if let Err(error) = self.save_library(d) {
            d.library = previous;
            return Err(error);
        }
        Ok(())
    }
    fn save_account(&self, d: &Data) -> Result<(), String> {
        let text = serde_json::to_string(&d.account).map_err(|e| e.to_string())?;
        let encrypted = crate::dpapi_encrypt_text(&text)?;
        crate::atomic_write_file(&self.dir.join("music_account.dat"), encrypted.as_bytes())
    }
    fn remember(&self, tracks: &[Track]) {
        let mut d = self.data.lock().unwrap();
        if d.catalog.len() + tracks.len() > 1000 {
            d.catalog.clear();
        }
        for t in tracks {
            d.catalog.insert(t.id, t.clone());
        }
    }
    fn snapshot(&self, full: bool) -> Value {
        self.snapshot_with_library(full, true)
    }

    // Heartbeats only need transport state. Do not serialize thousands of library
    // tracks (or clone artwork URLs) to refresh the playback position.
    fn snapshot_with_library(&self, full: bool, collections: bool) -> Value {
        let playback = self
            .engine
            .lock()
            .unwrap()
            .as_ref()
            .map(|e| e.snapshot())
            .unwrap_or_default();
        let d = self.data.lock().unwrap();
        let current = d.index.and_then(|i| d.queue.get(i));
        let mut state = json!({"current":current.map(public_track),"index":d.index,
            "playing":playback.is_playing,"position":playback.position_secs,"duration":playback.duration_secs,
            "loading":d.loading,"error":d.error,"quality":d.quality,"volume":d.volume,"repeat":d.repeat,
            "source":if d.library.prefer_island {"island"}else{"system"},"auth_busy":d.auth_busy,
            "user":d.account.user.as_ref().map(|u|json!({"id":u.id,"username":u.username,"is_go_plus":u.is_go_plus})),
            "eq_enabled":d.library.eq_enabled,"eq_gains":d.library.eq_gains});
        if collections {
            state["queue"] = json!(public_tracks(&d.queue));
            state["favorites"] = json!(public_tracks(&d.library.favorites));
        }
        if full {
            state["recent"] = json!(public_tracks(&d.library.recent));
            state["playlists"] = json!(
                d.library
                    .playlists
                    .iter()
                    .map(|p| json!({"id":p.id,"title":p.title,"tracks":public_tracks(&p.tracks)}))
                    .collect::<Vec<_>>()
            );
        }
        state
    }
    fn emit(&self) {
        // Only this view consumes the queue/library. Closed music windows should
        // cost neither JSON serialization nor delivery to every desktop WebView.
        if self.app.get_webview_window("music").is_some() {
            let _ = self.app.emit_to("music", "island-music-state", self.snapshot(false));
        }
        crate::emit_to_allowed_windows(
            &self.app,
            &["main", "notch_*", "desktop_widgets", "desktop_widgets_*"],
            "island-media-updated",
            json!({"internal":true}),
        );
    }
    fn play_index(&self, index: usize) -> Result<(), String> {
        let engine = self.engine();
        {
            let mut d = self.data.lock().unwrap();
            let track = d.queue.get(index).cloned().ok_or("Hàng đợi đã thay đổi")?;
            engine.set_volume(d.volume);
            d.generation = engine.play_track(
                self.client.clone(),
                PlayTrackRequest {
                    track_id: track.id,
                    duration_hint_ms: track.duration_ms,
                    prefer_hq: true,
                    cache_limit_mb: 128,
                },
            );
            d.index = Some(index);
            d.loading = true;
            d.ended = false;
            d.error.clear();
            d.quality.clear();
            d.library.prefer_island = true;
            d.library.recent.retain(|t| t.id != track.id);
            d.library.recent.insert(0, track);
            d.library.recent.truncate(100);
            if let Err(e) = self.save_library(&d) {
                d.error = format!("Nhạc vẫn phát nhưng chưa lưu lịch sử: {e}");
            }
        }
        crate::emit_to_allowed_windows(
            &self.app,
            &["main", "notch_*", "desktop_widgets", "desktop_widgets_*"],
            "island-music-source",
            json!({"source":"island"}),
        );
        self.emit();
        Ok(())
    }
    fn toggle(&self) -> Result<(), String> {
        let engine = self.engine.lock().unwrap().clone();
        let snapshot = engine.as_ref().map(|e| e.snapshot()).unwrap_or_default();
        let restart = {
            let d = self.data.lock().unwrap();
            if should_restart_on_toggle(d.ended, &snapshot) {
                d.index
            } else {
                None
            }
        };
        if let Some(index) = restart {
            self.play_index(index)?;
        } else if let Some(engine) = engine {
            if !engine.toggle_pause() && !snapshot.is_playing {
                if let Some(index) = self.data.lock().unwrap().index {
                    self.play_index(index)?;
                }
            }
        }
        Ok(())
    }
    fn step(&self, delta: isize) -> Result<(), String> {
        let target = {
            let mut d = self.data.lock().unwrap();
            let i = d.index.ok_or("Chưa có bài đang phát")?;
            if delta < 0 {
                i.saturating_sub(1)
            } else if i + 1 < d.queue.len() {
                i + 1
            } else if d.repeat {
                0
            } else {
                d.ended = true;
                drop(d);
                let eng = self.engine.lock().unwrap().clone();
                if let Some(e) = eng {
                    e.pause();
                }
                self.emit();
                return Ok(());
            }
        };
        self.play_index(target)
    }
    fn on_event(&self, event: AppEvent) {
        match event {
            AppEvent::AudioEnded => {
                let _ = self.step(1);
                return;
            }
            AppEvent::TrackBuffering {
                generation,
                buffering,
            } => {
                let mut d = self.data.lock().unwrap();
                if generation != d.generation {
                    return;
                }
                d.loading = buffering;
            }
            AppEvent::TrackLoadReady {
                generation,
                quality,
            } => {
                let mut d = self.data.lock().unwrap();
                if generation != d.generation {
                    return;
                }
                d.loading = false;
                d.quality = quality.badge().into();
            }
            AppEvent::TrackLoadFailed { generation, error } => {
                let mut d = self.data.lock().unwrap();
                if generation != d.generation {
                    return;
                }
                d.loading = false;
                d.error = error;
            }
            AppEvent::OAuthLoginUrlReady { flow_gen, .. } => {
                if self.data.lock().unwrap().auth_generation != flow_gen {
                    return;
                }
            }
            AppEvent::OAuthSessionCompleted {
                session_id,
                api_host,
                user,
                flow_gen,
            } => {
                let mut d = self.data.lock().unwrap();
                if d.auth_generation != flow_gen || !d.auth_busy {
                    return;
                }
                self.rt.block_on(async {
                    self.client.set_oauth_token(None).await;
                    self.client.set_oauth_api_host(Some(api_host.clone())).await;
                    self.client
                        .set_oauth_session_id(Some(session_id.clone()))
                        .await;
                    self.client.set_user_id(Some(user.id)).await;
                });
                d.account = Account {
                    token: None,
                    session: Some(session_id),
                    host: Some(api_host),
                    user: Some(user),
                };
                d.auth_busy = false;
                d.error.clear();
                if let Err(e) = self.save_account(&d) {
                    d.error = format!("Đã đăng nhập nhưng chưa lưu được phiên: {e}");
                }
            }
            AppEvent::AuthFailed(error) => {
                let mut d = self.data.lock().unwrap();
                if !d.auth_busy {
                    return;
                }
                d.auth_busy = false;
                d.error = error;
            }
            _ => return,
        }
        self.emit();
    }
}

#[tauri::command]
pub async fn music_state(
    window: tauri::Window,
    app: tauri::AppHandle,
    full: Option<bool>,
) -> Result<Value, String> {
    allowed(&window, false)?;
    let full = full.unwrap_or(true);
    Ok(Music::get(app)?.snapshot_with_library(full, full))
}

#[tauri::command]
pub async fn music_login(window: tauri::Window, app: tauri::AppHandle) -> Result<(), String> {
    allowed(&window, true)?;
    let m = Music::get(app)?;
    let (cancel, generation) = {
        let mut d = m.data.lock().unwrap();
        if d.auth_busy {
            return Err("Đang chờ đăng nhập. Hãy hoàn tất hoặc hủy phiên trước.".into());
        }
        d.auth_generation += 1;
        d.auth_busy = true;
        d.error.clear();
        d.auth_cancel = Arc::new(AtomicBool::new(false));
        (d.auth_cancel.clone(), d.auth_generation)
    };
    m.emit();
    let (auth_tx, auth_rx) = crossbeam_channel::unbounded();
    let forward = m.clone();
    std::thread::spawn(move || {
        while let Ok(event) = auth_rx.recv() {
            if forward.data.lock().unwrap().auth_generation == generation {
                let _ = forward.tx.send(event);
            }
        }
    });
    tauri::async_runtime::spawn(async move {
        crate::motly::api::oauth_login::run_browser_oauth_flow(
            m.client.http_client(),
            crate::motly::api::oauth_login::OAuthLoginMode::MotlyOnly,
            cancel,
            generation,
            auth_tx,
            Arc::new(|| {}),
        )
        .await;
    });
    Ok(())
}

#[tauri::command]
pub async fn music_disconnect(window: tauri::Window, app: tauri::AppHandle) -> Result<(), String> {
    allowed(&window, true)?;
    let m = Music::get(app)?;
    let (session, host) = {
        let mut d = m.data.lock().unwrap();
        d.auth_cancel.store(true, Ordering::Release);
        d.auth_generation += 1;
        d.auth_busy = false;
        let previous = (d.account.session.clone(), d.account.host.clone());
        d.account = Account::default();
        m.save_account(&d)?;
        previous
    };
    if let Some(session) = session {
        SoundCloudClient::logout_remote_session(m.client.http_client(), session, host).await;
    }
    m.client.set_oauth_session_id(None).await;
    m.client.set_oauth_token(None).await;
    m.client.set_user_id(None).await;
    let eng = m.engine.lock().unwrap().clone();
    if let Some(e) = eng {
        e.stop();
    }
    {
        let mut d = m.data.lock().unwrap();
        d.loading = false;
        d.error.clear();
    }
    m.emit();
    Ok(())
}

#[tauri::command]
pub async fn music_catalog(
    window: tauri::Window,
    app: tauri::AppHandle,
    section: String,
    query: Option<String>,
    offset: Option<usize>,
    playlist_id: Option<u64>,
) -> Result<Value, String> {
    allowed(&window, true)?;
    let m = Music::get(app)?;
    let _permit = m
        .network
        .try_acquire()
        .map_err(|_| "Đang tải nhiều yêu cầu. Hãy đợi một chút rồi thử lại.")?;
    let user_id = m.data.lock().unwrap().account.user.as_ref().map(|u| u.id);
    let previous_session = m.data.lock().unwrap().account.session.clone();
    let result:Result<Value,String> = async { match section.as_str(){
        "discover"=>{
            let mood = query.as_deref().unwrap_or("lofi chill");
            let mood = match mood { "lofi chill" | "vietnam indie" | "chill electronic" | "piano ambient" => mood, _ => "lofi chill" };
            let (tracks, _) = m.client.search_tracks(mood,24,0).await?;
            m.remember(&tracks);
            Ok(json!({"tracks":public_tracks(&tracks),"has_more":false,"editorial":true}))
        },
        "search"=>{
            let query=query.unwrap_or_default();if query.trim().len()>512{return Err("Từ khóa quá dài".into());}
            let (tracks,more)=m.client.search_tracks(query.trim(),30,offset.unwrap_or(0).min(3000)).await?;
            m.remember(&tracks);Ok(json!({"tracks":public_tracks(&tracks),"has_more":more}))
        },
        "likes"=>{
            let id=user_id.ok_or("Đăng nhập SoundCloud để xem bài yêu thích")?;
            let offset=offset.unwrap_or(0);
            let cursor=if offset==0 { None } else { Some(m.likes_cursors.lock().unwrap().get(&(id,offset)).cloned().ok_or("Danh sách đã thay đổi, hãy tải lại từ đầu")?) };
            let (tracks,next)=m.client.fetch_likes(id,cursor.as_deref()).await?;
            {
                let mut cursors=m.likes_cursors.lock().unwrap();
                if offset==0 { cursors.retain(|(user,_),_|*user!=id); }
                if cursors.len()>100 { cursors.clear(); }
                if let Some(ref href)=next { if !tracks.is_empty() { cursors.insert((id,offset+tracks.len()),href.clone()); } }
            }
            m.remember(&tracks);Ok(json!({"tracks":public_tracks(&tracks),"has_more":next.is_some()&&!tracks.is_empty()}))
        },
        "playlists"=>{
            let id=user_id.ok_or("Đăng nhập SoundCloud để xem playlist")?;
            let playlists=m.client.fetch_playlists(id).await?;
            for p in &playlists{m.remember(&p.tracks);}
            Ok(json!({"playlists":playlists.iter().map(|p|json!({"id":p.id,"title":p.title,"creator":p.creator,"track_count":p.track_count,"artwork_url":safe_art(p.artwork_url.as_deref())})).collect::<Vec<_>>()}))
        },
        "playlist"=>{let tracks=m.client.fetch_playlist_tracks(playlist_id.ok_or("Thiếu playlist")?).await?;m.remember(&tracks);Ok(json!({"tracks":public_tracks(&tracks)}))},
        "resolve"=>{
            let raw=query.unwrap_or_default();let u=url::Url::parse(raw.trim()).map_err(|_|"Link SoundCloud không hợp lệ")?;
            if u.scheme()!="https"||u.host_str()!=Some("soundcloud.com"){return Err("Hãy dán link https://soundcloud.com/nghe-si/bai-hat".into());}
            let target=format!("{}/resolve?url={}",crate::motly::api::SC_API_V2,urlencoding::encode(u.as_str()));
            let value:Value=m.client.api_request_json(reqwest::Method::GET,&target).await?;
            if value["kind"]=="playlist"{let id=value["id"].as_u64().ok_or("Playlist thiếu ID")?;let tracks=m.client.fetch_playlist_tracks(id).await?;m.remember(&tracks);return Ok(json!({"tracks":public_tracks(&tracks)}));}
            // Search returns the canonical public DTO and handles artist/title normalization upstream.
            let id=value["id"].as_u64().ok_or("Link này không phải bài hát hoặc playlist")?;
            let dto:crate::motly::api::catalog::RawTrackDto=serde_json::from_value(value).map_err(|e|e.to_string())?;
            let track=crate::motly::api::catalog::map_raw_track(dto,false).ok_or("Không đọc được bài hát")?;
            debug_assert_eq!(track.id,id);m.remember(std::slice::from_ref(&track));Ok(json!({"tracks":[public_track(&track)]}))
        },
        _=>Err("Mục nhạc không hợp lệ".into())
    } }.await;
    if result
        .as_ref()
        .err()
        .is_some_and(|e| e.contains("401") || e.to_lowercase().contains("session expired"))
    {
        let invalidate = {
            let mut d = m.data.lock().unwrap();
            if previous_session.is_some() && d.account.session == previous_session {
                d.account = Account::default();
                d.error =
                    "Phiên SoundCloud đã hết hạn. Hãy đăng nhập lại; hàng đợi vẫn được giữ.".into();
                let _ = m.save_account(&d);
                true
            } else {
                false
            }
        };
        if invalidate {
            m.client.set_oauth_session_id(None).await;
            m.client.set_user_id(None).await;
            m.emit();
        }
    }
    result
}

#[tauri::command]
pub async fn music_action(
    window: tauri::Window,
    app: tauri::AppHandle,
    action: String,
    track_id: Option<u64>,
    ids: Option<Vec<u64>>,
    value: Option<f64>,
    name: Option<String>,
) -> Result<Value, String> {
    allowed(&window, false)?;
    let m = Music::get(app)?;
    if !["play_pause", "prev", "next", "seek", "source"].contains(&action.as_str()) {
        allowed(&window, true)?;
    }
    // Catalog pages are bounded in memory. A still-visible song can outlive
    // that cache, so recover its canonical metadata before applying the action.
    if ["play", "enqueue", "play_next", "favorite", "add_playlist"].contains(&action.as_str()) {
        if let Some(id) = track_id {
            let missing = find_track(&m.data.lock().unwrap(), id).is_none();
            if missing {
                let _permit = m.network.try_acquire()
                    .map_err(|_| "Đang tải nhạc, hãy đợi một chút rồi thử lại")?;
                let target = format!("{}/tracks/{}?access=playable,preview,blocked", crate::motly::api::SC_API_V2, id);
                let dto: crate::motly::api::catalog::RawTrackDto = m.client.api_request_json(reqwest::Method::GET, &target).await?;
                let track = crate::motly::api::catalog::map_raw_track(dto, false).ok_or("Bài hát không còn khả dụng")?;
                m.remember(std::slice::from_ref(&track));
            }
        }
    }
    match action.as_str() {
        "play" | "enqueue" | "play_next" => {
            let mut d = m.data.lock().unwrap();
            let resolve = |id: &u64| {
                d.catalog
                    .get(id)
                    .or_else(|| d.queue.iter().find(|t| t.id == *id))
                    .or_else(|| d.library.recent.iter().find(|t| t.id == *id))
                    .or_else(|| d.library.favorites.iter().find(|t| t.id == *id))
                    .or_else(|| {
                        d.library
                            .playlists
                            .iter()
                            .flat_map(|p| &p.tracks)
                            .find(|t| t.id == *id)
                    })
                    .cloned()
                    .ok_or_else(|| "Bài hát không còn trong danh sách, hãy tìm lại".to_string())
            };
            if action != "play" {
                let track = resolve(&track_id.ok_or("Thiếu bài hát")?)?;
                if d.queue.len() >= 200 {
                    return Err("Hàng đợi tối đa 200 bài".into());
                }
                if action == "play_next" {
                    let position = d.index.map(|i| i + 1).unwrap_or(0).min(d.queue.len());
                    d.queue.insert(position, track);
                } else {
                    d.queue.push(track);
                }
                drop(d);
            } else {
                let chosen = track_id.ok_or("Thiếu bài hát")?;
                let wanted = ids.unwrap_or_else(|| vec![chosen]);
                if wanted.len() > 200 {
                    return Err("Chọn tối đa 200 bài một lần".into());
                }
                let (queue, index) = build_play_queue(&d, chosen, &wanted)?;
                d.queue = queue;
                drop(d);
                m.play_index(index)?;
            }
        }
        "play_index" => {
            let n = value.ok_or("Thiếu vị trí")?;
            if !n.is_finite() || n < 0.0 {
                return Err("Vị trí không hợp lệ".into());
            }
            m.play_index(n as usize)?;
        }
        "play_pause" => m.toggle()?,
        "prev" => m.step(-1)?,
        "next" => m.step(1)?,
        "seek" => {
            let p = value.ok_or("Thiếu vị trí tua")?;
            if !p.is_finite() || p < 0.0 {
                return Err("Vị trí tua không hợp lệ".into());
            }
            let eng = m.engine.lock().unwrap().clone();
            if let Some(e) = eng {
                e.seek_async(m.client.clone(), p);
            }
        }
        "volume" => {
            let v = value
                .filter(|v| v.is_finite())
                .ok_or("Âm lượng không hợp lệ")?
                .clamp(0.0, 1.0) as f32;
            m.data.lock().unwrap().volume = v;
            let eng = m.engine.lock().unwrap().clone();
            if let Some(e) = eng {
                e.set_volume(v);
            }
        }
        "repeat" => {
            let mut d = m.data.lock().unwrap();
            d.repeat = !d.repeat;
        }
        "source" => {
            let src = name.unwrap_or_default();
            if src != "island" && src != "system" {
                return Err("Nguồn nhạc không hợp lệ".into());
            }
            let mut d = m.data.lock().unwrap();
            let previous = d.library.clone();
            d.library.prefer_island = src == "island";
            m.commit_library(&mut d, previous)?;
        }
        "favorite" => {
            let id = track_id.ok_or("Thiếu bài hát")?;
            let mut d = m.data.lock().unwrap();
            let previous = d.library.clone();
            if d.library.favorites.iter().any(|t| t.id == id) {
                d.library.favorites.retain(|t| t.id != id);
            } else {
                let t = find_track(&d, id).cloned()
                    .ok_or("Không tìm thấy bài hát")?;
                if d.library.favorites.len() >= 500 {
                    return Err("Yêu thích tối đa 500 bài".into());
                }
                d.library.favorites.push(t);
            }
            m.commit_library(&mut d, previous)?;
        }
        "new_playlist" => {
            let title = name
                .unwrap_or_default()
                .trim()
                .chars()
                .take(80)
                .collect::<String>();
            if title.is_empty() {
                return Err("Hãy đặt tên playlist".into());
            }
            let mut d = m.data.lock().unwrap();
            let previous = d.library.clone();
            if d.library.playlists.len() >= 30 {
                return Err("Tối đa 30 playlist trên Island".into());
            }
            d.library.playlists.push(LocalPlaylist {
                id: crate::base64url_no_pad(&crate::csprng_bytes(12)?),
                title,
                tracks: vec![],
            });
            m.commit_library(&mut d, previous)?;
        }
        "add_playlist" => {
            let id = track_id.ok_or("Thiếu bài hát")?;
            let mut d = m.data.lock().unwrap();
            let previous = d.library.clone();
            let t = d
                .catalog
                .get(&id)
                .or_else(|| d.queue.iter().find(|t| t.id == id))
                .or_else(|| d.library.recent.iter().find(|t| t.id == id))
                .or_else(|| d.library.favorites.iter().find(|t| t.id == id))
                .cloned()
                .ok_or("Không tìm thấy bài hát")?;
            let p = d
                .library
                .playlists
                .iter_mut()
                .find(|p| Some(&p.id) == name.as_ref())
                .ok_or("Playlist không còn tồn tại")?;
            if !p.tracks.iter().any(|t| t.id == id) {
                if p.tracks.len() >= 200 {
                    return Err("Playlist tối đa 200 bài".into());
                }
                p.tracks.push(t);
            }
            m.commit_library(&mut d, previous)?;
        }
        "remove_queue" => {
            let index = value
                .filter(|v| v.is_finite() && *v >= 0.0)
                .ok_or("Thiếu vị trí")? as usize;
            let mut d = m.data.lock().unwrap();
            if index >= d.queue.len() {
                return Err("Hàng đợi đã thay đổi".into());
            }
            if d.index == Some(index) {
                return Err("Hãy chuyển bài trước khi xóa bài đang phát".into());
            }
            d.queue.remove(index);
            if let Some(cur) = d.index {
                if index < cur {
                    d.index = Some(cur - 1);
                }
            }
        }
        "clear_cache" => {
            let eng = m.engine.lock().unwrap().clone();
            if let Some(e) = eng {
                e.clear_cache()?;
            }
        }
        _ => return Err("Thao tác nhạc không hợp lệ".into()),
    }
    if action == "source" {
        crate::emit_to_allowed_windows(
            &m.app,
            &["main", "notch_*", "desktop_widgets", "desktop_widgets_*"],
            "island-music-source",
            json!({"source":m.snapshot(false)["source"]}),
        );
    }
    m.emit();
    Ok(m.snapshot(true))
}

#[tauri::command]
pub async fn music_like_soundcloud(
    window: tauri::Window,
    app: tauri::AppHandle,
    track_id: u64,
    liked: bool,
) -> Result<(), String> {
    allowed(&window, true)?;
    let m = Music::get(app)?;
    let user = m
        .data
        .lock()
        .unwrap()
        .account
        .user
        .as_ref()
        .map(|u| u.id)
        .ok_or("Cần đăng nhập SoundCloud")?;
    m.client.set_track_liked(user, track_id, liked).await
}

pub fn internal_media(known: Option<&str>, include_thumb: bool) -> Option<crate::MediaInfo> {
    let m = MUSIC.get()?;
    let playback = m
        .engine
        .lock()
        .ok()?
        .as_ref()
        .map(|e| e.snapshot())
        .unwrap_or_default();
    let d = m.data.lock().ok()?;
    if !d.library.prefer_island {
        return None;
    }
    let Some(t) = d.index.and_then(|i| d.queue.get(i)) else {
        return Some(crate::MediaInfo::default());
    };
    let thumb = if include_thumb && known != Some(format!("{}|{}", t.title, t.artist).as_str()) {
        safe_art(t.artwork_url.as_deref()).unwrap_or_default()
    } else {
        String::new()
    };
    Some(crate::MediaInfo {
        has_session: true,
        playing: playback.is_playing,
        title: t.title.clone(),
        artist: t.artist.clone(),
        album: String::new(),
        source_app: "Island Music".into(),
        position_secs: playback.position_secs,
        duration_secs: if playback.duration_secs > 0.0 {
            playback.duration_secs
        } else {
            t.duration_ms as f64 / 1000.0
        },
        thumbnail_b64: thumb,
        ..Default::default()
    })
}
pub fn transport(action: &str, value: Option<f64>) -> Option<Result<bool, String>> {
    let m = MUSIC.get()?;
    if !m.data.lock().ok()?.library.prefer_island {
        return None;
    }
    let result = match action {
        "next" => m.step(1),
        "prev" => m.step(-1),
        "play_pause" => m.toggle(),
        "seek" => {
            if let Some(v) = value.filter(|v| v.is_finite() && *v >= 0.0) {
                let eng = m.engine.lock().unwrap().clone();
                if let Some(e) = eng {
                    e.seek_async(m.client.clone(), v);
                }
            }
            Ok(())
        }
        _ => Err("Lệnh nhạc không hợp lệ".into()),
    };
    m.emit();
    Some(result.map(|_| true))
}

#[tauri::command]
pub async fn open_music_window(
    window: tauri::Window,
    app_handle: tauri::AppHandle,
) -> Result<(), String> {
    crate::ensure_window_allowed(window.label(), &["main", "notch_*", "settings"])?;
    if let Some(w) = app_handle.get_webview_window("music") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        return Ok(());
    }
    let w = tauri::WebviewWindowBuilder::new(
        &app_handle,
        "music",
        tauri::WebviewUrl::App("music.html".into()),
    )
    .title("Âm nhạc · Island")
    .inner_size(1120.0, 740.0)
    .min_inner_size(800.0, 580.0)
    .decorations(false)
    .resizable(true)
    .center()
    .build()
    .map_err(|e| e.to_string())?;
    crate::apply_dark_robot_icon(&w);
    crate::apply_webview_low_memory(&w);
    Ok(())
}

pub fn shutdown_music() {
    if let Some(m) = MUSIC.get() {
        if let Ok(mut d) = m.data.lock() {
            d.auth_cancel.store(true, Ordering::Release);
            d.auth_busy = false;
        }
        let eng = m.engine.lock().ok().and_then(|g| g.clone());
        if let Some(e) = eng {
            e.shutdown_audio();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn queue_track(id: u64) -> Track {
        serde_json::from_value(json!({"id":id,"urn":format!("soundcloud:tracks:{id}"),"title":format!("Track {id}"),"artist":"Test","duration_ms":8000,"artwork_url":null,"permalink_url":null,"is_go_plus":false,"liked":false})).unwrap()
    }
    #[test]
    fn play_selection_beyond_first_200_and_stale_queue_entries() {
        let mut d=Data::default();
        d.library.favorites=(1..=500).map(queue_track).collect();
        let (queue,index)=build_play_queue(&d,450,&(1..=200).collect::<Vec<_>>()).unwrap();
        assert_eq!(queue.len(),200); assert_eq!(queue[index].id,450);
        let (queue,index)=build_play_queue(&d,450,&[9999,1,1,450]).unwrap();
        assert_eq!(queue.iter().map(|t|t.id).collect::<Vec<_>>(),vec![1,450]); assert_eq!(index,1);
        assert!(build_play_queue(&d,9999,&[1,2]).is_err());
        assert!(build_play_queue(&d,1,&(1..=201).collect::<Vec<_>>()).is_err());
    }
    #[test]
    fn playlist_only_tracks_support_play_and_favorite_resolution() {
        let mut d=Data::default();
        d.library.playlists.push(LocalPlaylist{id:"local".into(),title:"Test".into(),tracks:vec![queue_track(7)]});
        assert_eq!(find_track(&d,7).unwrap().id,7);
        let (queue,index)=build_play_queue(&d,7,&[]).unwrap();
        assert_eq!(queue[index].id,7);
    }
    #[test]
    fn public_track_serialization_excludes_private_authorization() {
        let raw=json!({"id":1,"urn":"soundcloud:tracks:1","title":"Test","artist":"Artist","duration_ms":8000,"artwork_url":null,"permalink_url":"https://soundcloud.com/artist/track","track_authorization":"private-session-sentinel","is_go_plus":false,"liked":false});
        let track:Track=serde_json::from_value(raw).unwrap();
        let public=public_track(&track).to_string();
        assert!(!public.contains("private-session-sentinel"));assert!(!public.contains("track_authorization"));
        assert!(public.contains("Artist"));
    }
    #[test]
    #[ignore = "Streams one public SoundCloud track briefly with output volume zero"]
    fn live_public_soundcloud_stream_muted() {
        use std::time::{Duration, Instant};
        let rt = tokio::runtime::Runtime::new().unwrap();
        let _enter = rt.enter();
        let client = SoundCloudClient::new(None, None).unwrap();
        let (tracks, _) = rt
            .block_on(client.search_tracks("lofi chill", 3, 0))
            .unwrap();
        let track = tracks
            .into_iter()
            .find(|t| !t.is_go_plus)
            .expect("Need a public non-Go+ test track");
        let temp = std::env::temp_dir().join(format!("island_music_public_{}", std::process::id()));
        let (tx, rx) = crossbeam_channel::unbounded();
        let engine = AudioEngine::new(
            rt.handle().clone(),
            temp.clone(),
            0.0,
            1.0,
            None,
            Arc::new(EqParams::default()),
            tx,
            Arc::new(AtomicBool::new(false)),
            Arc::new(|| {}),
        );
        engine.play_track(
            client,
            PlayTrackRequest {
                track_id: track.id,
                duration_hint_ms: track.duration_ms,
                prefer_hq: false,
                cache_limit_mb: 16,
            },
        );
        let deadline = Instant::now() + Duration::from_secs(25);
        let mut quality = String::new();
        while Instant::now() < deadline {
            while let Ok(event) = rx.try_recv() {
                match event {
                    AppEvent::TrackLoadFailed { error, .. } => panic!("{error}"),
                    AppEvent::TrackLoadReady { quality: q, .. } => quality = q.badge().into(),
                    _ => {}
                }
            }
            if engine.snapshot().is_playing && engine.snapshot().position_secs > 0.3 {
                break;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
        let snapshot = engine.snapshot();
        engine.pause();
        engine.stop();
        assert!(snapshot.is_playing, "Public streaming did not start");
        assert!(snapshot.position_secs > 0.0);
        println!(
            "LIVE_PUBLIC_STREAM track_id={} position={:.2} duration={:.2} quality={} muted=true",
            track.id, snapshot.position_secs, snapshot.duration_secs, quality
        );
        std::thread::sleep(Duration::from_millis(300));
        let _ = std::fs::remove_dir_all(temp);
    }
    #[test]
    #[ignore = "Reads the public SoundCloud search API; requires internet but no account"]
    fn live_public_soundcloud_search() {
        let rt = tokio::runtime::Runtime::new().unwrap();
        let (tracks, more) = rt
            .block_on(async {
                let client = SoundCloudClient::new(None, None).unwrap();
                client.search_tracks("lofi", 3, 0).await
            })
            .expect("Public SoundCloud search must return tracks");
        assert!(!tracks.is_empty());
        println!(
            "LIVE_PUBLIC_SEARCH tracks={} has_more={}",
            tracks.len(),
            more
        );
        for t in tracks {
            assert!(!t.title.is_empty());
            assert!(t.id > 0);
        }
    }
    #[test]
    #[ignore = "Initializes a real audio output and plays a silent cached MP3 with volume zero"]
    fn live_cached_audio_play_pause_seek_without_network() {
        use std::time::{Duration, Instant};
        let fixture = std::env::var("ISLAND_TEST_MP3")
            .ok()
            .filter(|s| !s.trim().is_empty())
            .map(PathBuf::from)
            .unwrap_or_else(|| {
                PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/silent-test.mp3")
            });
        assert!(fixture.is_file(), "Set ISLAND_TEST_MP3 or provide src-tauri/tests/fixtures/silent-test.mp3");
        let temp = std::env::temp_dir().join(format!("island_music_native_{}", std::process::id()));
        let cache = crate::motly::audio::cache::AudioCache::new(temp.clone());
        std::fs::copy(&fixture, cache.track_path(77)).unwrap();
        let rt = tokio::runtime::Runtime::new().unwrap();
        let _enter = rt.enter();
        let client = SoundCloudClient::new(None, None).unwrap();
        let (tx, rx) = crossbeam_channel::unbounded();
        let engine = AudioEngine::new(
            rt.handle().clone(),
            temp.clone(),
            0.0,
            1.0,
            None,
            Arc::new(EqParams::default()),
            tx,
            Arc::new(AtomicBool::new(false)),
            Arc::new(|| {}),
        );
        engine.play_track(
            client.clone(),
            PlayTrackRequest {
                track_id: 77,
                duration_hint_ms: 8000,
                prefer_hq: false,
                cache_limit_mb: 16,
            },
        );
        let deadline = Instant::now() + Duration::from_secs(8);
        while Instant::now() < deadline {
            if let Ok(AppEvent::TrackLoadFailed { error, .. }) = rx.try_recv() {
                panic!("{error}");
            }
            if engine.snapshot().is_playing && engine.snapshot().position_secs > 0.2 {
                break;
            }
            std::thread::sleep(Duration::from_millis(50));
        }
        let before = engine.snapshot();
        assert!(before.is_playing);
        assert!(before.position_secs > 0.0);
        assert!(before.duration_secs > 7.0);
        engine.pause();
        std::thread::sleep(Duration::from_millis(100));
        assert!(!engine.snapshot().is_playing);
        engine.seek_async(client, 2.0);
        std::thread::sleep(Duration::from_millis(600));
        engine.play();
        std::thread::sleep(Duration::from_millis(600));
        let after = engine.snapshot();
        assert!(after.is_playing);
        assert!(after.position_secs >= 2.0);
        engine.stop();
        assert!(!engine.snapshot().has_track);
        println!(
            "LIVE_NATIVE_AUDIO duration={:.2} seek_position={:.2} volume=0 cache_only=true",
            before.duration_secs, after.position_secs
        );
        let _ = std::fs::remove_dir_all(temp);
    }
    #[test]
    fn artwork_and_public_metadata_do_not_expose_auth() {
        assert!(safe_art(Some("https://i1.sndcdn.com/art.jpg")).is_some());
        for u in [
            "http://i1.sndcdn.com/a",
            "https://evil.example/a",
            "https://i1.sndcdn.com.evil.test/a",
            "file:///C:/secret",
        ] {
            assert!(safe_art(Some(u)).is_none());
        }
    }

    #[test]
    fn toggle_resumes_from_paused_suspended_without_restarting_zero() {
        assert!(!should_restart_on_toggle(
            false,
            &PlaybackSnapshot {
                has_track: true,
                is_playing: false,
                position_secs: 42.0,
                duration_secs: 180.0,
            }
        ));
        assert!(should_restart_on_toggle(
            true,
            &PlaybackSnapshot {
                has_track: true,
                is_playing: false,
                position_secs: 42.0,
                duration_secs: 180.0,
            }
        ));
        assert!(should_restart_on_toggle(
            false,
            &PlaybackSnapshot {
                has_track: false,
                is_playing: false,
                position_secs: 0.0,
                duration_secs: 0.0,
            }
        ));
    }
}

#[tauri::command]
pub async fn music_open_track(window: tauri::Window, url: String) -> Result<(), String> {
    allowed(&window, true)?;
    let parsed = url::Url::parse(&url).map_err(|_| "Link không hợp lệ")?;
    if parsed.scheme() != "https" || parsed.host_str() != Some("soundcloud.com") {
        return Err("Chỉ mở link SoundCloud".into());
    }
    webbrowser::open(parsed.as_str()).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub async fn music_set_eq(
    window: tauri::Window,
    app: tauri::AppHandle,
    enabled: bool,
    gains: Vec<f32>,
) -> Result<Value, String> {
    allowed(&window, true)?;
    if gains.len() != 10 || gains.iter().any(|n| !n.is_finite() || n.abs() > 12.0) {
        return Err("EQ cần 10 dải trong khoảng -12 đến +12 dB".into());
    }
    let m = Music::get(app)?;
    let mut bands = [0.0; 10];
    bands.copy_from_slice(&gains);
    {
        let mut d = m.data.lock().unwrap();
        let previous = d.library.clone();
        d.library.eq_enabled = enabled;
        d.library.eq_gains = bands;
        m.commit_library(&mut d, previous)?;
    }
    m.eq.set(enabled, &bands, true);
    m.emit();
    Ok(m.snapshot(true))
}
