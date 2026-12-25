// Shared house style + helpers for the Maths No Panic renderer.
import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import THEMES from './themes.json';

export const FPS = 30;
export const W = 1080, H = 1920;
// theme-dependent colours: live bindings, set once per render by setTheme(). INK = text, OBJ_INK = dark parts of physical objects
export const OBJ_INK = '#1d2a4a';
export let INK = OBJ_INK, MUTED = '#6b7390', SURF: string[] = ['#ffffff', '#f7efe3'], SOFT = '';
let THEME: any = (THEMES as any).paper, THEME_NAME = 'paper';
export const setTheme = (name?: string) => {
  THEME_NAME = name && (THEMES as any)[name] ? name : 'paper'; THEME = (THEMES as any)[THEME_NAME];
  INK = THEME.ink; MUTED = THEME.muted; SURF = THEME.surface;
  SOFT = THEME.dark ? '0 20px 40px rgba(0,0,0,.38), inset 0 3px 0 rgba(255,255,255,.16)' : '0 20px 40px rgba(70,45,20,.16), inset 0 3px 0 rgba(255,255,255,.9)';
};
export const FONT = 'Fredoka, sans-serif';
export const SHADOW = 'drop-shadow(0 26px 34px rgba(70,45,20,.20)) drop-shadow(0 6px 10px rgba(70,45,20,.12))';

// colour tokens (names used by specs) -> [light, base, dark]
export const PAL: Record<string, string[]> = {
  red: ['#ff6b7f', '#e2304a', '#a3162c'],
  pink: ['#ff7aa2', '#ea3c72', '#a8194a'],
  cyan: ['#6aa8ff', '#2e78eb', '#1a4fa8'],
  blue: ['#6aa8ff', '#2e78eb', '#1a4fa8'],
  yellow: ['#ffe27a', '#fac428', '#c28c00'],
  orange: ['#ffb36b', '#ff8a1f', '#c25a00'],
  lime: ['#4fcf88', '#1a8f4e', '#11683a'],
  green: ['#4fcf88', '#1a8f4e', '#11683a'],
  purple: ['#b79bff', '#7c5cf0', '#4f32b8'],
  white: ['#3a4c82', OBJ_INK, '#0f1830'],
  muted: ['#9aa1b8', '#6b7390', '#4a5170'],
  dim: ['#e9dfd0', '#d8ccb9', '#b8aa94'],
};
export const pal = (c?: string, d = 'lime') => PAL[c || d] || PAL[d];
export const col = (c?: string, d = 'white'): string => { // text colour, readable on this theme's background and cards
  const n = c && PAL[c] ? c : d, k = n === 'green' ? 'lime' : n === 'blue' ? 'cyan' : n;
  return k === 'white' ? INK : k === 'muted' ? MUTED : THEME.text[k] || PAL[n][1];
};
setTheme('paper');

// ---------------------------------------------------------------- time
export const useT = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return {f, fps, t: f / fps};
};
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ease = (x: number) => Easing.out(Easing.cubic)(clamp(x));
export const springAt = (f: number, fps: number, at: number, cfg: any = {damping: 11, stiffness: 160, mass: 0.7}) =>
  at === undefined || at === null ? 1 : spring({frame: f - Math.round(at * fps), fps, config: cfg});

// ---------------------------------------------------------------- sound
export const Sfx: React.FC<{at: number; src: string; vol?: number}> = ({at, src, vol = 0.5}) => {
  const {fps} = useVideoConfig();
  if (at === undefined || at === null || isNaN(at)) return null;
  return (
    <Sequence from={Math.max(0, Math.round(at * fps))} durationInFrames={Math.round(1.3 * fps)} layout="none">
      <Audio src={staticFile(`sfx/${src}.wav`)} volume={vol} />
    </Sequence>
  );
};

// ---------------------------------------------------------------- backgrounds: one per theme, all with slow moving light
const Blob: React.FC<{x: number; y: number; r: number; c: string; sp: number; ph: number; o?: number}> = ({x, y, r, c, sp, ph, o = 0.55}) => {
  const {t} = useT();
  return <div style={{position: 'absolute', left: x + Math.sin(t * sp + ph) * 60 - r, top: y + Math.cos(t * sp * 0.8 + ph) * 50 - r, width: r * 2, height: r * 2, borderRadius: '50%',
    background: `radial-gradient(circle, ${c} 0%, ${c}00 70%)`, opacity: o}} />;
};
const Ball: React.FC<{x: number; y: number; r: number; c: string[]; ph: number; o?: number}> = ({x, y, r, c, ph, o = 1}) => {
  const {t} = useT();
  return <div style={{position: 'absolute', left: x - r + Math.sin(t * 0.5 + ph) * 26, top: y - r + Math.cos(t * 0.6 + ph) * 34, width: r * 2, height: r * 2, borderRadius: '50%', opacity: o,
    background: `radial-gradient(circle at 34% 28%, ${c[0]}, ${c[1]} 60%, ${c[2]})`, boxShadow: `0 ${r * 0.3}px ${r * 0.5}px rgba(20,20,60,.18)`}} />;
};
const Doodle: React.FC<{x: number; y: number; s: number; rot: number; children: React.ReactNode}> = ({x, y, s, rot, children}) => {
  const {t} = useT();
  return <div style={{position: 'absolute', left: x, top: y, fontFamily: FONT, fontWeight: 600, fontSize: s, color: '#fff', opacity: 0.13, transform: `rotate(${rot + Math.sin(t * 0.7 + x) * 4}deg)`}}>{children}</div>;
};
export const Background: React.FC = () => {
  const {t} = useT();
  switch (THEME_NAME) {
    case 'chalkboard': return <AbsoluteFill style={{background: 'radial-gradient(110% 80% at 50% 42%, #3a6b52 0%, #2a4d3b 55%, #1c3427 100%)'}}>
      <Blob x={300} y={500} r={420} c="#7fb496" sp={0.25} ph={0} o={0.28} /><Blob x={820} y={1300} r={460} c="#8fc0a4" sp={0.2} ph={2} o={0.22} />
      <Doodle x={50} y={90} s={90} rot={-12}>√9</Doodle><Doodle x={900} y={110} s={110} rot={14}>+</Doodle><Doodle x={880} y={1640} s={110} rot={10}>÷</Doodle><Doodle x={70} y={1660} s={86} rot={-8}>x = ?</Doodle>
      <div style={{position: 'absolute', inset: 0, border: '20px solid #a8713c', boxShadow: 'inset 0 0 0 5px #6f451f, inset 0 14px 34px 8px rgba(0,0,0,.45)'}} />
    </AbsoluteFill>;
    case 'notebook': return <AbsoluteFill style={{background: '#fbf7ec'}}>
      <AbsoluteFill style={{background: 'repeating-linear-gradient(180deg, transparent 0 61px, #bfd6ee 61px 64px)', backgroundPosition: '0 58px'}} />
      <div style={{position: 'absolute', left: 58, top: 0, width: 5, height: H, background: '#f0a0a0'}} />
      {[300, 960, 1620].map((y) => <div key={y} style={{position: 'absolute', left: 10, top: y - 18, width: 36, height: 36, borderRadius: 18, background: '#cfc6b0', boxShadow: 'inset 0 6px 8px rgba(60,40,10,.45)'}} />)}
      <Blob x={860} y={420} r={420} c="#ffe9a8" sp={0.3} ph={1} o={0.5} />
      <AbsoluteFill style={{background: 'linear-gradient(100deg, rgba(90,60,20,.14) 0%, transparent 9%, transparent 92%, rgba(90,60,20,.10) 100%)'}} />
    </AbsoluteFill>;
    case 'neon': return <AbsoluteFill style={{background: 'linear-gradient(170deg, #1a1040 0%, #0e0a24 60%, #160a2c 100%)'}}>
      <Blob x={150} y={300} r={620} c="#8632ec" sp={0.35} ph={0} o={0.6} /><Blob x={960} y={1450} r={640} c="#ff46b0" sp={0.3} ph={2} o={0.36} /><Blob x={920} y={330} r={420} c="#3682ff" sp={0.4} ph={4} o={0.4} />
      <AbsoluteFill style={{backgroundImage: 'radial-gradient(circle, rgba(255,255,255,.17) 0 2.5px, transparent 3px)', backgroundSize: '54px 54px', backgroundPosition: `0 ${(t * 9) % 54}px`}} />
    </AbsoluteFill>;
    case 'pop': return <AbsoluteFill style={{background: 'radial-gradient(100% 70% at 50% 42%, #ffe27c 0%, #ffd23f 60%, #ffc21f 100%)'}}>
      <AbsoluteFill style={{background: `repeating-conic-gradient(from ${t * 3}deg at 50% 42%, rgba(255,255,255,.17) 0 10deg, transparent 10deg 20deg)`}} />
      {['0% 0%', '100% 100%'].map((p) => <AbsoluteFill key={p} style={{backgroundImage: 'radial-gradient(circle, #f29a0c 0 10px, transparent 11px)', backgroundSize: '36px 36px',
        WebkitMaskImage: `radial-gradient(circle at ${p}, #000 0, transparent 560px)`}} />)}
    </AbsoluteFill>;
    case 'clean': return <AbsoluteFill style={{background: 'linear-gradient(165deg, #dfe6ff 0%, #f1f3fb 48%, #ffe3ea 100%)'}}>
      <Ball x={70} y={250} r={130} c={['#dfe5ff', '#a9b8ff', '#8294ee']} ph={0} o={0.6} /><Ball x={1030} y={1560} r={190} c={['#ffe3ea', '#ffb3c4', '#ee8ba3']} ph={2} o={0.6} />
      <Ball x={1020} y={190} r={64} c={['#d3fbf3', '#8fe3d3', '#5cc4b2']} ph={4} o={0.65} /><Ball x={90} y={1700} r={84} c={['#fff1cf', '#ffd98a', '#efbb55']} ph={5} o={0.65} />
    </AbsoluteFill>;
    default: return <AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 35%, #fffaf1 0%, #fdf1e2 55%, #f8e3cf 100%)'}}>
      <Blob x={180} y={380} r={380} c="#ffd9c2" sp={0.35} ph={0} o={0.8} /><Blob x={900} y={1250} r={440} c="#d9e8ff" sp={0.3} ph={2} o={0.8} /><Blob x={820} y={300} r={300} c="#fff0b8" sp={0.4} ph={4} o={0.8} />
    </AbsoluteFill>;
  }
};

// ---------------------------------------------------------------- captions
export type Word = {t0: number; t1: number; w: string};
export const Captions: React.FC<{lines: {words: Word[]}[]}> = ({lines}) => {
  const {t, f, fps} = useT();
  const groups: Word[][] = [];
  for (const l of lines) {
    let g: Word[] = [];
    for (const x of l.words) { g.push(x); if (g.length >= 3 || /[.,?!:]$/.test(x.w)) { groups.push(g); g = []; } }
    if (g.length) groups.push(g);
  }
  const g = groups.find((gr) => gr[0].t0 <= t && t < gr[gr.length - 1].t1 + 0.25);
  if (!g) return null;
  const s = springAt(f, fps, g[0].t0, {damping: 14, stiffness: 260, mass: 0.5});
  return (
    <div style={{position: 'absolute', top: 1500, width: W, display: 'flex', justifyContent: 'center'}}>
      <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: 960, padding: '18px 38px', borderRadius: 40,
        background: `${SURF[0]}ee`, boxShadow: '0 12px 30px rgba(20,20,20,.18)', transform: `scale(${0.85 + 0.15 * s})`}}>
        {g.map((x, i) => {
          const on = x.t0 <= t && t < x.t1 + 0.05;
          return <span key={i} style={{fontFamily: FONT, fontWeight: 700, fontSize: 74, color: on ? col(THEME.dark ? 'yellow' : 'red') : INK, margin: '0 11px',
            transform: `scale(${on ? 1.08 : 1})`, display: 'inline-block', whiteSpace: 'pre'}}>{x.w.toUpperCase()}</span>;
        })}
      </div>
    </div>
  );
};

export const Progress: React.FC<{total: number}> = ({total}) => {
  const {t} = useT();
  return (
    <div style={{position: 'absolute', top: 34, left: 60, width: 960, height: 12, borderRadius: 6, background: `${INK}22`}}>
      <div style={{width: `${(100 * t) / total}%`, height: '100%', borderRadius: 6, background: `linear-gradient(90deg, ${PAL.lime[0]}, ${PAL.lime[1]})`}} />
    </div>
  );
};

// ---------------------------------------------------------------- thinking timer (lives: ring sweeps, number pops, gentle bob)
export const Timer: React.FC<{a: number; b: number; y: number; label: string}> = ({a, b, y, label}) => {
  const {t, f, fps} = useT();
  if (t < a - 0.05 || t >= b) return null;
  const rem = b - t, n = Math.max(1, Math.ceil(rem - 0.05)), frac = rem / (b - a);
  const s = springAt(f, fps, a), sec = springAt(f, fps, b - n, {damping: 9, stiffness: 220, mass: 0.5});
  const r = 92, C = 2 * Math.PI * r;
  return (
    <div style={{position: 'absolute', top: y - 110 + Math.sin(t * 3) * 6, width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${s})`}}>
      <div style={{position: 'relative', width: 220, height: 220, filter: SHADOW}}>
        <svg width={220} height={220}>
          <defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#ffd25a" /><stop offset="100%" stopColor="#ff9f1c" /></linearGradient></defs>
          <circle cx={110} cy={110} r={r + 14} fill={SURF[0]} />
          <circle cx={110} cy={110} r={r} fill="none" stroke={`${INK}22`} strokeWidth={16} />
          <circle cx={110} cy={110} r={r} fill="none" stroke="url(#tg)" strokeWidth={16} strokeLinecap="round" strokeDasharray={`${C * frac} ${C}`} transform="rotate(-90 110 110)" />
        </svg>
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: 700,
          fontSize: 100, color: INK, transform: `scale(${0.7 + 0.3 * sec})`}}>{n}</div>
      </div>
      <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 54, color: MUTED, marginTop: 12}}>{label}</div>
    </div>
  );
};

// ---------------------------------------------------------------- reusable bits
export const Icon: React.FC<{name: string; size: number; style?: React.CSSProperties}> = ({name, size, style}) => (
  <Img src={staticFile(`icons/${name.toLowerCase().replace(/[ -]/g, '_')}.png`)} style={{width: size, height: size, filter: SHADOW, ...style}} />
);

export const Card: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <div style={{background: `linear-gradient(160deg, ${SURF[0]} 0%, ${SURF[1]} 100%)`, borderRadius: 40, boxShadow: SOFT, ...style}}>{children}</div>
);

export const Burst: React.FC<{at: number; x: number; y: number; n?: number}> = ({at, x, y, n = 7}) => {
  const {t} = useT();
  const r = t - at;
  if (r < 0 || r > 1.2) return null;
  return (
    <>
      {Array.from({length: n}).map((_, i) => {
        const a = (i / n) * Math.PI * 2 + 0.4, d = 60 + 230 * ease(r / 0.7), sz = 70 + (i % 3) * 26;
        return <Img key={i} src={staticFile('img/sparkles.png')} style={{position: 'absolute', width: sz, left: x + Math.cos(a) * d - sz / 2,
          top: y + Math.sin(a) * d - sz / 2, opacity: Math.max(0, 1 - r / 1.2), transform: `rotate(${r * 120 * (i % 2 ? 1 : -1)}deg)`}} />;
      })}
    </>
  );
};
