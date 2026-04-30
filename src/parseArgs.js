'use strict';

const VIDEO_EXTENSIONS = new Set(['mp4', 'mkv', 'mov', 'webm']);
const SUPPORTED_FORMATS = new Set(['gif', ...VIDEO_EXTENSIONS]);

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

function parseScale(value) {
  const match = /^(\d+)(?::(\d+|-1))?$/.exec(value || '');
  if (!match) {
    throw new Error('Scale must be width or width:height (e.g. 640 or 640:-1).');
  }
  const width = Number(match[1]);
  if (width <= 0) {
    throw new Error('Scale width must be greater than zero.');
  }
  const height = match[2] === undefined ? -1 : Number(match[2]);
  if (height === 0) {
    throw new Error('Scale height must be -1 or greater than zero.');
  }
  return { width, height };
}

function inferFormat(output) {
  const extensionIndex = output.lastIndexOf('.');
  if (extensionIndex <= 0 || extensionIndex === output.length - 1) {
    return undefined;
  }
  return output.slice(extensionIndex + 1).toLowerCase();
}

function parseArgs(args, { platform, env } = {}) {
  const resolvedPlatform = platform || process.platform;
  const resolvedEnv = env || process.env;

  const options = {
    fps: 15,
    ffmpeg: resolvedEnv.FFMPEG_PATH || 'ffmpeg',
    platform: resolvedPlatform,
    output: null,
    overwrite: true,
    audio: false,
    cursor: true,
    quiet: false,
    verbose: false,
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = () => {
      const value = args[index + 1];
      if (value === undefined || (typeof value === 'string' && value.startsWith('--'))) {
        // Allow non-string values (rare in practice via process.argv) to pass through.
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
      case '--version':
      case '-V':
        options.version = true;
        break;
      case '--list-devices':
        options.listDevices = true;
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
      case '--scale':
      case '-s':
        options.scale = parseScale(next());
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
      case '--audio':
        options.audio = true;
        break;
      case '--no-audio':
        options.audio = false;
        break;
      case '--audio-input':
        options.audioInput = next();
        options.audio = true;
        break;
      case '--cursor':
        options.cursor = true;
        break;
      case '--no-cursor':
        options.cursor = false;
        break;
      case '--no-overwrite':
        options.overwrite = false;
        break;
      case '--quiet':
      case '-q':
        options.quiet = true;
        break;
      case '--verbose':
        options.verbose = true;
        break;
      default:
        if (typeof arg === 'string' && arg.startsWith('--')) {
          throw new Error(`Unknown option: ${arg}`);
        }
        if (options.output) {
          throw new Error(`Unexpected argument: ${arg}`);
        }
        options.output = arg;
    }
  }

  if (options.help || options.version || options.listDevices) {
    return options;
  }

  if (!options.output) {
    throw new Error('An output path is required. Use --output recording.gif or pass it as the last argument.');
  }

  options.format = options.format || inferFormat(options.output);

  if (!options.format) {
    throw new Error('Output path must include a supported extension or use --format.');
  }
  if (!SUPPORTED_FORMATS.has(options.format)) {
    throw new Error(`Format must be one of: ${[...SUPPORTED_FORMATS].join(', ')}.`);
  }

  if (!Number.isFinite(options.fps) || options.fps <= 0) {
    throw new Error('FPS must be a positive number.');
  }

  if (options.duration !== undefined && (!Number.isFinite(options.duration) || options.duration <= 0)) {
    throw new Error('Duration must be a positive number.');
  }

  if (options.quiet && options.verbose) {
    throw new Error('--quiet and --verbose cannot be used together.');
  }

  return options;
}

module.exports = {
  parseArgs,
  parseRegion,
  parseScale,
  inferFormat,
  SUPPORTED_FORMATS,
  VIDEO_EXTENSIONS,
};
