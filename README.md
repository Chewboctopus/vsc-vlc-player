# VSCode VLC Player Extension - ProRes MOV Video Player

## 🎯 PROJECT GOAL

**Create a fully functional VSCode extension that plays ProRes-encoded MOV files and other video formats directly in VSCode tabs using VLC's native capabilities.**

The extension bridges VSCode's webview UI with VLC's powerful native codec support, allowing you to:
- View and control video playback from within VSCode
- Play ProRes, H.264, and other codecs without transcoding
- Maintain full workflow integration (tab-based, keyboard shortcuts)
- Use native VLC window rendering for reliable playback

---

## 📋 IMPLEMENTATION STATUS & NEXT STEPS

### ✅ Completed
- [x] Project structure scaffold
- [x] VSCode extension core (`extension.ts`)
- [x] VLC backend integration (`vlcBackend.ts`)
- [x] WebView UI controls panel (`playerPanel.ts`)
- [x] Configuration files (package.json, tsconfig.json)
- [x] Debug launch configuration

### ⏳ TODO - Priority Order

#### Phase 1: Core Functionality (CRITICAL)
1. **Test VLC path detection** (`vlcBackend.ts` lines 28-40)
   - [ ] Verify VLC executable paths for macOS, Windows, Linux
   - [ ] Add fallback path detection logic
   - [ ] Handle VLC not installed errors gracefully

2. **Implement VLC Remote Control Interface (RC)**
   - [ ] Set up TCP socket communication with VLC RC interface (port 6666)
   - [ ] Parse VLC RC response messages
   - [ ] Implement command handlers: `play`, `pause`, `stop`, `seek`, `volume`
   - [ ] Add metadata parsing: duration, current time, codec info

3. **Test Extension Activation**
   - [ ] `npm install` to install dependencies
   - [ ] `npm run compile` to build TypeScript
   - [ ] Press `F5` to launch extension in debug mode
   - [ ] Test command palette: `VLC: Open Player`
   - [ ] Test right-click context menu on .mov files
   - [ ] Test keyboard shortcut `Ctrl+Alt+V`

#### Phase 2: UI Enhancement
4. **Enhance WebView UI**
   - [ ] Add video duration display
   - [ ] Add current playback time
   - [ ] Add playback speed controls (0.5x, 1x, 1.5x, 2x)
   - [ ] Add file info display (codec, resolution, bitrate)
   - [ ] Add playlist support (queue multiple files)

5. **Improve Playback State Sync**
   - [ ] Poll VLC RC interface for playback state updates
   - [ ] Display real-time duration/current time
   - [ ] Update UI when playback completes

#### Phase 3: Error Handling & Polish
6. **Robust Error Handling**
   - [ ] Add VLC not found error with install instructions
   - [ ] Handle file not found errors
   - [ ] Handle unsupported codec gracefully
   - [ ] Add retry logic for VLC startup

7. **Cross-Platform Testing**
   - [ ] Test on macOS (ProRes primary support)
   - [ ] Test on Windows
   - [ ] Test on Linux

#### Phase 4: Advanced Features
8. **Advanced Features (Optional)**
   - [ ] Add fullscreen mode toggle
   - [ ] Add frame-by-frame stepping
   - [ ] Add video capture/screenshot feature
   - [ ] Add playback history
   - [ ] Add favorites/recent files list

---

## 🏗️ ARCHITECTURE DIAGRAM
─────────────────────────────────────┐ │ VSCode Editor Window │ ├─────────────────────────────────────┤ │ [Tab: file.mov] [VLC - file.mov] │ │ │ │ ┌──────────────────────────────┐ │ │ │ WebView Panel │ │ │ │ (playerPanel.ts) │ │ │ │ │ │ │ │ [▶ Play] [⏸ Pause] [⏹ Stop] │ │ │ │ Volume: [====] 100% │ │ │ │ Seek: [==] 0:00 / 2:30 │ │ │ └──────────┬───────────────────┘ │ │ │ IPC Messages │ └─────────────┼─────────────────────────┘ │ ↓ ┌─────────────────────────────────────┐ │ Extension Backend │ │ (extension.ts + vlcBackend.ts) │ ├─────────────────────────────────────┤ │ • Command registration │ │ • VLC process management │ │ • Message routing │ └──────────────┬──────────────────────┘ │ child_process.spawn() ↓ ┌─────────────────────────────────────┐ │ VLC Native Process │ │ --intf=rc --rc-host=127.0.0.1:6666 │ ├─────────────────────────────────────┤ │ • Native codec decoding │ │ • Hardware acceleration │ │ • Native window rendering │ │ • ProRes support │ └─────────────────────────────────────┘

Code

---

## 📁 FILE STRUCTURE

vsc-vlc-player/ ├── src/ │ ├── extension.ts # Extension entry point & command registration │ ├── vlcBackend.ts # VLC process management & RC interface │ └── webview/ │ └── playerPanel.ts # WebView panel & UI ├── .vscode/ │ ├── launch.json # Debug configuration │ └── tasks.json # Build tasks ├── package.json # Dependencies & metadata ├── tsconfig.json # TypeScript configuration ├── .gitignore └── README.md # This file

Code

---

## 🚀 QUICK START

### Prerequisites
- Node.js 16+ 
- npm 8+
- VLC Media Player installed:
  - **macOS**: `/Applications/VLC.app`
  - **Windows**: `C:\Program Files\VideoLAN\VLC\vlc.exe`
  - **Linux**: `/usr/bin/vlc`

### Setup
```bash
git clone https://github.com/Chewboctopus/vsc-vlc-player.git
cd vsc-vlc-player
npm install
npm run compile
Debug/Test
bash
# In VSCode, press F5 to launch extension in debug mode
# Or:
npm run watch  # Watch mode for auto-compilation
Commands Available
Command Palette: VLC: Open Player
Keyboard Shortcut: Ctrl+Alt+V (with video file focused)
Context Menu: Right-click on .mov/.mp4/.mkv files → "Open in VLC Player"
🔧 KEY CODE SECTIONS
VLC Backend Communication (vlcBackend.ts)
Line 28-40: VLC path detection (needs testing)
Line 44-80: VLC process spawning with RC interface
Line 95-109: Command sending via stdin
Line 112-145: Playback control methods
TODO: Replace simple stdin/stdout with proper TCP socket to VLC RC interface for bidirectional communication.

WebView Panel (playerPanel.ts)
Line 75-105: HTML content generation
Line 165-210: Message handler from webview UI
Line 215-230: Event listeners for VLC backend
TODO: Add real-time status updates from VLC RC interface.

Extension Entry (extension.ts)
Line 8-10: VLC backend initialization
Line 12-50: Command registration and file dialog
TODO: Add error handling for VLC not found.