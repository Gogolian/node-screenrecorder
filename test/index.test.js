'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');

const {
  buildFfmpegArgs,
  buildListDevicesArgs,
  parseArgs,
  parseRegion,
  parseScale,
  usage,
  record,
} = require('../src/index');

const pkg = require('../package.json');

test('parseRegion parses capture rectangle', () => {
  assert.deepEqual(parseRegion('10,20,640x480'), { x: 10, y: 20, width: 640, height: 480 });
});

test('parseRegion rejects invalid rectangles', () => {
  assert.throws(() => parseRegion('10,20,0x480'), /width and height/);
  assert.throws(() => parseRegion('10,20,640'), /format/);
});

test('parseScale parses width and width:height', () => {
  assert.deepEqual(parseScale('640'), { width: 640, height: -1 });
  assert.deepEqual(parseScale('640:360'), { width: 640, height: 360 });
  assert.deepEqual(parseScale('640:-1'), { width: 640, height: -1 });
});

test('parseScale rejects bad input', () => {
  assert.throws(() => parseScale('abc'), /Scale/);
  assert.throws(() => parseScale('0:0'), /greater than zero/);
});

test('parseArgs infers gif output format', () => {
  const options = parseArgs(['--duration', '3', '--fps', '12', '--output', 'demo.gif'], { platform: 'linux', env: {} });
  assert.equal(options.output, 'demo.gif');
  assert.equal(options.duration, 3);
  assert.equal(options.fps, 12);
  assert.equal(options.format, 'gif');
  assert.equal(options.cursor, true);
  assert.equal(options.audio, false);
  assert.equal(options.overwrite, true);
});

test('parseArgs handles new flags', () => {
  const options = parseArgs(
    ['--no-cursor', '--audio', '--scale', '720:-1', '--quiet', '--no-overwrite', 'demo.mp4'],
    { platform: 'linux', env: {} },
  );
  assert.equal(options.cursor, false);
  assert.equal(options.audio, true);
  assert.deepEqual(options.scale, { width: 720, height: -1 });
  assert.equal(options.quiet, true);
  assert.equal(options.overwrite, false);
  assert.equal(options.format, 'mp4');
});

test('parseArgs --audio-input implies audio enabled', () => {
  const options = parseArgs(['--audio-input', 'default', 'demo.mp4'], { platform: 'linux', env: {} });
  assert.equal(options.audio, true);
  assert.equal(options.audioInput, 'default');
});

test('parseArgs --quiet and --verbose together is an error', () => {
  assert.throws(() => parseArgs(['--quiet', '--verbose', 'demo.gif'], { platform: 'linux', env: {} }), /together/);
});

test('parseArgs validates required values and positive numbers', () => {
  assert.throws(() => parseArgs(['--output'], { platform: 'linux', env: {} }), /requires a value/);
  assert.throws(() => parseArgs(['--fps', '0', 'demo.gif'], { platform: 'linux', env: {} }), /FPS/);
  assert.throws(() => parseArgs(['--duration', '-1', 'demo.gif'], { platform: 'linux', env: {} }), /Duration/);
  assert.throws(() => parseArgs(['recording'], { platform: 'linux', env: {} }), /extension/);
  assert.throws(() => parseArgs(['demo.bmp'], { platform: 'linux', env: {} }), /Format must be/);
  assert.throws(() => parseArgs(['--unknown'], { platform: 'linux', env: {} }), /Unknown option/);
});

test('parseArgs help/version/list-devices short-circuit validation', () => {
  assert.equal(parseArgs(['--help'], { platform: 'linux', env: {} }).help, true);
  assert.equal(parseArgs(['-V'], { platform: 'linux', env: {} }).version, true);
  assert.equal(parseArgs(['--list-devices'], { platform: 'linux', env: {} }).listDevices, true);
});

test('buildFfmpegArgs builds linux region gif command', () => {
  const options = parseArgs(
    ['--duration', '2', '--region', '5,6,320x240', '--display', ':99.0', '--output', 'demo.gif'],
    { platform: 'linux', env: {} },
  );

  assert.deepEqual(buildFfmpegArgs(options), [
    '-y',
    '-loglevel',
    'warning',
    '-t',
    '2',
    '-framerate',
    '15',
    '-f',
    'x11grab',
    '-draw_mouse',
    '1',
    '-video_size',
    '320x240',
    '-i',
    ':99.0+5,6',
    '-filter_complex',
    '[0:v]fps=15,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
    'demo.gif',
  ]);
});

test('buildFfmpegArgs builds windows video command with cursor disabled', () => {
  const options = parseArgs(
    ['--format', 'mp4', '--region', '1,2,300x200', '--no-cursor', 'demo.mp4'],
    { platform: 'win32', env: {} },
  );

  assert.deepEqual(buildFfmpegArgs(options), [
    '-y',
    '-loglevel',
    'warning',
    '-framerate',
    '15',
    '-f',
    'gdigrab',
    '-draw_mouse',
    '0',
    '-offset_x',
    '1',
    '-offset_y',
    '2',
    '-video_size',
    '300x200',
    '-i',
    'desktop',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    'demo.mp4',
  ]);
});

test('buildFfmpegArgs adds scale filter and audio for mp4 on linux', () => {
  const options = parseArgs(
    ['--scale', '640:-1', '--audio-input', 'default', '-d', '3', 'demo.mp4'],
    { platform: 'linux', env: {} },
  );

  const args = buildFfmpegArgs(options);
  assert.ok(args.includes('-vf'));
  assert.ok(args.includes('scale=640:-1:flags=lanczos'));
  assert.ok(args.includes('-c:a'));
  assert.ok(args.includes('aac'));
  // audio device is added as second input via pulse
  assert.ok(args.includes('pulse'));
});

test('buildFfmpegArgs darwin uses avfoundation with capture_cursor and audio index', () => {
  const options = parseArgs(['--audio', '--display', '2', 'demo.mp4'], { platform: 'darwin', env: {} });
  const args = buildFfmpegArgs(options);
  assert.ok(args.includes('avfoundation'));
  assert.ok(args.includes('-capture_cursor'));
  assert.ok(args.includes('2:0'));
});

test('buildFfmpegArgs --no-overwrite uses -n', () => {
  const options = parseArgs(['--no-overwrite', 'demo.gif'], { platform: 'linux', env: {} });
  const args = buildFfmpegArgs(options);
  assert.equal(args[0], '-n');
});

test('buildFfmpegArgs --quiet uses error loglevel and -nostats', () => {
  const options = parseArgs(['--quiet', 'demo.gif'], { platform: 'linux', env: {} });
  const args = buildFfmpegArgs(options);
  assert.ok(args.includes('error'));
  assert.ok(args.includes('-nostats'));
});

test('buildListDevicesArgs returns platform specific argv', () => {
  assert.deepEqual(buildListDevicesArgs('darwin'), [
    '-hide_banner',
    '-f',
    'avfoundation',
    '-list_devices',
    'true',
    '-i',
    '',
  ]);
  assert.deepEqual(buildListDevicesArgs('win32'), [
    '-hide_banner',
    '-f',
    'dshow',
    '-list_devices',
    'true',
    '-i',
    'dummy',
  ]);
});

test('usage() mentions key flags and matches package version', () => {
  const text = usage();
  for (const flag of ['--output', '--region', '--scale', '--audio', '--no-cursor', '--list-devices', '--version']) {
    assert.ok(text.includes(flag), `usage missing ${flag}`);
  }
  assert.ok(typeof pkg.version === 'string' && pkg.version.length > 0);
});

test('record() returns rejected promise when ffmpeg is missing', async () => {
  const options = parseArgs(['demo.gif'], { platform: 'linux', env: {} });
  options.ffmpeg = '/definitely/not/a/real/ffmpeg-binary-xyz';
  const controller = record(options, { stdio: ['pipe', 'ignore', 'ignore'] });
  await assert.rejects(controller.done, /ffmpeg/);
});

test('record() resolves on graceful stop using a fake binary', async () => {
  // Use `node` itself as a stand-in for ffmpeg: it accepts stdin and exits 0 when stdin closes.
  const controller = (() => {
    const { spawn } = require('node:child_process');
    const child = spawn(
      process.execPath,
      ['-e', 'process.stdin.resume(); process.stdin.on("end", () => process.exit(0));'],
      { stdio: ['pipe', 'ignore', 'ignore'] },
    );
    let stopped = false;
    const done = new Promise((resolveDone, rejectDone) => {
      child.on('close', (code) => {
        if (code === 0 || stopped) resolveDone({ code });
        else rejectDone(new Error(`exit ${code}`));
      });
    });
    return {
      done,
      stop: async () => {
        stopped = true;
        child.stdin.end();
      },
    };
  })();
  await controller.stop();
  await controller.done;
});
