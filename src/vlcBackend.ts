import { ChildProcess, spawn } from 'child_process';
import { EventEmitter } from 'events';
import * as os from 'os';
import * as path from 'path';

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
    filePath: ''
  };

  constructor() {
    super();
  }

  /**
   * Get VLC executable path based on platform
   */
  private getVLCPath(): string {
    const platform = os.platform();
    
    switch (platform) {
      case 'darwin': // macOS
        return '/Applications/VLC.app/Contents/MacOS/VLC';
      case 'win32': // Windows
        return 'C:\\Program Files\\VideoLAN\\VLC\\vlc.exe';
      case 'linux': // Linux
        return '/usr/bin/vlc';
      default:
        throw new Error(`Unsupported platform: ${platform}`);
    }
  }

  /**
   * Launch VLC with specified file
   */
  playFile(filePath: string): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        const vlcPath = this.getVLCPath();
        
        // VLC arguments for headless playback with remote control
        const args = [
          '--intf=rc',              // Remote control interface
          '--rc-host=127.0.0.1:6666', // Listen on localhost
          '--no-video-title-show',   // Don't show title
          '--fullscreen=no',         // Don't fullscreen
          filePath
        ];

        this.vlcProcess = spawn(vlcPath, args);

        this.vlcProcess.on('error', (err) => {
          console.error('VLC process error:', err);
          this.emit('error', err);
          reject(err);
        });

        this.vlcProcess.on('exit', (code) => {
          console.log(`VLC exited with code ${code}`);
          this.vlcProcess = null;
          this.emit('playerClosed');
        });

        this.playbackState.filePath = filePath;
        this.playbackState.isPlaying = true;
        this.emit('playbackStarted', filePath);

        resolve();
      } catch (error) {
        console.error('Failed to launch VLC:', error);
        reject(error);
      }
    });
  }

  /**
   * Send command to VLC via RC interface
   */
  sendCommand(command: string): void {
    if (!this.vlcProcess || !this.vlcProcess.stdin) {
      console.warn('VLC process not available');
      return;
    }

    try {
      this.vlcProcess.stdin.write(`${command}\n`);
    } catch (error) {
      console.error('Failed to send command to VLC:', error);
    }
  }

  /**
   * Playback controls
   */
  pause(): void {
    this.sendCommand('pause');
    this.playbackState.isPlaying = false;
    this.emit('pauseStateChanged', false);
  }

  resume(): void {
    this.sendCommand('play');
    this.playbackState.isPlaying = true;
    this.emit('pauseStateChanged', true);
  }

  stop(): void {
    this.sendCommand('stop');
    this.playbackState.isPlaying = false;
  }

  seek(seconds: number): void {
    this.sendCommand(`seek ${Math.floor(seconds)}`);
    this.playbackState.currentTime = seconds;
    this.emit('seeked', seconds);
  }

  setVolume(volume: number): void {
    // Volume 0-100
    const vlcVolume = Math.max(0, Math.min(100, volume));
    this.sendCommand(`volume ${vlcVolume}`);
    this.playbackState.volume = vlcVolume;
    this.emit('volumeChanged', vlcVolume);
  }

  /**
   * Get current playback state
   */
  getPlaybackState(): VLCPlaybackState {
    return { ...this.playbackState };
  }

  /**
   * Shutdown VLC process
   */
  shutdown(): void {
    if (this.vlcProcess) {
      this.sendCommand('quit');
      this.vlcProcess = null;
    }
  }
}
