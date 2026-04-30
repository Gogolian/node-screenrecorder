const assert = require('node:assert/strict');
const { test } = require('node:test');

const { buildFfmpegArgs, parseArgs, parseRegion } = require('../src/index');

test('parseRegion parses capture rectangle', () => {
  assert.deepEqual(parseRegion('10,20,640x480'), {
    x: 10,
    y: 20,
    width: 640,
    height: 480,
  });
});

test('parseRegion rejects invalid rectangles', () => {
  assert.throws(() => parseRegion('10,20,0x480'), /width and height/);
  assert.throws(() => parseRegion('10,20,640'), /format/);
});

test('parseArgs infers gif output format', () => {
  const options = parseArgs(['--duration', '3', '--fps', '12', '--output', 'demo.gif']);

  assert.equal(options.output, 'demo.gif');
  assert.equal(options.duration, 3);
  assert.equal(options.fps, 12);
  assert.equal(options.format, 'gif');
});

test('parseArgs validates required values and positive numbers', () => {
  assert.throws(() => parseArgs(['--output']), /requires a value/);
  assert.throws(() => parseArgs(['--fps', '0', 'demo.gif']), /FPS/);
  assert.throws(() => parseArgs(['--duration', '-1', 'demo.gif']), /Duration/);
  assert.throws(() => parseArgs(['recording']), /extension/);
});

test('buildFfmpegArgs builds linux region gif command', () => {
  const options = parseArgs([
    '--duration',
    '2',
    '--region',
    '5,6,320x240',
    '--display',
    ':99.0',
    '--output',
    'demo.gif',
  ]);
  options.platform = 'linux';

  assert.deepEqual(buildFfmpegArgs(options), [
    '-y',
    '-t',
    '2',
    '-framerate',
    '15',
    '-f',
    'x11grab',
    '-video_size',
    '320x240',
    '-i',
    ':99.0+5,6',
    '-filter_complex',
    '[0:v]fps=15,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse',
    'demo.gif',
  ]);
});

test('buildFfmpegArgs builds windows video command', () => {
  const options = parseArgs(['--format', 'mp4', '--region', '1,2,300x200', 'demo.mp4']);
  options.platform = 'win32';

  assert.deepEqual(buildFfmpegArgs(options), [
    '-y',
    '-framerate',
    '15',
    '-f',
    'gdigrab',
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
    '-pix_fmt',
    'yuv420p',
    'demo.mp4',
  ]);
});
