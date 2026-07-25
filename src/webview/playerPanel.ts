import * as vscode from "vscode";
import * as path from "path";
import { VLCBackend } from "../vlcBackend";

export class VLCPlayerPanel {
  public static readonly viewType = "vlcPlayer";
  private panel: vscode.WebviewPanel;
  private vlcBackend: VLCBackend;
  private disposables: vscode.Disposable[] = [];
  private currentFilePath: string = "";
  private currentFileName: string = "";
  private streamPort: number = 0;

  private onDidDisposeEmitter = new vscode.EventEmitter<void>();
  public readonly onDidDispose = this.onDidDisposeEmitter.event;

  constructor(
    private extensionUri: vscode.Uri,
    vlcBackend: VLCBackend,
    existingPanel?: vscode.WebviewPanel,
    streamPort: number = 0
  ) {
    this.vlcBackend = vlcBackend;
    this.streamPort = streamPort;

    if (existingPanel) {
      this.panel = existingPanel;
      this.panel.webview.options = {
        enableScripts: true,
        localResourceRoots: [
          vscode.Uri.joinPath(this.extensionUri, "media"),
          vscode.Uri.file("/")
        ]
      };
    } else {
      this.panel = vscode.window.createWebviewPanel(
        VLCPlayerPanel.viewType,
        "Media Player",
        vscode.ViewColumn.Active,
        {
          enableScripts: true,
          localResourceRoots: [
            vscode.Uri.joinPath(this.extensionUri, "media"),
            vscode.Uri.file("/")
          ]
        }
      );
    }

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
    this.panel.webview.onDidReceiveMessage(
      (message) => this.handleMessage(message),
      null,
      this.disposables
    );
  }

  public loadVideo(filePath: string, fileName: string): void {
    const fileUri = vscode.Uri.file(filePath);
    const webviewSrc = this.panel.webview.asWebviewUri(fileUri);

    this.currentFilePath = filePath;
    this.currentFileName = fileName;
    this.panel.title = fileName;

    const ext = path.extname(filePath).toLowerCase();
    const isNativeBrowserSupported = ext === ".mp4" || ext === ".webm" || ext === ".ogg";

    let videoSrc: string;
    if (isNativeBrowserSupported) {
      videoSrc = webviewSrc.toString();
    } else if (this.streamPort > 0) {
      videoSrc = `http://127.0.0.1:${this.streamPort}/stream?file=${encodeURIComponent(filePath)}`;
    } else {
      videoSrc = webviewSrc.toString();
    }

    this.panel.webview.html = this.getHtmlContent(
      videoSrc,
      fileName,
      filePath,
      isNativeBrowserSupported,
      this.streamPort
    );
  }

  public reveal(): void {
    this.panel.reveal(vscode.ViewColumn.Active);
  }

  private getHtmlContent(
    videoSrc: string,
    fileName: string,
    filePath: string,
    isNativeBrowserSupported: boolean,
    streamPort: number
  ): string {
    const statusUrl = `http://127.0.0.1:${streamPort}/status`;

    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; media-src http://127.0.0.1:* https: vscode-webview:; connect-src http://127.0.0.1:* https:; style-src 'unsafe-inline'; script-src 'unsafe-inline';">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${fileName}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body {
            background: #111111;
            color: #cccccc;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            padding: 12px;
        }
        .container {
            width: 100%;
            max-width: 1024px;
            display: flex;
            flex-direction: column;
            gap: 10px;
        }
        .video-wrapper {
            position: relative;
            width: 100%;
            background: #000;
            border-radius: 6px;
            overflow: hidden;
            box-shadow: 0 4px 16px rgba(0,0,0,0.6);
            display: flex;
            justify-content: center;
            align-items: center;
        }
        video {
            width: 100%;
            max-height: 76vh;
            display: block;
            outline: none;
        }
        .info-bar {
            background: #181818;
            padding: 8px 14px;
            border-radius: 5px;
            display: flex;
            flex-direction: row;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
            border: 1px solid #252525;
        }
        .file-details {
            display: flex;
            flex-direction: column;
            gap: 2px;
            overflow: hidden;
            flex-grow: 1;
        }
        .filename-row {
            display: flex;
            align-items: center;
            gap: 8px;
        }
        .filename {
            font-size: 13px;
            font-weight: 600;
            color: #ffffff;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
        }
        .badge {
            background: #e67e22;
            color: #fff;
            font-size: 9px;
            padding: 2px 6px;
            border-radius: 3px;
            font-weight: 600;
            white-space: nowrap;
        }
        .filepath {
            font-size: 10px;
            color: #666666;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            max-width: 580px;
        }
        .button-group {
            display: flex;
            gap: 6px;
            flex-shrink: 0;
        }
        .btn {
            color: #ffffff;
            border: none;
            padding: 6px 12px;
            border-radius: 3px;
            cursor: pointer;
            font-size: 11px;
            font-weight: 600;
            white-space: nowrap;
            transition: opacity 0.15s;
        }
        .btn:hover {
            opacity: 0.9;
        }
        .btn-vlc {
            background: #d35400;
        }
        .btn-finder {
            background: #2c3e50;
        }
        .status-badge {
            font-size: 9px;
            color: #3fcf8e;
            font-family: monospace;
            display: none;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="video-wrapper">
            <video id="player" controls autoplay preload="auto">
                <source src="${videoSrc}">
            </video>
        </div>
        <div class="info-bar">
            <div class="file-details">
                <div class="filename-row">
                    <div class="filename" title="${fileName}">${fileName}</div>
                    ${!isNativeBrowserSupported ? '<span class="badge">FFmpeg Stream</span>' : ''}
                    <div id="streamStatus" class="status-badge">Connecting...</div>
                </div>
                <div class="filepath" title="${filePath}">${filePath}</div>
            </div>
            <div class="button-group">
                <button id="revealFinder" class="btn btn-finder">Reveal in Finder</button>
                <button id="openVLC" class="btn btn-vlc">Open in VLC</button>
            </div>
        </div>
    </div>
    <script>
        const vscode = acquireVsCodeApi();
        const streamStatus = document.getElementById("streamStatus");
        const video = document.getElementById("player");

        document.getElementById("openVLC").addEventListener("click", () => {
            vscode.postMessage({ command: "launchVLC" });
        });

        document.getElementById("revealFinder").addEventListener("click", () => {
            vscode.postMessage({ command: "revealInFinder" });
        });

        // Query status endpoint to verify backend health
        fetch("${statusUrl}")
            .then(res => res.json())
            .then(data => {
                streamStatus.style.display = "inline-block";
                streamStatus.innerText = "ONLINE";
            })
            .catch(err => {
                streamStatus.style.display = "inline-block";
                streamStatus.style.color = "#ff5555";
                streamStatus.innerText = "OFFLINE";
            });
    </script>
</body>
</html>`;
  }

  private handleMessage(message: any): void {
    if (message.command === "launchVLC") {
      this.vlcBackend.playFile(this.currentFilePath);
    } else if (message.command === "revealInFinder") {
      const fileUri = vscode.Uri.file(this.currentFilePath);
      vscode.commands.executeCommand("revealFileInOS", fileUri);
    }
  }

  private dispose(): void {
    this.onDidDisposeEmitter.fire();
    this.disposables.forEach((d) => d.dispose());
  }
}
