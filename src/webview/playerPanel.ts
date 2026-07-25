import * as vscode from 'vscode';
import * as path from 'path';
import { VLCBackend } from '../vlcBackend';

export class VLCPlayerPanel {
  public static readonly viewType = 'vlcPlayer';
  private panel: vscode.WebviewPanel;
  private vlcBackend: VLCBackend;
  private disposables: vscode.Disposable[] = [];
  private currentFilePath: string = '';
  private currentFileName: string = '';

  private onDidDisposeEmitter = new vscode.EventEmitter<void>();
  public readonly onDidDispose = this.onDidDisposeEmitter.event;

  constructor(
    private extensionUri: vscode.Uri,
    vlcBackend: VLCBackend
  ) {
    this.vlcBackend = vlcBackend;

    this.panel = vscode.window.createWebviewPanel(
      VLCPlayerPanel.viewType,
      'VLC Media Player',
      vscode.ViewColumn.Two,
      {
        enableScripts: true,
        localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'media')]
      }
    );

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
    this.panel.webview.onDidReceiveMessage(
      (message) => this.handleMessage(message),
      null,
      this.disposables
    );

    // Listen to VLC backend events
    this.vlcBackend.on('playbackStarted', (filePath) => {
      this.postMessage({ command: 'playbackStarted', filePath });
    });

    this.vlcBackend.on('pauseStateChanged', (isPaused) => {
      this.postMessage({ command: 'pauseStateChanged', isPaused });
    });

    this.vlcBackend.on('playerClosed', () => {
      this.postMessage({ command: 'playerClosed' });
    });
  }

  public loadVideo(filePath: string, fileName: string): void {
    this.currentFilePath = filePath;
    this.currentFileName = fileName;

    // Update panel title
    this.panel.title = `VLC - ${fileName}`;

    // Load the webview content
    this.updateWebviewContent();

    // Start playback
    this.vlcBackend.playFile(filePath).catch((err) => {
      vscode.window.showErrorMessage(`Failed to play file: ${err.message}`);
    });
  }

  public reveal(): void {
    this.panel.reveal(vscode.ViewColumn.Two);
  }

  private updateWebviewContent(): void {
    this.panel.webview.html = this.getHtmlContent();
  }

  private getHtmlContent(): string {
    const nonce = this.getNonce();

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'">
    <title>VLC Media Player</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            background: #1e1e1e;
            color: #e0e0e0;
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            padding: 20px;
        }
        
        .player-container {
            display: flex;
            flex-direction: column;
            gap: 20px;
            max-width: 800px;
            margin: 0 auto;
        }
        
        .video-info {
            background: #252526;
            padding: 15px;
            border-radius: 4px;
            border-left: 3px solid #007acc;
        }
        
        .video-info h2 {
            font-size: 18px;
            margin-bottom: 8px;
            color: #fff;
        }
        
        .video-info p {
            font-size: 12px;
            color: #a0a0a0;
        }
        
        .controls {
            background: #252526;
            padding: 15px;
            border-radius: 4px;
            display: flex;
            flex-direction: column;
            gap: 12px;
        }
        
        .button-group {
            display: flex;
            gap: 10px;
            flex-wrap: wrap;
        }
        
        button {
            background: #007acc;
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 13px;
            transition: background 0.2s;
        }
        
        button:hover {
            background: #005a9e;
        }
        
        button:active {
            background: #003d7a;
        }
        
        button.secondary {
            background: #464647;
        }
        
        button.secondary:hover {
            background: #575758;
        }
        
        .control-row {
            display: flex;
            align-items: center;
            gap: 10px;
        }
        
        .control-row label {
            font-size: 12px;
            min-width: 60px;
        }
        
        input[type="range"] {
            flex: 1;
            cursor: pointer;
        }
        
        input[type="range"]::-webkit-slider-thumb {
            appearance: none;
            width: 12px;
            height: 12px;
            border-radius: 50%;
            background: #007acc;
            cursor: pointer;
        }
        
        input[type="range"]::-moz-range-thumb {
            width: 12px;
            height: 12px;
            border-radius: 50%;
            background: #007acc;
            cursor: pointer;
            border: none;
        }
        
        .status-message {
            padding: 10px;
            border-radius: 4px;
            font-size: 12px;
            display: none;
        }
        
        .status-message.show {
            display: block;
        }
        
        .status-message.info {
            background: #003d7a;
            color: #4fc1ff;
        }
        
        .status-message.success {
            background: #1b4d1b;
            color: #4ec94e;
        }
        
        .status-message.error {
            background: #4d1b1b;
            color: #ff6b6b;
        }
    </style>
</head>
<body>
    <div class="player-container">
        <div class="video-info">
            <h2>Now Playing</h2>
            <p id="fileName">Waiting for file...</p>
            <p id="filePath" style="font-size: 11px; margin-top: 5px; color: #808080;"></p>
        </div>
        
        <div class="controls">
            <div class="button-group">
                <button id="playBtn">▶ Play</button>
                <button id="pauseBtn">⏸ Pause</button>
                <button id="stopBtn">⏹ Stop</button>
            </div>
            
            <div class="control-row">
                <label>Volume:</label>
                <input type="range" id="volumeSlider" min="0" max="100" value="100">
                <span id="volumeValue" style="min-width: 30px; text-align: right;">100%</span>
            </div>
            
            <div class="control-row">
                <label>Position:</label>
                <input type="range" id="seekSlider" min="0" max="100" value="0">
                <span id="timeDisplay" style="min-width: 40px; text-align: right;">0:00</span>
            </div>
            
            <div id="statusMessage" class="status-message"></div>
        </div>
    </div>
    
    <script nonce="${nonce}">
        const vscode = acquireVsCodeApi();
        
        // UI Elements
        const playBtn = document.getElementById('playBtn');
        const pauseBtn = document.getElementById('pauseBtn');
        const stopBtn = document.getElementById('stopBtn');
        const volumeSlider = document.getElementById('volumeSlider');
        const seekSlider = document.getElementById('seekSlider');
        const fileNameEl = document.getElementById('fileName');
        const filePathEl = document.getElementById('filePath');
        const statusMessage = document.getElementById('statusMessage');
        
        // Event listeners
        playBtn.addEventListener('click', () => {
            vscode.postMessage({ command: 'play' });
        });
        
        pauseBtn.addEventListener('click', () => {
            vscode.postMessage({ command: 'pause' });
        });
        
        stopBtn.addEventListener('click', () => {
            vscode.postMessage({ command: 'stop' });
        });
        
        volumeSlider.addEventListener('change', (e) => {
            const volume = parseInt(e.target.value);
            document.getElementById('volumeValue').textContent = volume + '%';
            vscode.postMessage({ command: 'setVolume', volume });
        });
        
        seekSlider.addEventListener('change', (e) => {
            const position = parseFloat(e.target.value);
            vscode.postMessage({ command: 'seek', position });
        });
        
        // Handle messages from extension
        window.addEventListener('message', (e) => {
            const { command, data } = e.data;
            
            switch (command) {
                case 'updateFileInfo':
                    fileNameEl.textContent = data.fileName;
                    filePathEl.textContent = data.filePath;
                    showStatus('File loaded: ' + data.fileName, 'success');
                    break;
                case 'playbackStarted':
                    showStatus('Playback started', 'info');
                    break;
                case 'playerClosed':
                    showStatus('Player closed', 'info');
                    break;
            }
        });
        
        function showStatus(message, type = 'info') {
            statusMessage.textContent = message;
            statusMessage.className = 'status-message show ' + type;
            setTimeout(() => {
                statusMessage.classList.remove('show');
            }, 3000);
        }
        
        // Initial setup
        showStatus('VLC player ready. Open a video file to start.', 'info');
    </script>
</body>
</html>`;
  }

  private handleMessage(message: any): void {
    switch (message.command) {
      case 'play':
        this.vlcBackend.resume();
        break;
      case 'pause':
        this.vlcBackend.pause();
        break;
      case 'stop':
        this.vlcBackend.stop();
        break;
      case 'setVolume':
        this.vlcBackend.setVolume(message.volume);
        break;
      case 'seek':
        this.vlcBackend.seek(message.position);
        break;
    }
  }

  private postMessage(message: any): void {
    this.panel.webview.postMessage(message);
  }

  private getNonce(): string {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
      text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
  }

  private dispose(): void {
    this.onDidDisposeEmitter.fire();
    this.disposables.forEach((d) => d.dispose());
  }
}
