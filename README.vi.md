<div align="center">

<img src="src/icon.png" width="108" height="108" alt="Island Logo" />

# Island

**Hệ sinh thái Dynamic Island, Trình phát nhạc, Desktop Widgets & Shell bản địa cho Windows 10 / 11**

[![Phiên bản](https://img.shields.io/badge/phi%C3%AAn%20b%E1%BA%A3n-1.3.1-0a84ff?style=for-the-badge)](https://github.com/ThanhDuy-Dev2006/Island/releases/tag/v1.3.1)
[![Nền tảng](https://img.shields.io/badge/Windows-10%20%2F%2011%20x64-0078d4?style=for-the-badge&logo=windows)](https://github.com/ThanhDuy-Dev2006/Island)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-ffc131?style=for-the-badge&logo=tauri&logoColor=111)](https://v2.tauri.app/)
[![Nhân bản địa](https://img.shields.io/badge/Rust%20%2B%20C%2B%2B-Win32%20%2F%20D3D11%20%2F%20WASAPI-dea584?style=for-the-badge&logo=rust&logoColor=111)](#ki%E1%BA%BFn-tr%C3%BAc-h%E1%BB%87-th%E1%BB%91ng)
[![IPC](https://img.shields.io/badge/L%E1%BB%87nh%20IPC-126%20B%E1%BA%A3n%20%C4%91%E1%BB%8Ba-10b981?style=for-the-badge)](#ki%E1%BA%BFn-tr%C3%BAc-h%E1%BB%87-th%E1%BB%91ng)
[![Giấy phép](https://img.shields.io/badge/Gi%E1%BA%A5y%20ph%C3%A9p-GPL--3.0--only-6366f1?style=for-the-badge)](LICENSE)

<p>
  <a href="README.md">English</a> &nbsp;·&nbsp; <strong>Tiếng Việt</strong>
</p>

<p>
  <a href="#t%E1%BA%A3i-v%E1%BB%81-nhanh">Tải về nhanh</a> ·
  <a href="#c%C3%B3-g%C3%AC-m%E1%BB%9Bi-%E1%BB%9F-v131">Điểm mới v1.3.1</a> ·
  <a href="#v%C3%AC-sao-ch%E1%BB%8Dn-island">Vì sao chọn Island?</a> ·
  <a href="#h%E1%BB%87-sinh-th%C3%A1i-t%C3%ADnh-n%C4%83ng">Tính năng</a> ·
  <a href="#ki%E1%BA%BFn-tr%C3%BAc-h%E1%BB%87-th%E1%BB%91ng">Kiến trúc</a> ·
  <a href="#ph%C3%ADm-t%E1%BA%AFt-nhanh">Phím tắt</a> ·
  <a href="#bi%C3%AAn-d%E1%BB%8Bch-t%E1%BB%AB-m%C3%A3-ngu%E1%BB%93n">Biên dịch</a> ·
  <a href="#b%E1%BA%A3o-m%E1%BA%ADt--quy%E1%BB%81n-ri%C3%AAng-t%C6%B0">Bảo mật</a> ·
  <a href="#tham-kh%E1%BA%A3o--ghi-c%C3%B4ng">Tham khảo</a>
</p>

</div>

---

## Tải về nhanh

Trải nghiệm **Island v1.3.1** trên **Windows 10 / 11 (x64)** ngay lập tức mà không cần tự biên dịch mã nguồn:

| Gói phát hành | Liên kết tải 1-click | Mô tả |
| :--- | :--- | :--- |
| **Bộ cài đặt Windows x64 (Khuyên dùng)** | [**Island_1.3.1_x64-setup.exe**](https://github.com/ThanhDuy-Dev2006/Island/releases/latest/download/Island_1.3.1_x64-setup.exe) | Trình cài đặt NSIS có lối tắt Start Menu, gỡ cài đặt sạch, sửa tự khởi động Windows & kèm DLL Kính Taskbar |
| **Bản chạy ngay Portable (Không cần cài)** | [**island.exe**](https://github.com/ThanhDuy-Dev2006/Island/releases/latest/download/island.exe) | Mở và sử dụng ngay ở bất kỳ thư mục nào (lưu cấu hình cạnh tệp hoặc trong `%APPDATA%\Island`) |

- Xem chi tiết phát hành & mã kiểm tra SHA-256: [GitHub Releases (`v1.3.1`)](https://github.com/ThanhDuy-Dev2006/Island/releases/tag/v1.3.1)

> [!NOTE]
> Bản dựng mã nguồn mở chưa ký chứng chỉ số Authenticode. Nếu Windows SmartScreen hiện cảnh báo ở lần mở đầu tiên, hãy chọn **More info → Run anyway**.

---

## Có gì mới ở v1.3.1

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Tai thỏ SVG uốn cong & Chuyển động mượt</strong><br/>
      Vỏ tai thỏ SVG đường cong chữ S liên tục kèm viền sáng tím dịu, chế độ viên thuốc nổi <code>999px</code>, bộ điều khiển đóng/mở đảo chiều tức thì (mở <code>340ms</code> / đóng <code>270ms</code> / hover <code>150ms</code>) và 100% biểu tượng SVG đơn sắc sắc nét (0 emoji cũ).
    </td>
    <td width="50%" valign="top">
      <strong>Giao diện Âm nhạc &amp; 12 trang Cài đặt mới</strong><br/>
      Phong cách biên tập nền than / san hô đồng bộ giữa <strong>Island Music</strong> (hero 3 ảnh bìa thật, hàng đề xuất có hàng đợi độc lập, Equalizer 10 dải, cache đĩa 128 MB, chuyển nguồn điều khiển) và toàn bộ 12 trang Cài đặt (<code>unified-ui.css</code> &amp; <code>settings-design.css</code>).
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Kính Taskbar Windows bản địa</strong><br/>
      Thư viện C++/WinRT x64 (<code>island-taskbar-tap.dll</code>) mang lại 4 hiệu ứng kính thật (<code>Mặc định</code>, <code>Phủ màu</code>, <code>Kính mờ</code>, <code>Kính tối</code>) cho Windows 10 & Windows 11 (22621–26300), giữ kính ổn định khi mở tab/phóng to và tự khôi phục an toàn khi thoát.
    </td>
    <td width="50%" valign="top">
      <strong>9 Bộ sưu tập Widget, Chỉnh hàng loạt &amp; Lời bài hát</strong><br/>
      <strong>13 lựa chọn Desktop</strong> trong Cài đặt (4 chủ đề trọn bộ + <strong>9 bộ chỉ widget / 50 thành phần</strong> giữ nguyên hình nền), căn chỉnh chống cắt &amp; chống đè ở <code>1920×1080</code> / <code>1366×768</code> / <code>1280×720</code>, <strong>chọn nhiều widget để đổi cỡ S/M/L &amp; màu hàng loạt</strong> có rollback, khóa lớp <code>HWND_BOTTOM</code> và chuyển tiếp lời bài hát thời gian thực.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Gia cố Bảo mật toàn diện & DPAPI</strong><br/>
      Bật CSP nghiêm ngặt (loại bỏ hoàn toàn <code>eval</code>/<code>Function</code> động), phân quyền tường minh 11 cửa sổ, xác thực caller từng lệnh IPC, PKCE <code>S256</code> + mã hóa Windows DPAPI, ghi tệp nguyên tử có rollback và sao lưu/khôi phục 1 tệp JSON.
    </td>
    <td width="50%" valign="top">
      <strong>Tối ưu CPU / RAM / GPU sâu</strong><br/>
      Dùng chung bộ giải mã video đa màn, hook sự kiện Win32/COM không polling thừa, tự tạm dừng khi vào Game/Fullscreen, WASAPI capture theo nhu cầu, hạ mức RAM WebView2, 0 cảnh báo Rust và thoát app an toàn trong <code>&lt;50 ms</code>.
    </td>
  </tr>
</table>

---

## Vì sao chọn Island?

**Island** nâng cấp cạnh trên màn hình và không gian làm việc Windows thành trung tâm điều khiển tinh gọn, mượt mà, kết hợp **Tauri v2**, **Rust (Win32 / COM / WASAPI / WinRT / D3D11 / Media Foundation)**, **DLL C++/WinRT tích hợp Taskbar** và **giao diện WebView2 thuần không cần bundler**:

- **Xử lý Windows bản địa thuần tốc độ cao:** Bắt phổ âm thanh WASAPI loopback 512 mẫu 16 dải FFT, điều chỉnh âm lượng từng ứng dụng (Per-App Mixer), chuyển loa/tai nghe tức thì qua `IPolicyConfig`, điều chỉnh độ sáng đa tầng (WMI + DDC/CI + Gamma), điều khiển Radio Wi-Fi/Bluetooth WinRT, đọc lịch họp Windows Calendar và đồng bộ ứng dụng ghim trên Taskbar Windows.
- **Bộ công cụ Desktop Shell đầy đủ:** Kết hợp **Dynamic Island** (kèm **Capsule Idle** hiển thị gọn khi thu nhỏ) cùng **Trang Âm nhạc**, **Quick Panel Bento 3 tầng**, **Quick Search 5 tab**, **Deck**, **Rail**, **33 Desktop Widgets**, **App Grid**, **Window Overview (Virtual Desktops)**, **Scene Workspace** và **4 Góc nóng**.
- **Nhẹ hệ thống & Không cản thao tác:** Tự ngủ khi phát hiện Game/Fullscreen, tự giải phóng bitmap và thu hồi RAM khi overlay ẩn, click-through Win32 chính xác (`WS_EX_TRANSPARENT`) trên vùng trống và khóa Desktop Widgets nằm dưới cửa sổ làm việc.

---

## Hệ sinh thái tính năng

### 1. Dynamic Island & Chuyển động linh hoạt
- **11 chế độ hiển thị & truy cập nhanh:** Âm nhạc & Lời Karaoke, Hôm nay & Lịch biểu, Thời tiết GPS (13 chủ đề bầu trời), Tiện ích Đôi, Pomodoro, Nhắc uống nước, Khay tệp & Clipboard, Việc cần làm & Google Tasks, Giờ cầu nguyện, Trợ lý Hỏi đáp đa mô hình và nút mở nhanh **Island Music** ngay trên thanh tiêu đề.
- **Vỏ SVG tai thỏ uốn cong & Capsule Idle:** Hỗ trợ cả dạng tai thỏ dính đỉnh có viền sáng SVG lẫn viên thuốc nổi `999px`, thu nhỏ tỷ lệ xuống tới `55%` (`55%–150%`), hỗ trợ đa màn hình (`notch_2..4`), độ trễ rê chuột (`0ms` / `140ms` / `420ms`), 13 linh vật SVG với 16 biểu cảm, 15 chủ đề giao diện + 12 màu nhấn (xuất/nhập `.islandtheme`).
- **Giám sát phần cứng & Quyền riêng tư:** Chấm báo Camera/Microphone thời gian thực (Windows ConsentStore), theo dõi tải về trình duyệt/Steam/Microsoft Store trên Live Activity, thông báo kết nối USB/Bluetooth, chế độ tự nghỉ khi Fullscreen và tùy chọn ẩn OSD âm lượng mặc định của Windows.

### 2. Island Music (`music.html` + Lõi phát bản địa)
- **Động cơ âm thanh Rust bản địa:** Phát trực tiếp luồng âm thanh kèm bộ nhớ đệm đĩa thông minh 128 MB (bảo vệ bài đang nghe), hàng đợi tới 200 bài, lịch sử nghe và tải ảnh bìa tối ưu bộ nhớ.
- **Equalizer 10 dải tần:** Tùy chỉnh chi tiết từng dải tần kèm các preset (`Cân bằng`, `Bass ấm`, `Rõ giọng`, `Trong trẻo`) và chừa khoảng âm lượng chống méo tiếng.
- **Khám phá, Tìm kiếm & Thư viện hợp nhất:** Thẻ khám phá theo thể loại (`Lofi & Chill`, `Indie Việt`, `Electronic`, `Piano`), tìm bài hát hoặc dán link SoundCloud, tạo playlist nội bộ (30 playlist × 200 bài), yêu thích nội bộ (500 bài) và bộ lọc tách rõ bài lưu trên Island hay đã thích trên SoundCloud.
- **Chọn nguồn điều khiển cho Tai thỏ & Widgets:** Chuyển đổi mượt mà giữa điều khiển trực tiếp **Nhạc Island** hoặc **Ứng dụng khác** đang phát trên Windows.

### 3. Desktop Shell & Kính Taskbar bản địa

| Phân hệ | Tính năng nổi bật |
| :--- | :--- |
| **Kính Taskbar Windows** | Chạy qua `island-taskbar-tap.dll` cho Windows 10 & Windows 11 (`22621–26300`) ở chế độ tùy chọn (mặc định tắt). Hỗ trợ 4 kiểu (`Mặc định`, `Phủ màu`, `Kính mờ`, `Kính tối`), giữ mờ kính khi mở tab/phóng to cửa sổ, bảo vệ Explorer khỏi crash-loop và khôi phục tức thì khi tắt hoặc thoát. |
| **Desktop Widgets (33 loại &amp; 9 bộ sưu tập)** | Hệ thống widget gắn lưới 16px gồm Đồng hồ (Kim, Số, Đồng hồ lật 3D, Giờ Thế Giới, Chu kỳ Mặt trời, Pha Trăng), Hệ thống (CPU/RAM/Mạng, Pin, Âm lượng &amp; Độ sáng), Năng suất (Lịch &amp; Cuộc họp, Lịch Tháng, Đếm ngược, Bấm giờ, Máy tính đệ quy an toàn CSP, Clipboard, Trích dẫn, Khung ảnh, Thư mục nhanh) và bộ **Widget không khung** (phổ nhạc 64 cột, **lời bài hát trực tiếp**, **thanh Nút nhanh tùy biến** kèm chọn trình duyệt riêng) + **chọn nhiều widget để chỉnh cỡ/màu hàng loạt** có rollback. |
| **13 Lựa chọn Desktop &amp; Hình nền Đa màn** | Chọn giữa **4 chủ đề trọn bộ** (**Rừng Xanh**, **Chiến Binh Saiya**, **Robot Tương Lai**, **Pastel Bloom**) hoặc **9 bộ sưu tập chỉ widget** (50 thành phần) thay đổi bố cục widget mà giữ nguyên hình nền hiện tại. Hỗ trợ tự chọn **Ảnh tĩnh** (`IDesktopWallpaper`) hoặc **Video cá nhân** (bộ giải mã D3D11/MF dùng chung đa màn, `Fill`/`Fit`, tự dừng khi Fullscreen/Pin yếu, hoàn tác từng màn). |
| **Quick Panel** | Bảng điều khiển Bento `408×676` gồm 19 ô tùy biến, quét & kết nối Wi-Fi, kết nối nhanh thiết bị âm thanh Bluetooth, thanh kéo độ sáng đa tầng (WMI + DDC/CI + Gamma), chọn đầu ra âm thanh (`IPolicyConfig`) và **Mixer Âm lượng từng ứng dụng (WASAPI)**. |
| **Quick Search (`Ctrl+1..5`)** | Thanh tìm kiếm nhanh qua 5 tab: **Ứng dụng**, **Tệp & Gần đây**, **Hành động & Máy tính biểu thức**, **Clipboard (Chữ / Màu `#RRGGBB` / Ảnh `CF_DIB` / QR)** và **Việc cần làm**. |
| **Deck, Rail, Grid, Overview & Scene** | Thanh **Deck** đáy màn hình tự đồng bộ app ghim Taskbar Windows + thumbnail cửa sổ + Downloads Stack + Thùng rác; thanh **Rail** trên đỉnh đọc menu ứng dụng đang mở; **App Grid** toàn màn hình; **Overview** quản lý Virtual Desktops; thanh **Scene** cạnh trái và **4 Góc nóng**. |

### 4. Năng suất, Tiện ích Tệp & Sao lưu
- **Gửi tệp qua Wi-Fi bằng mã QR:** Máy chủ HTTP nội bộ chỉ chấp nhận dải IP LAN riêng tư/loopback, bảo vệ bằng token CSPRNG so sánh constant-time, tự hết hạn tối đa 15 phút và nút dừng/hủy tức thì.
- **Khay thả tệp & Hút màu màn hình (`Alt+C`):** Nén `.zip`, thu nhỏ ảnh 50%, chuyển đổi JPG/PNG qua WIC và hút mã màu `#RRGGBB` ở bất kỳ điểm ảnh nào vào Clipboard.
- **Lịch họp Windows & Google Tasks:** Đếm ngược 10 phút trước giờ họp (`ApplicationModel.Appointments`) kèm nút tham gia Meet/Zoom/Teams; nhắc việc tự nhiên (`10m ...`, `ngày mai 08:00 ...`) và **đồng bộ 2 chiều Google Tasks** qua **PKCE `S256` OAuth 2.0**.
- **Sao lưu & Khôi phục 1 tệp JSON:** Xuất/nhập toàn bộ cài đặt, widget, ghim Deck, ghi chú và lịch tập trung gọn nhẹ trong 1 tệp `.json` kiểm duyệt schema (tuyệt đối không gộp token OAuth hay khóa bí mật).

---

## Kiến trúc hệ thống

```mermaid
flowchart TB
  subgraph FE["Các cửa sổ Frontend (WebView2 · HTML/CSS/JS thuần không bundler)"]
    Main["Dynamic Island (main, notch_2..4)"]
    MusicUI["Island Music (music)"]
    Overlay["Lớp phủ hợp nhất (quick_panel, quick_search, overlay_full)"]
    ShellUI["Desktop Shell (dock, rail, desktop_widgets_*, scene_strip)"]
    Settings["Cài đặt (settings · 11 Danh mục + Giới thiệu)"]
  end

  subgraph Core["Nhân bản địa (Rust Backend · src-tauri/src)"]
    Lib["lib.rs (126 lệnh IPC · Win32/COM Event Loop · DPAPI · PKCE · Telemetry)"]
    Audio["island_audio.rs (WASAPI 512-FFT · Per-App Mixer · IPolicyConfig)"]
    MusicCore["island_music.rs + motly (Audio Engine · EQ 10 dải · Cache 128 MB)"]
    Wall["island_wallpaper.rs + island_themes.rs (Video D3D11/MF · IDesktopWallpaper · Rollback)"]
    Glass["island_taskbar_glass.rs + tap.cpp DLL (Kính Taskbar Win10/11 XAML & Acrylic)"]
    Sys["island_system.rs + island_search.rs + island_shell.rs (Radio · WIC · Virtual Desktops)"]
  end

  FE <-->|"Tauri v2 IPC phân quyền & Sự kiện định danh"| Lib
  Lib --- Audio
  Lib --- MusicCore
  Lib --- Wall
  Lib --- Glass
  Lib --- Sys
```

---

## Phím tắt nhanh

| Tổ hợp phím | Chức năng |
| :--- | :--- |
| `Ctrl + Space` | Bật/tắt **Quick Search** (`Ctrl + 1..5` đổi tab, `Esc` đóng) |
| `Ctrl + Alt + C` | Bật/tắt **Quick Panel** |
| `Ctrl + Shift + Space` | Bật/tắt **App Grid** |
| `Ctrl + ↑` | Bật/tắt **Tổng quan cửa sổ (Overview)** & Virtual Desktops |
| `Alt + C` | Hút màu màn hình (`#RRGGBB`) |
| `Ctrl + Alt + N` | Thêm nhanh Việc cần làm / nhắc hẹn tự nhiên |
| `Alt + Space` / `Ctrl + Shift + A` | Mở trang Hỏi đáp trên Dynamic Island |
| `Alt + S` | Chụp nhanh cửa sổ đang mở gửi vào Island |
| `Alt + \`` / `Alt + Shift + \`` | Chuyển đổi cửa sổ cùng ứng dụng *(khi bật phím tắt cửa sổ nhanh)* |
| `Ctrl + Alt + H` / `M` / `Q` | Ẩn / Thu nhỏ / Thoát ứng dụng hiện tại *(khi bật phím tắt cửa sổ nhanh)* |

---

## Biên dịch từ mã nguồn

### Yêu cầu hệ thống
- **Hệ điều hành:** Windows 10 (`19041+`) hoặc Windows 11 (`x64`)
- **Runtime:** [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/en-us/microsoft-edge/webview2/) (có sẵn trên Windows 11)
- **Công cụ phát triển:**
  - [Node.js](https://nodejs.org/) v18+ (`@tauri-apps/cli`)
  - [Rust](https://www.rust-lang.org/tools/install) (Edition 2024) + Visual Studio Build Tools (C++ Desktop Development & Windows SDK `10.0.26100.0` để biên dịch `island-taskbar-tap.dll`)

### Chạy phát triển & Đóng gói Release

```powershell
git clone https://github.com/ThanhDuy-Dev2006/Island.git
cd Island
npm install
npm run tauri dev
```

Đóng gói bản Release & Bộ cài NSIS (bản sạch công khai, bỏ qua biến môi trường cá nhân):

```powershell
$env:ISLAND_SKIP_LOCAL_ENV = "1"
npm run tauri build
```

Sản phẩm sau khi build:
- Tệp thực thi độc lập: `src-tauri/target/release/island.exe`
- Thư viện Kính Taskbar: `src-tauri/resources/island-taskbar-tap.dll`
- Bộ cài đặt Windows x64: `src-tauri/target/release/bundle/nsis/Island_1.3.1_x64-setup.exe`

---

## Đồng bộ Google Tasks (OAuth 2.0)

Mã nguồn và bản phát hành công khai **không đính kèm khóa bí mật OAuth**. Để bật đồng bộ 2 chiều Google Tasks:

1. **Nạp khi sử dụng (Khuyên dùng):**
   - Tạo **OAuth 2.0 Client ID (Desktop App)** trên [Google Cloud Console](https://console.cloud.google.com/) với 2 scope: `https://www.googleapis.com/auth/tasks` và `https://www.googleapis.com/auth/userinfo.email`.
   - Mở **Cài đặt Island → Lịch, Việc & Sức khỏe → Google Tasks → Nạp `client_secret.json`** (hoặc dán Client ID & Secret) rồi đăng nhập.
2. **Nhúng lúc biên dịch (Bản dựng riêng):**
   - Thiết lập `$env:ISLAND_GOOGLE_CLIENT_ID` và `$env:ISLAND_GOOGLE_CLIENT_SECRET` (hoặc đặt trong `.env.local` đã gitignore) trước khi chạy `npm run tauri build`.

---

## Bảo mật & Quyền riêng tư

- **CSP nghiêm ngặt & Không dùng `eval`/`Function`:** `tauri.conf.json` khóa chặt `script-src 'self'; object-src 'none'; frame-ancestors 'none'`, thay thế hoàn toàn đánh giá biểu thức động bằng parser đệ quy an toàn.
- **Giới hạn quyền & Xác thực caller từng lệnh IPC:** `capabilities/default.json` chỉ cấp quyền cho 11 nhãn cửa sổ định danh (không `*`); backend kiểm tra quyền từng cửa sổ trước khi cho đọc/ghi tệp, mở Explorer, chụp cửa sổ hoặc điều khiển overlay.
- **Mã hóa DPAPI & PKCE `S256`:** Phiên đăng nhập Google Tasks (`google_tasks.txt`) và Âm nhạc (`music_account.dat`) được mã hóa bằng Windows DPAPI (`CryptProtectData`), cách ly hoàn toàn khỏi sao lưu và IPC dữ liệu chung, sử dụng PKCE `S256` với CSPRNG phần cứng.
- **Lưu ý máy chủ trung gian cho SoundCloud:** Khi đăng nhập tài khoản SoundCloud trong **Island Music**, quá trình xác thực và chuyển tiếp yêu cầu đi qua dịch vụ trung gian bên thứ ba `motlysuana.org` (không do Island vận hành hoặc kiểm định); các tính năng phát nhạc công khai, tìm kiếm, hàng đợi, yêu thích và playlist nội bộ hoạt động không cần đăng nhập.
- **Ghi tệp nguyên tử & Khôi phục an toàn:** Lưu cấu hình dùng `MoveFileExW` nguyên tử kèm journal rollback; tự động khôi phục Taskbar, Kính Taskbar, Gamma màn hình và cửa sổ Scene khi thoát đột ngột hoặc Explorer khởi động lại.

---

## Cấu trúc dự án

```text
Island/
├── package.json                      # Cấu hình Tauri v2 CLI (v1.3.1, không bundler)
├── LICENSE                           # Giấy phép GNU General Public License v3.0 only
├── THIRD_PARTY_NOTICES_MOTLY.md      # Thông báo bản quyền & GPL-3.0 cho lõi âm nhạc
├── THIRD_PARTY_NOTICES_TASKBAR.md    # Thông báo bản quyền & GPL-3.0 cho Kính Taskbar
├── README.md                         # Tài liệu (Tiếng Anh)
├── README.vi.md                      # Tài liệu (Tiếng Việt)
├── scripts/                          # Bộ kiểm thử tự động IPC, bảo mật, lock-safety & UI
├── src/                              # Giao diện WebView2 (HTML / CSS / JS thuần)
│   ├── theme-tokens.css              # Design tokens, giao diện Sáng/Tối, màu nhấn & lò xo
│   ├── unified-ui.css / ui-preferences.js # Lớp giao diện dùng chung & bộ nhớ đệm đồng bộ màu
│   ├── index.html / styles.css / main.js        # Dynamic Island, vỏ SVG, Capsule, chuyển tiếp lời
│   ├── music.html / music.css / music.js        # Giao diện Island Music, kệ đề xuất & EQ 10 dải
│   ├── overlay.html / overlay.css / overlay.js  # Quick Panel, Quick Search, App Grid, Overview
│   ├── dock.html / dock.css / dock.js           # Thanh Deck & đồng bộ ghim Taskbar Windows
│   ├── rail.html / rail.css / rail.js           # Thanh Rail & menu ngữ cảnh ứng dụng
│   ├── widgets.html / widgets.css / widgets.js  # 33 Desktop Widgets, Chủ đề & Scene
│   ├── widget-collections.js / widget-collections.css # 9 bộ sưu tập chỉ widget (50 thành phần)
│   ├── widget-bulk.js / widget-bulk.css         # Trình chọn nhiều widget chỉnh cỡ/màu hàng loạt
│   ├── settings.html / settings.css / settings-design.css / settings.js # Cài đặt 12 trang đồng nhất
│   ├── themes/                       # 4 bộ chủ đề widget & hình nền kèm ảnh xem trước
│   ├── fonts/ & assets/              # Phông chữ đóng gói sẵn, mây mờ & ảnh bộ sưu tập widget
│   └── pet-*.svg / *.png             # 13 linh vật SVG & bộ biểu tượng ứng dụng
└── src-tauri/                        # Nhân Rust & C++/WinRT bản địa
    ├── Cargo.toml / build.rs         # Thư viện hệ thống & tự biên dịch Taskbar TAP DLL
    ├── tauri.conf.json / hooks.nsh   # Cấu hình cửa sổ, CSP nghiêm ngặt & NSIS Setup
    ├── capabilities/default.json     # Phân quyền tường minh cho 11 cửa sổ
    ├── native/taskbar_glass/         # Mã nguồn x64 C++/WinRT tích hợp Taskbar (tap.cpp)
    └── src/
        ├── lib.rs                    # 126 lệnh IPC, event loop Win32/COM, OAuth, DPAPI
        ├── island_audio.rs           # WASAPI 512-FFT loopback, Mixer từng app & IPolicyConfig
        ├── island_music.rs & motly/  # Adapter trình phát nhạc, EQ 10 dải & cache đĩa
        ├── island_wallpaper.rs       # Video D3D11/Media Foundation dùng chung & IDesktopWallpaper
        ├── island_themes.rs          # Schema chủ đề, bố cục đa màn & giao dịch hoàn tác
        ├── island_taskbar_glass.rs   # Điều phối vòng đời Kính Taskbar Windows 10/11
        ├── island_system.rs          # Radio Wi-Fi/BT, WMI/DDC/Gamma, Calendar, Updater
        ├── island_search.rs          # Index ứng dụng/tệp, WIC PNG icons, Clipboard & Ghim Taskbar
        └── island_shell.rs           # Thumbnail PrintWindow, Virtual Desktops, Menu & Scene
```

---

## Kiểm thử mã nguồn

```powershell
node --check src\main.js src\settings.js src\music.js src\overlay.js src\dock.js src\rail.js src\widgets.js src\ui-preferences.js src\widget-collections.js src\widget-bulk.js
node scripts\verify_island_integration.cjs
node scripts\verify_security_regressions.cjs
node scripts\verify_ui_lock_safety.cjs
node scripts\verify_widget_persistence.cjs
node scripts\verify_notch_bounds_retry.cjs
node scripts\verify_widget_lyrics.cjs

cargo check --manifest-path src-tauri\Cargo.toml --tests
cargo test --manifest-path src-tauri\Cargo.toml --lib
```

---

## Tham khảo & Ghi công

- Tham khảo ứng dụng nhạc **[MotlySCL](https://github.com/motly-suana/MotlySCL)** của tác giả **Motlysuana** — https://github.com/motly-suana/MotlySCL (`GPL-3.0`, xem [THIRD_PARTY_NOTICES_MOTLY.md](THIRD_PARTY_NOTICES_MOTLY.md) & [src/music-licenses.txt](src/music-licenses.txt)).
- Chi tiết tuân thủ giấy phép phân hệ Kính Taskbar được lưu tại [THIRD_PARTY_NOTICES_TASKBAR.md](THIRD_PARTY_NOTICES_TASKBAR.md).
- Dự án phát hành theo giấy phép **GNU General Public License v3.0 only (`GPL-3.0-only`)** — xem [LICENSE](LICENSE).
- Phát triển và duy trì bởi [ThanhDuy-Dev2006](https://github.com/ThanhDuy-Dev2006) · [Báo lỗi / Đề xuất](https://github.com/ThanhDuy-Dev2006/Island/issues)
