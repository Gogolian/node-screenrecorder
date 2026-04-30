'use strict';

const { parseArgs, parseRegion, parseScale, SUPPORTED_FORMATS } = require('./parseArgs');
const { buildFfmpegArgs, buildInputArgs, buildOutputArgs, buildListDevicesArgs } = require('./ffmpeg');
const { record, runRecording, listDevices } = require('./record');
const { main, usage } = require('./cli');

module.exports = {
  // Argument parsing
  parseArgs,
  parseRegion,
  parseScale,
  SUPPORTED_FORMATS,
  // ffmpeg argv builders
  buildFfmpegArgs,
  buildInputArgs,
  buildOutputArgs,
  buildListDevicesArgs,
  // Process orchestration / programmatic API
  record,
  runRecording,
  listDevices,
  // CLI helpers
  main,
  usage,
};
