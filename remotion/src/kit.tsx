// Shared house style + helpers for the Maths No Panic renderer.
import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';

export const FPS = 30;
export const W = 1080, H = 1920;
export const INK = '#1d2a4a';
export const MUTED = '#6b7390';
export const FONT = 'Fredoka, sans-serif';
export const SHADOW = 'drop-shadow(0 26px 34px rgba(70,45,20,.20)) drop-shadow(0 6px 10px rgba(70,45,20,.12))';
export const SOFT = '0 20px 40px rgba(70,45,20,.16), inset 0 3px 0 rgba(255,255,255,.9)';

// colour tokens (names used by specs) -> [light, base, dark]
export const PAL: Record<string, string[]> = {
  red: ['#ff6b7f', '#e2304a', '#a3162c'],
  pink: ['#ff7aa2', '#ea3c72', '#a8194a'],
  cyan: ['#6aa8ff', '#2e78eb', '#1a4fa8'],
  blue: ['#6aa8ff', '#2e78eb', '#1a4fa8'],
  yellow: ['#ffe27a', '#fac428', '#c28c00'],
  orange: ['#ffb36b', '#ff8a1f', '#c25a00'],
  lime: ['#6fe0a0', '#28b264', '#167a42'],
  green: ['#6fe0a0', '#28b264', '#167a42'],
  purple: ['#b79bff', '#7c5cf0', '#4f32b8'],
  white: ['#3a4c82', INK, '#0f1830'],
  muted: ['#9aa1b8', MUTED, '#4a5170'],
  dim: ['#e9dfd0', '#d8ccb9', '#b8aa94'],
};
export const pal = (c?: string, d = 'lime') => PAL[c || d] || PAL[d];
export const col = (c?: string, d = 'white') => pal(c, d)[1];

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

// ---------------------------------------------------------------- background: warm paper with drifting light
export const Background: React.FC = () => {
  const {t} = useT();
  const blob = (x: number, y: number, r: number, c: string, sp: number, ph: number) => (
    <div style={{position: 'absolute', left: x + Math.sin(t * sp + ph) * 60 - r, top: y + Math.cos(t * sp * 0.8 + ph) * 50 - r,
      width: r * 2, height: r * 2, borderRadius: '50%', background: c, filter: 'blur(90px)', opacity: 0.55}} />
  );
  return (
    <AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 35%, #fffaf1 0%, #fdf1e2 55%, #f8e3cf 100%)'}}>
      {blob(180, 380, 260, '#ffd9c2', 0.35, 0)}
      {blob(900, 1250, 300, '#d9e8ff', 0.3, 2)}
      {blob(820, 300, 200, '#fff0b8', 0.4, 4)}
      <svg width={W} height={H} style={{position: 'absolute', opacity: 0.07, mixBlendMode: 'multiply'}}>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" /></filter>
        <rect width={W} height={H} filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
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
        background: 'rgba(255,255,255,.86)', boxShadow: '0 12px 30px rgba(70,45,20,.14)', transform: `scale(${0.85 + 0.15 * s})`}}>
        {g.map((x, i) => {
          const on = x.t0 <= t && t < x.t1 + 0.05;
          return <span key={i} style={{fontFamily: FONT, fontWeight: 700, fontSize: 74, color: on ? PAL.red[1] : INK, margin: '0 11px',
            transform: `scale(${on ? 1.08 : 1})`, display: 'inline-block', whiteSpace: 'pre'}}>{x.w.toUpperCase()}</span>;
        })}
      </div>
    </div>
  );
};

export const Progress: React.FC<{total: number}> = ({total}) => {
  const {t} = useT();
  return (
    <div style={{position: 'absolute', top: 34, left: 60, width: 960, height: 12, borderRadius: 6, background: 'rgba(29,42,74,.10)'}}>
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
          <circle cx={110} cy={110} r={r + 14} fill="#fff" />
          <circle cx={110} cy={110} r={r} fill="none" stroke="#efe6d8" strokeWidth={16} />
          <circle cx={110} cy={110} r={r} fill="none" stroke="url(#tg)" strokeWidth={16} strokeLinecap="round" strokeDasharray={`${C * frac} ${C}`} transform="rotate(-90 110 110)" />
        </svg>
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FONT, fontWeight: 700,
          fontSize: 100, color: INK, transform: `scale(${0.7 + 0.3 * sec})`}}>{n}</div>
      </div>
      <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 44, color: MUTED, marginTop: 12}}>{label}</div>
    </div>
  );
};

// ---------------------------------------------------------------- reusable bits
export const Icon: React.FC<{name: string; size: number; style?: React.CSSProperties}> = ({name, size, style}) => (
  <Img src={staticFile(`icons/${name.toLowerCase().replace(/[ -]/g, '_')}.png`)} style={{width: size, height: size, filter: SHADOW, ...style}} />
);

export const Card: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <div style={{background: 'linear-gradient(160deg, #ffffff 0%, #f7efe3 100%)', borderRadius: 40, boxShadow: SOFT, ...style}}>{children}</div>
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
