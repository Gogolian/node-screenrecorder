# node-screenrecorder

A tiny Node.js command line app that records the whole screen or a screen region and saves it as a GIF or video file.

The app intentionally has no runtime npm dependencies. It uses the `ffmpeg` executable already installed on your system.

## Prerequisites

- Node.js 18 or newer
- ffmpeg available on `PATH`, or set `FFMPEG_PATH=/path/to/ffmpeg`

## Usage

```sh
npx screenrecorder --duration 5 --output recording.gif
```

Record part of the screen to a video:

```sh
npx screenrecorder --region 100,100,800x600 --fps 30 --output clip.mp4
```

After installing from this package locally, use:

```sh
node bin/screenrecorder.js --duration 5 --output recording.gif
```

## Options

- `-o, --output <path>`: output path. The extension infers the format.
- `-f, --format <format>`: `gif`, `mp4`, `mkv`, `mov`, or `webm`.
- `-d, --duration <seconds>`: stop recording after the given duration. Omit to record until ffmpeg is stopped.
- `--fps <number>`: capture frame rate. Defaults to `15`.
- `-r, --region <region>`: capture a region formatted as `x,y,widthxheight`.
- `--display <name>`: platform-specific ffmpeg input name.
- `--ffmpeg <path>`: ffmpeg executable path.
- `-h, --help`: show help.

## Platform notes

- Linux uses ffmpeg `x11grab` and defaults to `$DISPLAY` or `:0.0`.
- Windows uses ffmpeg `gdigrab` and defaults to `desktop`.
- macOS uses ffmpeg `avfoundation` and defaults to `1:none`. You may need to pass the correct device with `--display`.

## Development

```sh
npm test
```
