import { ChildProcess, spawn } from "child_process";
import { EventEmitter } from "events";
import * as os from "os";
import * as path from "path";

interface VLCPlaybackState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  filePath: string;
}

export class VLCBackend extends EventEmitter {
  private vlcProcess: ChildProcess | null = null;
  private playbackState: VLCPlaybackState = {
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 100,
    filePath: ""
  };

  constructor() {
    super();
  }

  private getVLCPath(): string {
    const platform = os.platform();
    switch (platform) {
      case "darwin": return "/Applications/VLC.app/Contents/MacOS/VLC";
      case "win32": return "C:\\Program Files\\VideoLAN\\VLC\\vlc.exe";
      case "linux": return "/usr/bin/vlc";
      default: throw new Error(`Unsupported platform: ${platform}`);
    }
  }

  public playFile(filePath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        if (this.vlcProcess) {
          try { this.vlcProcess.kill(); } catch (e) {}
          this.vlcProcess = null;
        }

        const vlcPath = this.getVLCPath();
        
        // Spawn VLC cleanly without extra interfaces blocking the main GUI loop
        const args = [
          "--no-video-title-show",
          filePath
        ];

        this.vlcProcess = spawn(vlcPath, args, {
          detached: true,
          stdio: "ignore"
        });

        this.vlcProcess.unref();

        this.playbackState.filePath = filePath;
        this.playbackState.isPlaying = true;
        this.emit("playbackStarted", filePath);

        resolve();
      } catch (error) {
        console.error("Failed to launch VLC:", error);
        reject(error);
      }
    });
  }

  sendCommand(command: string): void {}

  pause(): void {
    this.playbackState.isPlaying = false;
    this.emit("pauseStateChanged", false);
  }

  resume(): void {
    this.playbackState.isPlaying = true;
    this.emit("pauseStateChanged", true);
  }

  stop(): void {
    if (this.vlcProcess) {
      try { this.vlcProcess.kill(); } catch (e) {}
      this.vlcProcess = null;
    }
    this.playbackState.isPlaying = false;
    this.emit("playerClosed");
  }

  seek(seconds: number): void {}
  setVolume(volume: number): void {}

  getPlaybackState(): VLCPlaybackState {
    return { ...this.playbackState };
  }

  shutdown(): void {
    if (this.vlcProcess) {
      try { this.vlcProcess.kill(); } catch (e) {}
      this.vlcProcess = null;
    }
  }
}
