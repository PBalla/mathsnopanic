#!/usr/bin/env node
// Render a Short from out/<id>/props.json (made by `python3 engine/make_video.py SPEC out/<id> --export`).
//   node remotion/render.mjs out/<id> --stills   -> out/<id>/contact.jpg (QA frames: each scene's end + each timer)
//   node remotion/render.mjs out/<id>            -> out/<id>/video.mp4
// Runs long (about 25 s of render per second of video): start it in the background and poll.
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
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

const chrome = process.env.CHROME || ['/opt/pw-browsers/chromium-1243/chrome-linux64/chrome'].find((p) => fs.existsSync(p));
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
  let last = -1;
  await renderMedia({
    serveUrl, composition, inputProps: props, codec: 'h264', crf: 19, x264Preset: 'veryfast', browserExecutable: chrome,
    outputLocation: path.join(out, 'video.tmp.mp4'), concurrency: 1,   // >1 makes this Chromium return tiled frames
    onProgress: ({progress}) => { const p = Math.floor(progress * 20); if (p !== last) { last = p; console.log(`render ${p * 5}%`); } },
  });
  fs.renameSync(path.join(out, 'video.tmp.mp4'), path.join(out, 'video.mp4'));
  console.log('video:', path.join(out, 'video.mp4'));
}
