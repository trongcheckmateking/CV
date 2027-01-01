// Local companion for a fixed camera. No HTTP listener or remote access to files.
import { parseArgs } from 'node:util';
import { spawn } from 'node:child_process';
import { mkdirSync, statSync, appendFileSync, renameSync, realpathSync } from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';
import { build } from 'esbuild';
import { withApp } from './browser.js';
import { labels } from '../src/core/watch.js';

export function input(file, env) {
  if (file) {
    const path = realpathSync(file);
    if (!statSync(path).isFile()) throw Error('Cần tệp video.');
    return ['-re', '-protocol_whitelist', 'file,pipe', '-i', path];
  }
  let url;
  try {
    url = new URL(env.SAFE_RTSP);
  } catch {
    throw Error('Cần SAFE_RTSP hoặc --file.');
  }
  if (!['rtsp:', 'rtsps:'].includes(url.protocol) || !url.hostname)
    throw Error('Cần địa chỉ RTSP.');
  return ['-rtsp_transport', 'tcp', '-timeout', '8000000', '-i', url.href];
}
export function messenger(enabled, env, post = fetch) {
  if (!enabled) return;
  const { SAFE_BOT_TOKEN: token, SAFE_CHAT_ID: chat_id } = env;
  if (!/^\d+:[\w-]+$/.test(token ?? '') || !/^-?\d+$/.test(chat_id ?? ''))
    throw Error('Thiếu cấu hình thông báo.');
  const last = new Map(),
    pending = [];
  let active = false;
  async function drain() {
    active = true;
    while (pending.length) {
      const text = pending.shift();
      try {
        const res = await post('https://api.telegram.org/bot' + token + '/sendMessage', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id, text }),
          signal: AbortSignal.timeout(4500),
          redirect: 'error',
        });
        if (!res.ok || !(await res.json()).ok) throw Error();
      } catch {
        console.warn('Không gửi được thông báo. Kiểm tra nhật ký tại máy.');
      }
    }
    active = false;
  }
  return (event, now = Date.now()) => {
    if (!['fall', 'still', 'lost', 'carry', 'signal'].includes(event.kind)) return;
    const key = event.kind + '/' + (event.id ?? event.item ?? '');
    for (const [k, t] of last) if (now - t >= 30000) last.delete(k);
    if (last.has(key) || pending.length >= 8) return;
    last.set(key, now);
    pending.push(
      'SafeVision · ' +
        labels[event.kind] +
        (event.id ? ' · #' + event.id : '') +
        '. Kiểm tra tại chỗ.',
    );
    if (!active) return drain();
  };
}
// Only FFmpeg's MJPEG encoder feeds this parser. Discard malformed or oversized output.
export function jpegReader(accept) {
  let buf = Buffer.alloc(0);
  return (data) => {
    buf = Buffer.concat([buf, data]);
    if (buf.length > 4 * 1024 * 1024) {
      buf = Buffer.alloc(0);
      return;
    }
    for (;;) {
      const stop = buf.indexOf(Buffer.from([255, 217]));
      if (stop < 0) return;
      const frame = buf.subarray(0, stop + 2);
      buf = buf.subarray(stop + 2);
      if (frame[0] === 255 && frame[1] === 216) accept(frame);
    }
  };
}
export function journal(entry) {
  const file = 'runs/watch/current.ndjson';
  mkdirSync('runs/watch', { recursive: true, mode: 0o700 });
  if (statSync(file, { throwIfNoEntry: false })?.size >= 1024 * 1024)
    renameSync(file, 'runs/watch/previous.ndjson');
  const line = JSON.stringify({ utc: new Date().toISOString(), ...entry });
  appendFileSync(file, line + '\n', { mode: 0o600 });
  console.log(line);
}
async function run() {
  const { values: v } = parseArgs({
    options: {
      file: { type: 'string' },
      seconds: { type: 'string' },
      items: { type: 'boolean' },
      'low-light': { type: 'boolean' },
      sequence: { type: 'boolean' },
      telegram: { type: 'boolean' },
      fixed: { type: 'boolean' },
      loop: { type: 'boolean' },
    },
  });
  const seconds = Number(v.seconds ?? Infinity);
  if (!(seconds > 0) || (v.loop && !v.file)) throw Error('Sai tham số.');
  const source = input(v.file, process.env),
    send = messenger(v.telegram, process.env);
  // Do not pass notification credentials or the camera variable to Chromium/FFmpeg.
  for (const k of ['SAFE_BOT_TOKEN', 'SAFE_CHAT_ID', 'SAFE_RTSP']) delete process.env[k];
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
 import {createWatch} from './src/browser/watch.js';
 let step,size;
 // Warm the shared WASM sessions before opening the stream. This
 // disposable watcher owns all temporary trackers, clocks and room state.
 export async function warm({items,adaptive}){
   const sample=document.createElement('canvas');
   sample.width=320;sample.height=180;
   const prime=await createWatch(320,180,{items,adaptive});
   await prime(sample,0);
 }
 export async function consume({data,at,clock,reset,items,adaptive,lowLight,profile}){
 const jpeg=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
 const img=await createImageBitmap(new Blob([jpeg],{type:'image/jpeg'}));
 try{
 const key=img.width+'x'+img.height;
 if(reset||key!==size){step=await createWatch(img.width,img.height,{items,adaptive,lowLight,profile});size=key}
 const q=await step(img,at,clock);
 return q?{parallel:q.parallel,parallelCrop:q.parallelCrop,passes:q.passes,events:q.events.map(({kind,id,item,source,reason,evidence})=>({kind,id,item,source,reason,evidence}))}:null;
 }finally{img.close()}
 }`,
    },
    format: 'iife',
    globalName: 'LocalWatch',
    write: false,
    bundle: true,
  });
  let stop = false,
    child;
  const finish = () => {
    stop = true;
    child?.kill('SIGTERM');
  };
  process.on('SIGTERM', finish);
  process.on('SIGINT', finish);
  await withApp(async ({ page }) => {
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.evaluate((options) => window.LocalWatch.warm(options), {
      items: !!v.items,
      adaptive: !v.fixed,
    });
    if (stop) return;
    const start = performance.now(),
      elapsed = () => (performance.now() - start) / 1000;
    let reconnects = 0,
      frames = 0,
      dropped = 0,
      processed = 0,
      skipped = 0,
      cropWorkerRuns = 0,
      posePasses = 0,
      objectRuns = 0,
      workerRuns = 0,
      totalMs = 0,
      peakDelay = 0,
      observed = 0,
      alarms = 0,
      next = 10;
    function report(state) {
      journal({
        state,
        seconds: +elapsed().toFixed(2),
        observed: +observed.toFixed(2),
        frames,
        processed,
        dropped,
        skipped,
        pending: frames - processed - dropped - skipped,
        cropWorkerRuns,
        posePasses,
        objectRuns,
        workerRuns,
        avgMs: processed ? Math.round(totalMs / processed) : 0,
        maxDelayMs: Math.round(peakDelay * 1000),
        reconnects,
        alarms,
      });
    }
    report('start');
    while (!stop && elapsed() < seconds) {
      let latest,
        wake,
        ended = false,
        failed = false,
        reset = true,
        previous,
        last = elapsed(),
        received = 0;
      child = spawn(
        'ffmpeg',
        [
          '-hide_banner',
          '-loglevel',
          'error',
          '-nostdin',
          ...(v.loop ? ['-stream_loop', '-1'] : []),
          ...source,
          '-an',
          '-vf',
          'fps=8,scale=min(896\\,iw):-2',
          '-threads',
          '1',
          '-c:v',
          'mjpeg',
          '-q:v',
          '3',
          '-f',
          'image2pipe',
          'pipe:1',
        ],
        { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true },
      );
      child.on('error', () => {
        failed = true;
        ended = true;
        wake?.();
      });
      child.on('close', (code) => {
        failed ||= code !== 0;
        ended = true;
        wake?.();
      });
      child.stdout.on(
        'data',
        jpegReader((frame) => {
          if (latest) dropped++;
          frames++;
          received++;
          last = elapsed();
          // FFmpeg resamples at exactly 8 Hz. Pipe deliveries can arrive in bursts.
          latest = { frame, at: last, clock: (received - 1) / 8 };
          wake?.();
        }),
      );
      try {
        while (!stop && elapsed() < seconds && (!ended || latest)) {
          if (elapsed() - last > 12) {
            failed = true;
            break;
          }
          if (!latest) {
            // Wake immediately on a new frame, but also check for timeout or shutdown.
            await new Promise((resolve) => {
              const timer = setTimeout(resolve, 100);
              wake = () => {
                clearTimeout(timer);
                resolve();
              };
            });
            wake = undefined;
            continue;
          }
          const sample = latest;
          latest = null;
          const gap = sample.at - previous;
          if (gap > 1.6) {
            reset = true;
            journal({ kind: 'signal', gap: +gap.toFixed(2) });
            send?.({ kind: 'signal' });
          }
          const started = performance.now();
          const result = await page.evaluate((s) => window.LocalWatch.consume(s), {
            data: sample.frame.toString('base64'),
            at: sample.at,
            clock: sample.clock,
            reset,
            items: !!v.items,
            adaptive: !v.fixed,
            lowLight: !!v['low-light'],
            profile: v.sequence ? 'sequence' : 'auto',
          });
          reset = false;
          if (!result) {
            skipped++;
            continue;
          }
          totalMs += performance.now() - started;
          peakDelay = Math.max(peakDelay, elapsed() - sample.at);
          if (result.parallelCrop) cropWorkerRuns++;
          posePasses =
            result.passes == null ? null : posePasses == null ? null : posePasses + result.passes;
          if (result.parallel !== undefined) objectRuns++;
          if (result.parallel) workerRuns++;
          if (gap > 0 && gap <= 0.65) observed += gap;
          previous = sample.at;
          processed++;
          for (const event of result.events) {
            if (event.kind === 'fall') alarms++;
            journal({
              kind: event.kind,
              id: event.id,
              item: event.item,
              source: event.source,
              reason: event.reason,
              evidence: event.evidence,
              at: +sample.at.toFixed(2),
            });
            send?.(event);
          }
          if (elapsed() >= next) {
            report('watch');
            next = elapsed() + 10;
          }
        }
      } finally {
        if (!ended) child.kill('SIGKILL');
      }
      if (stop || elapsed() >= seconds) break;
      if (v.file) {
        if (failed || !received) throw Error('Không đọc được video.');
        break;
      }
      reconnects++;
      report('disconnected');
      send?.({ kind: 'signal' });
      const retry = elapsed() + Math.min(30, 2 ** Math.min(5, reconnects - 1));
      while (!stop && elapsed() < Math.min(retry, seconds)) await pause(100);
    }
    report('stop');
    if (!processed) throw Error('Không có mẫu hợp lệ.');
  });
}
if (import.meta.main)
  run().catch(() => {
    console.error(
      'Không thể hoàn thành phiên. Kiểm tra nguồn, FFmpeg, Chrome, cấu hình và dung lượng đĩa.',
    );
    process.exitCode = 1;
  });
