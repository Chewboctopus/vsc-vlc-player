import * as vscode from 'vscode';
import { VLCPlayerPanel } from './webview/playerPanel';
import { VLCBackend } from './vlcBackend';
import * as path from 'path';

let vlcBackend: VLCBackend;
let activePanel: VLCPlayerPanel | undefined;

export function activate(context: vscode.ExtensionContext) {
  console.log('VLC Player extension activated');

  // Initialize VLC backend
  vlcBackend = new VLCBackend();

  // Register command to open player
  let disposable = vscode.commands.registerCommand('vsc-vlc-player.openPlayer', async (fileUri: vscode.Uri) => {
    if (!fileUri) {
      // If no file selected, prompt user
      const uris = await vscode.window.showOpenDialog({
        canSelectFiles: true,
        canSelectFolders: false,
        filters: {
          'Video Files': ['mov', 'mp4', 'mkv', 'm4v', 'avi', 'flv', 'wmv'],
          'All Files': ['*']
        }
      });

      if (!uris || uris.length === 0) {
        return;
      }
      fileUri = uris[0];
    }

    const filePath = fileUri.fsPath;
    const fileName = path.basename(filePath);

    // Create or show existing panel
    if (activePanel) {
      activePanel.reveal();
      activePanel.loadVideo(filePath, fileName);
    } else {
      activePanel = new VLCPlayerPanel(context.extensionUri, vlcBackend);
      activePanel.loadVideo(filePath, fileName);

      // Handle panel disposal
      activePanel.onDidDispose(() => {
        activePanel = undefined;
      });
    }
  });

  context.subscriptions.push(disposable);
}

export function deactivate() {
  if (vlcBackend) {
    vlcBackend.shutdown();
  }
}
