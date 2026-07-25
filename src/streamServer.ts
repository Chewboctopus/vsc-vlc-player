import * as http from "http";
import * as url from "url";
import * as fs from "fs";
import { spawn, ChildProcess } from "child_process";

export class StreamServer {
  private server: http.Server | null = null;
  public port: number = 0;

  private getFFmpegPath(): string {
    const defaultPaths = ["/usr/local/bin/ffmpeg", "/opt/homebrew/bin/ffmpeg", "ffmpeg"];
    for (const p of defaultPaths) {
      if (p === "ffmpeg") return p;
      if (fs.existsSync(p)) return p;
    }
    return "ffmpeg";
  }

  public async start(): Promise<number> {
    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => {
        const parsedUrl = url.parse(req.url || "", true);

        if (parsedUrl.pathname === "/status") {
          res.writeHead(200, {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*"
          });
          res.end(JSON.stringify({ status: "running", port: this.port, ffmpeg: this.getFFmpegPath() }));
          return;
        }

        if (parsedUrl.pathname === "/stream") {
          const filePath = parsedUrl.query.file as string;

          if (!filePath || !fs.existsSync(filePath)) {
            res.writeHead(404, { "Content-Type": "text/plain", "Access-Control-Allow-Origin": "*" });
            res.end(`File not found: ${filePath}`);
            return;
          }

          res.writeHead(200, {
            "Content-Type": "video/mp4",
            "Accept-Ranges": "bytes",
            "Cache-Control": "no-cache, no-store",
            "Access-Control-Allow-Origin": "*"
          });

          const ffmpegExecutable = this.getFFmpegPath();

          // High-efficiency fast-start parameters:
          // Downscale 6K ProRes to 1080p on-the-fly (-vf scale=-2:1080) for 10x encoding speed
          // Audio is mixed down to stereo (-ac 2) and encoded to AAC
          const ffmpegArgs = [
            "-loglevel", "quiet",
            "-i", filePath,
            "-vf", "scale=-2:1080",
            "-vcodec", "libx264",
            "-preset", "ultrafast",
            "-tune", "zerolatency",
            "-pix_fmt", "yuv420p",
            "-acodec", "aac",
            "-ac", "2",
            "-movflags", "frag_keyframe+empty_moov+default_base_moof",
            "-f", "mp4",
            "pipe:1"
          ];

          const ffmpeg: ChildProcess = spawn(ffmpegExecutable, ffmpegArgs);

          if (ffmpeg.stdout) {
            ffmpeg.stdout.pipe(res);
          }

          req.on("close", () => {
            try { ffmpeg.kill("SIGKILL"); } catch (e) {}
          });
        } else {
          res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
          res.end();
        }
      });

      this.server.listen(0, "127.0.0.1", () => {
        const address = this.server?.address();
        if (address && typeof address === "object") {
          this.port = address.port;
          console.log(`[StreamServer] Listening on http://127.0.0.1:${this.port}`);
          resolve(this.port);
        } else {
          reject(new Error("Failed to start stream server"));
        }
      });
    });
  }

  public stop(): void {
    if (this.server) {
      this.server.close();
      this.server = null;
    }
  }
}
