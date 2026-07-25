import * as vscode from "vscode";
import * as path from "path";
import { VLCPlayerPanel } from "./webview/playerPanel";
import { VLCBackend } from "./vlcBackend";
import { StreamServer } from "./streamServer";

let vlcBackend: VLCBackend;
let streamServer: StreamServer;
let streamPort: number = 0;

class VLCCustomEditorProvider implements vscode.CustomReadonlyEditorProvider {
  public static readonly viewType = "vsc-vlc-player.vlcPlayer";

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly vlcBackend: VLCBackend
  ) {}

  public async openCustomDocument(
    uri: vscode.Uri,
    openContext: vscode.CustomDocumentOpenContext,
    token: vscode.CancellationToken
  ): Promise<vscode.CustomDocument> {
    return { uri, dispose: () => {} };
  }

  public async resolveCustomEditor(
    document: vscode.CustomDocument,
    webviewPanel: vscode.WebviewPanel,
    token: vscode.CancellationToken
  ): Promise<void> {
    const filePath = document.uri.fsPath;
    const fileName = path.basename(filePath);

    // Embedded HTML5 player tab inside VS Code with live FFmpeg stream server support
    const playerPanel = new VLCPlayerPanel(
      this.context.extensionUri,
      this.vlcBackend,
      webviewPanel,
      streamPort
    );

    setTimeout(() => {
      if (!token.isCancellationRequested) {
        playerPanel.loadVideo(filePath, fileName);
      }
    }, 50);
  }
}

export async function activate(context: vscode.ExtensionContext) {
  vlcBackend = new VLCBackend();

  // Start FFmpeg local stream server for non-native codecs (like ProRes MOV)
  try {
    streamServer = new StreamServer();
    streamPort = await streamServer.start();
    console.log(`Stream server active on port ${streamPort}`);
  } catch (err) {
    console.error("Failed to start stream server:", err);
  }

  const customEditorDisposable = vscode.window.registerCustomEditorProvider(
    VLCCustomEditorProvider.viewType,
    new VLCCustomEditorProvider(context, vlcBackend),
    {
      webviewOptions: {
        retainContextWhenHidden: true
      },
      supportsMultipleEditorsPerDocument: false
    }
  );
  context.subscriptions.push(customEditorDisposable);

  const openPlayerDisposable = vscode.commands.registerCommand(
    "vsc-vlc-player.openPlayer",
    (uri?: vscode.Uri) => {
      const targetUri = uri || vscode.window.activeTextEditor?.document.uri;
      if (targetUri) {
        vlcBackend.playFile(targetUri.fsPath);
      } else {
        vscode.window.showErrorMessage("No video file selected.");
      }
    }
  );
  context.subscriptions.push(openPlayerDisposable);
}

export function deactivate() {
  if (streamServer) {
    streamServer.stop();
  }
  if (vlcBackend) {
    vlcBackend.shutdown();
  }
}
