# node-screenrecorder

[![CI](https://github.com/Gogolian/node-screenrecorder/actions/workflows/ci.yml/badge.svg)](https://github.com/Gogolian/node-screenrecorder/actions/workflows/ci.yml)

Record the whole screen or a screen region from the command line — or programmatically from Node.js — and save it as a GIF or video. The package has **zero runtime dependencies**; it shells out to your local `ffmpeg`.

## Prerequisites

- Node.js **18 or newer**
- `ffmpeg` available on `PATH`, or set `FFMPEG_PATH=/path/to/ffmpeg`, or pass `--ffmpeg`

## Quick start (CLI)

```sh
npx screenrecorder --duration 5 --output recording.gif
```

Record part of the screen to a video at 30 fps:

```sh
npx screenrecorder --region 100,100,800x600 --fps 30 clip.mp4
```

Record 10 s of screen + system audio, scaled to 720 px wide:

```sh
npx screenrecorder -d 10 --audio --scale 720:-1 demo.mp4
```

If you installed locally:

```sh
node bin/screenrecorder.js --duration 5 -o recording.gif
```

Press <kbd>Ctrl</kbd>+<kbd>C</kbd> at any time — the recording is gracefully stopped and the file is finalised.

## Options

| Flag | Description |
| --- | --- |
| `-o, --output <path>` | Output file path. Extension infers the format. |
| `-f, --format <fmt>` | One of `gif`, `mp4`, `mkv`, `mov`, `webm`. |
| `-d, --duration <sec>` | Stop after the given duration. Omit to record until stopped. |
| `--fps <n>` | Capture frame rate. Defaults to `15`. |
| `-r, --region <x,y,WxH>` | Capture a region instead of the full screen. |
| `-s, --scale <w[:h]>` | Scale output. Use `-1` for one axis to keep aspect ratio. |
| `--display <name>` | Platform-specific input (X11 display, avfoundation index, gdigrab name). |
| `--audio` / `--no-audio` | Capture system audio (default off). |
| `--audio-input <name>` | Specific audio device (implies `--audio`). |
| `--cursor` / `--no-cursor` | Show or hide the cursor. |
| `--no-overwrite` | Refuse to overwrite an existing output file. |
| `--ffmpeg <path>` | Path to `ffmpeg`. Defaults to `FFMPEG_PATH` or `ffmpeg`. |
| `-q, --quiet` | Suppress ffmpeg output. |
| `--verbose` | Verbose ffmpeg output. |
| `--list-devices` | Print available capture devices and exit. |
| `-V, --version` | Print version and exit. |
| `-h, --help` | Show help. |

## Programmatic API

```js
const { record, parseArgs } = require('node-screenrecorder');

const options = parseArgs(['--fps', '30', '-d', '10', 'demo.mp4']);
const recording = record(options);

console.log('ffmpeg argv:', recording.args);
console.log('pid:', recording.pid);

// Stop early after 3 seconds, gracefully (file is finalised):
setTimeout(() => recording.stop(), 3000);

await recording.done;
```

`record(options)` returns a controller:

- `args` — the resolved ffmpeg argv (handy for logging / tests).
- `pid` — the spawned ffmpeg process id.
- `done` — `Promise` that resolves when ffmpeg exits cleanly.
- `stop()` — gracefully stop (writes `q` to ffmpeg stdin, then SIGINT as fallback).
- `kill(signal?)` — force-terminate the ffmpeg process.

Lower-level helpers are also exported:

```js
const { buildFfmpegArgs, parseRegion, parseScale, listDevices } = require('node-screenrecorder');
```

## Platform notes

- **Linux** — uses `x11grab`. Defaults the display to `$DISPLAY` or `:0.0`. Audio uses `pulse`.
- **Windows** — uses `gdigrab` for video and `dshow` for audio (default device `virtual-audio-capturer`).
- **macOS** — uses `avfoundation`. Defaults to video device `1` and audio `0` when `--audio` is set. Use `--list-devices` (or `ffmpeg -f avfoundation -list_devices true -i ""`) to find indices, and grant Screen Recording / Microphone permissions to your terminal.

## Development

```sh
npm test
```

Tests are written with `node:test` and exercise argument parsing, ffmpeg argv generation, and the spawn lifecycle without needing a real ffmpeg installed.

## License

MIT — see [LICENSE](./LICENSE).
