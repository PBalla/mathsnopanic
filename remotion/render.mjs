#!/usr/bin/env node
// Render a Short from out/<id>/props.json (made by `python3 engine/make_video.py SPEC out/<id> --export`).
//   node remotion/render.mjs out/<id> --stills   -> out/<id>/contact.jpg (QA frames: each scene's end + each timer)
//   node remotion/render.mjs out/<id>            -> out/<id>/video.mp4
// The frames are split between WORKERS browsers (default: one per CPU, at most 4), then joined with uncompressed
// sound, which is set to -14 LUFS. Still runs for minutes (about 7 s per second of video on 2 CPUs): start it in the background and poll.
import {bundle} from '@remotion/bundler';
import {openBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(process.argv[2]);
const stills = process.argv.includes('--stills');
const props = JSON.parse(fs.readFileSync(path.join(out, 'props.json'), 'utf8'));
const run = path.join(here, 'public', 'run', props.id);
fs.mkdirSync(run, {recursive: true});
fs.copyFileSync(path.join(out, 'voice.wav'), path.join(run, 'voice.wav'));

// newest pre-installed Chromium (its version number changes with the machine image); none -> Remotion downloads its own
const PW = '/opt/pw-browsers';
const chrome = process.env.CHROME || (fs.existsSync(PW) ? fs.readdirSync(PW) : []).filter((d) => /^chromium-\d+$/.test(d))
  .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1])).map((d) => path.join(PW, d, 'chrome-linux64', 'chrome')).find((p) => fs.existsSync(p));
const LUFS = -14, TRUE_PEAK = -1.5;
const serveUrl = await bundle({entryPoint: path.join(here, 'src', 'index.ts')});
const composition = await selectComposition({serveUrl, id: 'Short', inputProps: props, browserExecutable: chrome});

if (stills) {
  const shots = [];
  for (const sc of props.scenes) {
    if (sc.timer) shots.push([sc.id, sc.timer[0] + 0.6]);
    shots.push([sc.id, sc.end - 0.3]);
  }
  const dir = path.join(out, 'stills'); fs.mkdirSync(dir, {recursive: true});
  const files = [];
  for (const [id, t] of shots) {
    const f = path.join(dir, `${String(files.length).padStart(2, '0')}_${id}_${t.toFixed(1)}.png`);
    await renderStill({serveUrl, composition, inputProps: props, frame: Math.round(t * 30), output: f, browserExecutable: chrome, scale: 0.25});
    files.push(f);
  }
  execFileSync('python3', ['-c', `
import sys, math
from PIL import Image, ImageDraw
fs = sys.argv[1:]; cols = 6; tw, th = 270, 480
sheet = Image.new('RGB', (cols * tw, math.ceil(len(fs) / cols) * (th + 30)), (0, 0, 0)); d = ImageDraw.Draw(sheet)
for i, f in enumerate(fs):
    x, y = (i % cols) * tw, (i // cols) * (th + 30); sheet.paste(Image.open(f).convert('RGB').resize((tw, th)), (x, y))
    lab = f.rsplit('/', 1)[1][3:-4].replace('_', ' @', 1); d.text((x + 6, y + th + 6), lab + 's', fill=(255, 255, 255))
sheet.save('${path.join(out, 'contact.jpg')}', quality=88)`, ...files]);
  console.log('contact sheet:', path.join(out, 'contact.jpg'));
} else {
  const tmp = path.join(out, 'parts'); fs.rmSync(tmp, {recursive: true, force: true}); fs.mkdirSync(tmp, {recursive: true});
  const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
  const N = composition.durationInFrames, workers = Math.max(1, Math.min(4, Number(process.env.WORKERS) || os.cpus().length));
  const cuts = Array.from({length: workers + 1}, (_, i) => Math.round((N * i) / workers));
  const done = Array(workers).fill(0); let last = -1;
  const report = () => { const p = Math.floor((done.reduce((a, b) => a + b, 0) / workers) * 20); if (p > last) { last = p; console.log(`render ${p * 5}%`); } };
  // one browser per part and one frame at a time in each: concurrency > 1 inside a browser makes this Chromium return tiled frames
  const parts = await Promise.all(done.map(async (_, i) => {
    const f = path.join(tmp, `part${i}.mp4`);
    const browser = await openBrowser('chrome', {browserExecutable: chrome});
    try {
      await renderMedia({
        serveUrl, composition, inputProps: props, codec: 'h264', crf: 19, x264Preset: 'veryfast', puppeteerInstance: browser, browserExecutable: chrome,
        outputLocation: f, concurrency: 1, audioCodec: 'pcm-16', separateAudioTo: f.replace('.mp4', '.wav'), enforceAudioTrack: true, frameRange: [cuts[i], cuts[i + 1] - 1],
        onProgress: ({progress}) => { done[i] = progress; report(); },
      });
    } finally { await browser.close({silent: true}); }
    return f;
  }));
  const list = (ext) => { const l = path.join(tmp, `${ext}.txt`); fs.writeFileSync(l, parts.map((f) => `file '${path.basename(f, '.mp4')}.${ext}'`).join('\n')); return l; };
  ff('-f', 'concat', '-i', list('mp4'), '-f', 'concat', '-i', list('wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
    // the parts' timestamps are rounded to milliseconds: put every frame back on the exact 30 fps grid
    '-bsf:v', 'setts=pts=round(PTS*TB*30)*3000:dts=round(DTS*TB*30)*3000:duration=3000:time_base=1/90000', '-video_track_timescale', '90000',
    '-af', `loudnorm=I=${LUFS}:TP=${TRUE_PEAK}:LRA=11`, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', path.join(out, 'video.tmp.mp4'));
  const frames = parseInt(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', path.join(out, 'video.tmp.mp4')]).toString(), 10);
  if (frames !== N) throw new Error(`joined video has ${frames} frames, expected ${N}`);
  fs.renameSync(path.join(out, 'video.tmp.mp4'), path.join(out, 'video.mp4'));
  fs.rmSync(tmp, {recursive: true, force: true});
  console.log('video:', path.join(out, 'video.mp4'));
}
