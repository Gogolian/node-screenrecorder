'use strict';

function logLevelArgs(options) {
  if (options.quiet) return ['-loglevel', 'error', '-nostats'];
  if (options.verbose) return ['-loglevel', 'verbose'];
  return ['-loglevel', 'warning'];
}

function buildVideoFilter(options, { includeFps = false } = {}) {
  const filters = [];
  if (includeFps && options.fps) {
    filters.push(`fps=${options.fps}`);
  }
  if (options.scale) {
    filters.push(`scale=${options.scale.width}:${options.scale.height}:flags=lanczos`);
  }
  return filters;
}

function buildInputArgs(options) {
  const args = [];

  args.push(options.overwrite ? '-y' : '-n');
  args.push(...logLevelArgs(options));

  if (options.duration) {
    args.push('-t', String(options.duration));
  }
  args.push('-framerate', String(options.fps));

  if (options.platform === 'win32') {
    args.push('-f', 'gdigrab');
    args.push('-draw_mouse', options.cursor ? '1' : '0');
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
    if (options.audio) {
      const device = options.audioInput || 'virtual-audio-capturer';
      args.push('-f', 'dshow', '-i', `audio=${device}`);
    }
    return args;
  }

  if (options.platform === 'darwin') {
    args.push('-f', 'avfoundation');
    args.push('-capture_cursor', options.cursor ? '1' : '0');
    if (options.region) {
      args.push('-video_size', `${options.region.width}x${options.region.height}`);
    }
    const videoIndex = options.display || '1';
    const audioPart = options.audio ? (options.audioInput || '0') : 'none';
    args.push('-i', `${videoIndex}:${audioPart}`);
    return args;
  }

  // linux / other unix → x11grab
  const display = options.display || process.env.DISPLAY || ':0.0';
  args.push('-f', 'x11grab');
  args.push('-draw_mouse', options.cursor ? '1' : '0');
  if (options.region) {
    args.push('-video_size', `${options.region.width}x${options.region.height}`);
  }
  const offset = options.region ? `+${options.region.x},${options.region.y}` : '';
  args.push('-i', `${display}${offset}`);
  if (options.audio) {
    const device = options.audioInput || 'default';
    args.push('-f', 'pulse', '-i', device);
  }
  return args;
}

function buildOutputArgs(options) {
  if (options.format === 'gif') {
    const videoFilters = buildVideoFilter(options, { includeFps: true }).join(',') || 'null';
    const filter = `[0:v]${videoFilters},split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`;
    return ['-filter_complex', filter, options.output];
  }

  const args = [];
  const videoFilters = buildVideoFilter(options);
  if (videoFilters.length) {
    args.push('-vf', videoFilters.join(','));
  }

  if (options.format === 'webm') {
    args.push('-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '32', '-pix_fmt', 'yuv420p');
  } else {
    args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p');
    if (options.format === 'mp4' || options.format === 'mov') {
      args.push('-movflags', '+faststart');
    }
  }

  if (options.audio) {
    args.push('-c:a', options.format === 'webm' ? 'libopus' : 'aac', '-b:a', '160k');
  }

  args.push(options.output);
  return args;
}

function buildFfmpegArgs(options) {
  return [...buildInputArgs(options), ...buildOutputArgs(options)];
}

function buildListDevicesArgs(platform = process.platform) {
  if (platform === 'darwin') {
    return ['-hide_banner', '-f', 'avfoundation', '-list_devices', 'true', '-i', ''];
  }
  if (platform === 'win32') {
    return ['-hide_banner', '-f', 'dshow', '-list_devices', 'true', '-i', 'dummy'];
  }
  // x11grab does not support listing — return a stub the caller can interpret.
  return ['-hide_banner', '-sources', 'x11grab'];
}

module.exports = {
  buildFfmpegArgs,
  buildInputArgs,
  buildOutputArgs,
  buildListDevicesArgs,
  buildVideoFilter,
};
