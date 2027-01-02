// Generic Short: renders any spec exported by `python3 engine/make_video.py SPEC OUT --export` (props.json).
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, staticFile, Easing} from 'remotion';
import {setTheme, Background, Captions, Progress, Timer, Sfx, useT, springAt, clamp, W, FONT} from './kit';
import {styleFor, sceneStyle, loud} from './transitions';
import {REGISTRY, heightOf, sfxFor, El} from './elements';

export type Scene = {id: string; start: number; end: number; timer: [number, number] | null; timer_label: string; transition?: string; cut?: string; show: El[]};
export type ShortProps = {id: string; total: number; theme?: string; sfx?: boolean; meta: any; scenes: Scene[]; lines: any[]};

const AREA_TOP = 190, AREA_BOT = 1440, AREA_BOT_TIMER = 1165, TIMER_Y = 1300, GAP = 40;

// auto-fit layout: stack flow elements in the content area and scale them up (to fill the frame) or down (to fit)
// widest drawn content per type (px) -> caps how far an element may be scaled up without clipping
const WIDTH: Record<string, number> = {graph: 1060, numberline: 1060, ladder: 1060, ramp: 1040, crane: 1040, coaster: 1040, roadhill: 1040, safeladder: 1040, hill: 1080, crowd: 1000, lineup: 1040, price: 1010, outline: 1040, pizza: 780, clock: 780, chocolate: 860, simplify: 1000, taxi: 1060, savings: 1060, notes: 1040, growth: 1040, share: 1000, choice: 1010, bar: 900,
  rows: 880, steps: 880, triangle: 900, bag: 860, coins: 900, spinner: 760, grid: 900};
const layout = (sc: Scene) => {
  const flow = sc.show.filter((e) => e.y === undefined);
  const hs = flow.map(heightOf); const total = hs.reduce((a, b) => a + b, 0) + GAP * Math.max(0, flow.length - 1);
  const bot = sc.timer ? AREA_BOT_TIMER : AREA_BOT, area = bot - AREA_TOP;
  const s = clamp(area / Math.max(1, total), 0.5, 1.35);
  const ss = flow.map((e) => Math.min(s, Math.max(1, 1040 / (WIDTH[e.type] || 800))));
  const used = hs.reduce((a, h, i) => a + h * ss[i], 0) + GAP * s * Math.max(0, flow.length - 1);
  let y = AREA_TOP + Math.max(0, (area - used) / 2);
  const pos = new Map<El, {cy: number; s: number; h: number}>();
  flow.forEach((e, i) => { pos.set(e, {cy: y + (hs[i] * ss[i]) / 2, s: ss[i], h: hs[i]}); y += hs[i] * ss[i] + GAP * s; });
  sc.show.forEach((e) => { if (e.y !== undefined) pos.set(e, {cy: e.y, s: 1, h: heightOf(e)}); });
  return pos;
};

const ElementView: React.FC<{e: El; cy: number; s: number; h: number}> = ({e, cy, s, h}) => {
  const {t, f, fps} = useT();
  if (t < e.at - 1e-3 || t >= e.until + 0.25) return null;
  const C = REGISTRY[e.type]; if (!C) return null;
  const anim = e.anim ?? 'pop', k = springAt(f, fps, e.at, {damping: 12, stiffness: 170, mass: 0.7});
  const out = t >= e.until ? clamp((e.until + 0.25 - t) / 0.25) : 1;
  let sc = 1, op = 1, dx = 0;
  if (anim === 'pop') { sc = 0.6 + 0.4 * k; op = clamp(k * 2.5); }
  else if (anim === 'fade') op = Easing.out(Easing.cubic)(clamp((t - e.at) / 0.35));
  else if (anim === 'slide') { dx = (1 - Easing.out(Easing.cubic)(clamp((t - e.at) / 0.4))) * 160; op = clamp((t - e.at) / 0.3); }
  return (
    <div style={{position: 'absolute', left: 0, top: cy - h / 2, width: W, height: h, display: 'flex', alignItems: 'center', justifyContent: 'center',
      transform: `translateX(${dx}px) scale(${s * sc})`, opacity: op * out}}>
      <C e={e} h={h} />
    </div>
  );
};

const SceneView: React.FC<{sc: Scene; into?: string; out?: string; still?: boolean}> = ({sc, into, out, still}) => {
  const {t} = useT();
  const pos = layout(sc);
  // camera: gentle push-in across the scene; the cut itself comes from the theme's transition styles
  const push = still ? 1 : 1 + 0.035 * clamp((t - sc.start) / Math.max(1, sc.end - sc.start));
  return (
    <AbsoluteFill style={sceneStyle(t, sc.start, sc.end, into, out)}><AbsoluteFill style={{transform: `scale(${push})`, transformOrigin: '50% 45%'}}>
      {sc.show.map((e, i) => { const p = pos.get(e)!; return <ElementView key={i} e={e} cy={p.cy} s={p.s} h={p.h} />; })}
      {sc.timer && <Timer a={sc.timer[0]} b={sc.timer[1]} y={TIMER_Y} label={sc.timer_label} />}
    </AbsoluteFill></AbsoluteFill>
  );
};

export const Short: React.FC<ShortProps> = (p) => {
  setTheme(p.theme);      // before anything below is drawn
  const {t} = useT();
  const [h] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([
      new FontFace('Fredoka', `url(${staticFile('fonts/fredoka-latin-700-normal.woff')})`, {weight: '700'}).load(),
      new FontFace('Fredoka', `url(${staticFile('fonts/fredoka-latin-600-normal.woff')})`, {weight: '600'}).load(),
    ]).then((fs) => { fs.forEach((x) => (document as any).fonts.add(x)); continueRender(h); });
  }, [h]);
  const sfx = React.useMemo(() => {
    if (p.sfx === false) return [];                                  // voice only
    const ev: {at: number; src: string; vol: number}[] = [];
    p.scenes.forEach((sc, si) => {
      if (si > 0 && loud(styleFor(p.theme, si, sc.transition))) ev.push({at: sc.start - 0.15, src: 'whoosh', vol: 0.22});
      sc.show.forEach((e) => ev.push(...sfxFor(e)));
      if (sc.timer) for (let i = 0; i < Math.floor(sc.timer[1] - sc.timer[0]); i++) ev.push({at: sc.timer[0] + 0.1 + i, src: 'tick', vol: 0.45});
    });
    ev.sort((a, b) => a.at - b.at);
    // thin out: never two effects within 0.35 s (spinner ticks may run at 0.06 s), dings at most one per second
    const kept: typeof ev = []; let lastAny = -9, lastDing = -9;
    for (const x of ev) {
      if (x.src === 'ding') { if (x.at - lastDing < 1.0) continue; lastDing = x.at; }
      else if (x.src !== 'tick' && x.at - lastAny < 0.35) continue;
      kept.push(x); lastAny = x.at;
    }
    return kept.map((x, i) => <Sfx key={i} at={x.at} src={x.src} vol={x.vol} />);
  }, [p]);
  const cutIn = (i: number) => (i > 0 && i < p.scenes.length && p.scenes[i].cut !== 'none' ? styleFor(p.theme, i, p.scenes[i].transition) : undefined); // "cut": "none" = the picture carries on
  const still = p.scenes.some((s) => s.cut === 'none');
  return (
    <AbsoluteFill style={{fontFamily: FONT}}>
      <Background />
      {p.scenes.map((sc, i) => (t >= sc.start - 0.02 && t < sc.end + 0.02) && <SceneView key={i} sc={sc} still={still} into={cutIn(i)}
        out={cutIn(i + 1)} />)}
      <Progress total={p.total} />
      <Captions lines={p.lines} />
      <Audio src={staticFile(`run/${p.id}/voice.wav`)} />
      {sfx}
    </AbsoluteFill>
  );
};
