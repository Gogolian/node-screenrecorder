'use strict';

const { spawn } = require('node:child_process');
const { mkdir, access } = require('node:fs/promises');
const { dirname, resolve } = require('node:path');

const { buildFfmpegArgs, buildListDevicesArgs } = require('./ffmpeg');

// ffmpeg returns 255 when interrupted via stdin 'q' / SIGINT on some platforms.
const FFMPEG_INTERRUPTED_EXIT_CODE = 255;

async function ensureOutputDir(output) {
  const dir = dirname(resolve(output));
  await mkdir(dir, { recursive: true });
}

function wrapSpawnError(error, ffmpeg) {
  if (error && error.code === 'ENOENT') {
    const wrapped = new Error(
      `Could not find ffmpeg executable "${ffmpeg}". Install ffmpeg or set --ffmpeg / FFMPEG_PATH.`,
    );
    wrapped.cause = error;
    return wrapped;
  }
  return error;
}

/**
 * Start an ffmpeg recording. Returns a controller with:
 *  - `done`: Promise that resolves when ffmpeg exits successfully
 *  - `stop()`: gracefully stop recording (sends `q` to ffmpeg's stdin)
 *  - `kill(signal?)`: forcefully terminate the ffmpeg process
 *  - `pid`: the underlying process id
 *  - `args`: the resolved ffmpeg argv (useful for logging/tests)
 *
 * @param {object} options Parsed options object (see parseArgs).
 * @param {object} [io] Optional stdio override, used in tests.
 */
function record(options, io = {}) {
  const args = buildFfmpegArgs(options);
  const stdio = io.stdio || (options.quiet ? ['pipe', 'ignore', 'inherit'] : ['pipe', 'inherit', 'inherit']);

  let child;
  try {
    child = spawn(options.ffmpeg, args, { stdio });
  } catch (error) {
    return {
      args,
      pid: undefined,
      done: Promise.reject(wrapSpawnError(error, options.ffmpeg)),
      stop: async () => {},
      kill: () => false,
    };
  }

  let stopped = false;
  const done = new Promise((resolveDone, rejectDone) => {
    child.on('error', (error) => rejectDone(wrapSpawnError(error, options.ffmpeg)));
    child.on('close', (code, signal) => {
      // ffmpeg exits with non-zero when interrupted; treat a graceful stop as success.
      if (code === 0 || (stopped && (code === FFMPEG_INTERRUPTED_EXIT_CODE || signal === 'SIGINT' || signal === 'SIGTERM'))) {
        resolveDone({ code, signal });
      } else if (code === null) {
        rejectDone(new Error(`ffmpeg terminated by signal ${signal}.`));
      } else {
        rejectDone(new Error(`ffmpeg exited with code ${code}.`));
      }
    });
  });

  async function stop() {
    if (stopped || child.exitCode !== null) return;
    stopped = true;
    if (child.stdin && !child.stdin.destroyed) {
      try {
        child.stdin.write('q');
        child.stdin.end();
        return;
      } catch {
        // fall through to signal-based stop
      }
    }
    child.kill('SIGINT');
  }

  function kill(signal = 'SIGTERM') {
    stopped = true;
    return child.kill(signal);
  }

  return { args, pid: child.pid, done, stop, kill };
}

async function runRecording(options) {
  await ensureOutputDir(options.output);

  const controller = record(options);
  const onSigint = () => {
    controller.stop();
  };
  process.on('SIGINT', onSigint);
  process.on('SIGTERM', onSigint);
  try {
    await controller.done;
  } finally {
    process.off('SIGINT', onSigint);
    process.off('SIGTERM', onSigint);
  }
}

function listDevices(options) {
  const args = buildListDevicesArgs(options.platform);
  return new Promise((resolveList, rejectList) => {
    const child = spawn(options.ffmpeg, args, { stdio: ['ignore', 'inherit', 'inherit'] });
    child.on('error', (error) => rejectList(wrapSpawnError(error, options.ffmpeg)));
    // ffmpeg returns non-zero from list-device probes; treat any close as success.
    child.on('close', () => resolveList());
  });
}

module.exports = {
  record,
  runRecording,
  listDevices,
  ensureOutputDir,
};
