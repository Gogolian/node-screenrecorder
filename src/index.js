const { spawn } = require('node:child_process');
const { platform } = require('node:os');

const VIDEO_EXTENSIONS = new Set(['mp4', 'mkv', 'mov', 'webm']);

function parseRegion(value) {
  const match = /^(\d+),(\d+),(\d+)x(\d+)$/.exec(value || '');
  if (!match) {
    throw new Error('Region must use the format x,y,widthxheight, for example 10,20,640x480.');
  }

  const [, x, y, width, height] = match.map(Number);
  if (width <= 0 || height <= 0) {
    throw new Error('Region width and height must be greater than zero.');
  }

  return { x, y, width, height };
}

function parseArgs(args) {
  const options = {
    fps: 15,
    ffmpeg: process.env.FFMPEG_PATH || 'ffmpeg',
    platform: platform(),
    output: null,
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = () => {
      const value = args[index + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`${arg} requires a value.`);
      }
      index += 1;
      return value;
    };

    switch (arg) {
      case '--help':
      case '-h':
        options.help = true;
        break;
      case '--output':
      case '-o':
        options.output = next();
        break;
      case '--duration':
      case '-d':
        options.duration = Number(next());
        break;
      case '--fps':
        options.fps = Number(next());
        break;
      case '--region':
      case '-r':
        options.region = parseRegion(next());
        break;
      case '--format':
      case '-f':
        options.format = next().toLowerCase();
        break;
      case '--display':
        options.display = next();
        break;
      case '--ffmpeg':
        options.ffmpeg = next();
        break;
      default:
        if (arg.startsWith('--')) {
          throw new Error(`Unknown option: ${arg}`);
        }
        if (options.output) {
          throw new Error(`Unexpected argument: ${arg}`);
        }
        options.output = arg;
    }
  }

  if (options.help) {
    return options;
  }

  if (!options.output) {
    throw new Error('An output path is required. Use --output recording.gif or pass it as the last argument.');
  }

  const extensionIndex = options.output.lastIndexOf('.');
  if (!options.format && extensionIndex <= 0) {
    throw new Error('Output path must include a supported extension or use --format.');
  }
  const inferredFormat = extensionIndex > 0 ? options.output.slice(extensionIndex + 1).toLowerCase() : undefined;
  options.format = options.format || inferredFormat;

  if (options.format !== 'gif' && !VIDEO_EXTENSIONS.has(options.format)) {
    throw new Error('Format must be gif, mp4, mkv, mov, or webm.');
  }

  if (!Number.isFinite(options.fps) || options.fps <= 0) {
    throw new Error('FPS must be a positive number.');
  }

  if (options.duration !== undefined && (!Number.isFinite(options.duration) || options.duration <= 0)) {
    throw new Error('Duration must be a positive number.');
  }

  return options;
}

function buildInputArgs(options) {
  const args = ['-y'];
  if (options.duration) {
    args.push('-t', String(options.duration));
  }
  args.push('-framerate', String(options.fps));

  if (options.platform === 'win32') {
    args.push('-f', 'gdigrab');
    if (options.region) {
      args.push(
        '-offset_x',
        String(options.region.x),
        '-offset_y',
        String(options.region.y),
        '-video_size',
        `${options.region.width}x${options.region.height}`,
      );
    }
    args.push('-i', options.display || 'desktop');
    return args;
  }

  if (options.platform === 'darwin') {
    args.push('-f', 'avfoundation');
    if (options.region) {
      args.push('-video_size', `${options.region.width}x${options.region.height}`);
    }
    args.push('-i', options.display || '1:none');
    return args;
  }

  const display = options.display || process.env.DISPLAY || ':0.0';
  args.push('-f', 'x11grab');
  if (options.region) {
    args.push('-video_size', `${options.region.width}x${options.region.height}`);
  }
  const offset = options.region ? `+${options.region.x},${options.region.y}` : '';
  args.push('-i', `${display}${offset}`);
  return args;
}

function buildFfmpegArgs(options) {
  const args = buildInputArgs(options);

  if (options.format === 'gif') {
    args.push(
      '-filter_complex',
      `[0:v]fps=${options.fps},split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse`,
      options.output,
    );
    return args;
  }

  if (options.format === 'webm') {
    args.push('-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', options.output);
    return args;
  }

  args.push('-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', options.output);
  return args;
}

function runFfmpeg(options) {
  const args = buildFfmpegArgs(options);
  return new Promise((resolve, reject) => {
    const child = spawn(options.ffmpeg, args, { stdio: 'inherit' });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`ffmpeg exited with code ${code}.`));
      }
    });
  });
}

function usage() {
  return `Usage: screenrecorder [options] --output recording.gif

Options:
  -o, --output <path>       Output file path. Extension infers format.
  -f, --format <format>     gif, mp4, mkv, mov, or webm.
  -d, --duration <seconds>  Stop recording after the given duration.
  --fps <number>            Capture frame rate. Defaults to 15.
  -r, --region <region>     Capture x,y,widthxheight instead of the whole screen.
  --display <name>          Platform-specific display/input name.
  --ffmpeg <path>           ffmpeg executable path. Defaults to FFMPEG_PATH or ffmpeg.
  -h, --help                Show this help message.

Examples:
  screenrecorder -d 5 -o recording.gif
  screenrecorder --region 100,100,800x600 --fps 30 recording.mp4`;
}

async function main(args) {
  const options = parseArgs(args);
  if (options.help) {
    console.log(usage());
    return;
  }
  await runFfmpeg(options);
}

module.exports = {
  buildFfmpegArgs,
  parseArgs,
  parseRegion,
  usage,
  main,
};
