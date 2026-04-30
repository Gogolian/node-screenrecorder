'use strict';

const pkg = require('../package.json');
const { parseArgs } = require('./parseArgs');
const { runRecording, listDevices } = require('./record');

function usage() {
  return `Usage: screenrecorder [options] --output recording.gif

Options:
  -o, --output <path>       Output file path. Extension infers format.
  -f, --format <format>     gif, mp4, mkv, mov, or webm.
  -d, --duration <seconds>  Stop recording after the given duration.
      --fps <number>        Capture frame rate. Defaults to 15.
  -r, --region <region>     Capture x,y,widthxheight instead of the whole screen.
  -s, --scale <w[:h]>       Scale output, height -1 preserves aspect (e.g. 720:-1).
      --display <name>      Platform-specific display/input name.
      --ffmpeg <path>       ffmpeg executable. Defaults to FFMPEG_PATH or ffmpeg.
      --audio               Record system audio (default off).
      --no-audio            Disable audio capture.
      --audio-input <name>  Audio device (implies --audio).
      --cursor              Capture mouse cursor (default).
      --no-cursor           Hide mouse cursor in the recording.
      --no-overwrite        Refuse to overwrite the output file.
  -q, --quiet               Suppress ffmpeg output.
      --verbose             Print verbose ffmpeg output.
      --list-devices        Print available capture devices and exit.
  -V, --version             Print version and exit.
  -h, --help                Show this help message.

Examples:
  screenrecorder -d 5 -o recording.gif
  screenrecorder --region 100,100,800x600 --fps 30 recording.mp4
  screenrecorder --scale 720:-1 --audio -d 10 demo.mp4`;
}

async function main(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    stderr.write(`${error.message}\n`);
    return 2;
  }

  if (options.help) {
    stdout.write(`${usage()}\n`);
    return 0;
  }
  if (options.version) {
    stdout.write(`${pkg.version}\n`);
    return 0;
  }
  if (options.listDevices) {
    try {
      await listDevices(options);
      return 0;
    } catch (error) {
      stderr.write(`${error.message}\n`);
      return 1;
    }
  }

  try {
    await runRecording(options);
    return 0;
  } catch (error) {
    stderr.write(`${error.message}\n`);
    return 1;
  }
}

module.exports = { main, usage };
