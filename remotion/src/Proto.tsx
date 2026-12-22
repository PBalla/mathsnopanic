import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, interpolate, Easing,
  spring, staticFile, useCurrentFrame, useVideoConfig,
} from 'remotion';
import {CameraMotionBlur} from '@remotion/motion-blur';
import tl from '../public/timeline.json';
import {fontCss} from './Root';

// ---------------------------------------------------------------- design tokens
const INK = '#1d2a4a';
const MUTED = '#6b7390';
const RED = ['#ff6b7f', '#e2304a', '#a3162c'];
const BLUE = ['#6aa8ff', '#2e78eb', '#1a4fa8'];
const YELLOW = ['#ffe27a', '#fac428', '#c28c00'];
const GREEN = ['#6fe0a0', '#28b264', '#167a42'];
const FONT = 'Fredoka, sans-serif';
const SHADOW = 'drop-shadow(0 26px 34px rgba(70,45,20,.20)) drop-shadow(0 6px 10px rgba(70,45,20,.12))';

// ---------------------------------------------------------------- timeline helpers
type Word = {t0: number; t1: number; w: string};
const LINES = tl.lines as {scene: number; start: number; end: number; text: string; words: Word[]}[];
const SC = tl.scenes;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, '');
/** time (s) when `word` is spoken in scene `si` (nth occurrence) */
const w = (si: number, word: string, nth = 1): number => {
  const hits = LINES.filter((l) => l.scene === si).flatMap((l) => l.words).filter((x) => norm(x.w) === norm(word));
  if (hits.length < nth) throw new Error(`anchor ${word} not in scene ${si}`);
  return hits[nth - 1].t0;
};
const lineEnd = (si: number, i: number) => LINES.filter((l) => l.scene === si)[i].end;

const useT = () => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  return {f, fps, t: f / fps};
};
const pop = (f: number, fps: number, atS: number, cfg = {damping: 11, stiffness: 160, mass: 0.7}) =>
  spring({frame: f - Math.round(atS * fps), fps, config: cfg});

const Sfx: React.FC<{at: number; src: string; vol?: number}> = ({at, src, vol = 0.5}) => {
  const {fps} = useVideoConfig();
  return (
    <Sequence from={Math.max(0, Math.round(at * fps))} durationInFrames={Math.round(1.2 * fps)} layout="none">
      <Audio src={staticFile(`sfx/${src}.wav`)} volume={vol} />
    </Sequence>
  );
};

// ---------------------------------------------------------------- background: warm paper, drifting light
const Background: React.FC = () => {
  const {t} = useT();
  const blob = (x: number, y: number, r: number, c: string, sp: number, ph: number) => (
    <div style={{
      position: 'absolute', left: x + Math.sin(t * sp + ph) * 60 - r, top: y + Math.cos(t * sp * 0.8 + ph) * 50 - r,
      width: r * 2, height: r * 2, borderRadius: '50%', background: c, filter: 'blur(90px)', opacity: 0.55,
    }} />
  );
  return (
    <AbsoluteFill style={{background: 'radial-gradient(120% 80% at 50% 35%, #fffaf1 0%, #fdf1e2 55%, #f8e3cf 100%)'}}>
      {blob(180, 380, 260, '#ffd9c2', 0.35, 0)}
      {blob(900, 1250, 300, '#d9e8ff', 0.3, 2)}
      {blob(820, 300, 200, '#fff0b8', 0.4, 4)}
      <svg width="1080" height="1920" style={{position: 'absolute', opacity: 0.07, mixBlendMode: 'multiply'}}>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" /></filter>
        <rect width="1080" height="1920" filter="url(#grain)" />
      </svg>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- captions: 3-word groups, active word highlighted
const Captions: React.FC = () => {
  const {t, f, fps} = useT();
  const groups: Word[][] = [];
  for (const l of LINES) {
    let g: Word[] = [];
    for (const x of l.words) {
      g.push(x);
      if (g.length >= 3 || /[.,?!]$/.test(x.w)) { groups.push(g); g = []; }
    }
    if (g.length) groups.push(g);
  }
  const g = groups.find((gr) => gr[0].t0 <= t && t < gr[gr.length - 1].t1 + 0.25);
  if (!g) return null;
  const s = pop(f, fps, g[0].t0, {damping: 14, stiffness: 260, mass: 0.5});
  return (
    <div style={{position: 'absolute', top: 1500, width: 1080, display: 'flex', justifyContent: 'center'}}>
      <div style={{
        display: 'flex', gap: 22, padding: '18px 38px', borderRadius: 40, background: 'rgba(255,255,255,.82)',
        boxShadow: '0 12px 30px rgba(70,45,20,.14)', transform: `scale(${0.85 + 0.15 * s})`,
      }}>
        {g.map((x, i) => {
          const on = x.t0 <= t && t < x.t1 + 0.05;
          return (
            <span key={i} style={{
              fontFamily: FONT, fontWeight: 700, fontSize: 74, color: on ? RED[1] : INK,
              transform: `scale(${on ? 1.08 : 1})`, display: 'inline-block', letterSpacing: 1, margin: '0 6px', whiteSpace: 'pre',
            }}>{x.w.toUpperCase()}</span>
          );
        })}
      </div>
    </div>
  );
};

const Progress: React.FC = () => {
  const {t} = useT();
  return (
    <div style={{position: 'absolute', top: 34, left: 60, width: 960, height: 12, borderRadius: 6, background: 'rgba(29,42,74,.10)'}}>
      <div style={{width: `${(100 * t) / tl.total}%`, height: '100%', borderRadius: 6, background: `linear-gradient(90deg, ${GREEN[0]}, ${GREEN[1]})`}} />
    </div>
  );
};

// ---------------------------------------------------------------- pill
const Pill: React.FC<{text: string; at: number; y: number; c: string[]; size?: number; tilt?: number}> = ({text, at, y, c, size = 62, tilt = -2}) => {
  const {f, fps} = useT();
  const s = pop(f, fps, at);
  if (s <= 0.001) return null;
  return (
    <div style={{position: 'absolute', top: y, width: 1080, display: 'flex', justifyContent: 'center'}}>
      <div style={{
        fontFamily: FONT, fontWeight: 700, fontSize: size, color: '#fff', padding: '16px 46px', borderRadius: 999,
        background: `linear-gradient(180deg, ${c[0]}, ${c[1]})`, boxShadow: `0 14px 28px ${c[2]}55, inset 0 3px 0 rgba(255,255,255,.35)`,
        transform: `translateY(${(1 - s) * 40}px) scale(${0.6 + 0.4 * s}) rotate(${tilt}deg)`, opacity: Math.min(1, s * 2),
        textShadow: '0 2px 0 rgba(0,0,0,.12)',
      }}>{text}</div>
    </div>
  );
};

// ---------------------------------------------------------------- spinner (wheel turns, pointer fixed on top)
const PEG = 30; // degrees between pegs (one tick per peg)
const spinRot = (t: number, t0: number, t1: number, total: number) =>
  total * Easing.out(Easing.poly(4))(Math.max(0, Math.min(1, (t - t0) / (t1 - t0))));

const Wheel: React.FC<{sectors: {c: string[]; label?: string}[]; R: number; rot: number; glow?: number; glowAmt?: number}> = ({sectors, R, rot, glow = -1, glowAmt = 0}) => {
  const n = sectors.length, step = 360 / n, cx = R + 30, cy = R + 30;
  const pt = (a: number, r: number) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  return (
    <svg width={2 * R + 60} height={2 * R + 60} style={{transform: `rotate(${rot}deg)`}}>
      <defs>
        {sectors.map((s, i) => (
          <radialGradient key={i} id={`g${i}`} cx={cx} cy={cy} r={R} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={s.c[0]} /><stop offset="70%" stopColor={s.c[1]} /><stop offset="100%" stopColor={s.c[2]} />
          </radialGradient>
        ))}
        <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#e6ddcf" /></linearGradient>
        <radialGradient id="hub" cx="40%" cy="35%" r="70%"><stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#cfd5e2" /></radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={R + 24} fill="url(#rim)" />
      {sectors.map((s, i) => {
        const a0 = -90 + i * step, a1 = a0 + step; const [x0, y0] = pt(a0, R); const [x1, y1] = pt(a1, R);
        return <path key={i} d={`M${cx},${cy} L${x0},${y0} A${R},${R} 0 ${step > 180 ? 1 : 0} 1 ${x1},${y1} Z`} fill={`url(#g${i})`} />;
      })}
      {glow >= 0 && glowAmt > 0 && (() => { const a0 = -90 + glow * step, a1 = a0 + step; const [x0, y0] = pt(a0, R); const [x1, y1] = pt(a1, R);
        return <path d={`M${cx},${cy} L${x0},${y0} A${R},${R} 0 ${step > 180 ? 1 : 0} 1 ${x1},${y1} Z`} fill="#fff" opacity={0.35 * glowAmt} stroke="#fff6c2" strokeWidth={18 * glowAmt} />; })()}
      {sectors.map((_, i) => { const [x, y] = pt(-90 + i * step, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#fff" strokeWidth={8} strokeLinecap="round" />; })}
      {Array.from({length: 360 / PEG}).map((_, i) => { const [x, y] = pt(i * PEG, R + 12); return <circle key={i} cx={x} cy={y} r={7} fill="#c9bda8" />; })}
      {sectors.map((s, i) => {
        if (!s.label) return null; const [x, y] = pt(-90 + (i + 0.5) * step, R * 0.58);
        return <text key={i} x={x} y={y + 22} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={66} fill="#fff" style={{filter: 'drop-shadow(0 3px 0 rgba(0,0,0,.18))'}}>{s.label}</text>;
      })}
      <circle cx={cx} cy={cy} r={R * 0.16} fill="url(#hub)" />
      <circle cx={cx} cy={cy} r={R * 0.06} fill={INK} opacity={0.85} />
    </svg>
  );
};

const SpinWheel: React.FC<{sectors: {c: string[]; label?: string}[]; R: number; t0: number; t1: number; total: number; win?: number}> = (p) => {
  const {t} = useT();
  const g = t > p.t1 ? 0.55 + 0.45 * Math.sin((t - p.t1) * 7) * Math.exp(-(t - p.t1) * 0.4) : 0;
  return <Wheel sectors={p.sectors} R={p.R} rot={spinRot(t, p.t0, p.t1, p.total)} glow={p.win ?? -1} glowAmt={Math.max(0, g)} />;
};

const Spinner: React.FC<{sectors: {c: string[]; label?: string}[]; R: number; y: number; t0: number; t1: number; total: number}> = (p) => {
  const {t} = useT();
  const rot = spinRot(t, p.t0, p.t1, p.total);
  const phase = (rot % PEG) / PEG; // pointer flicks back each time a peg passes
  const speed = spinRot(t + 1 / 30, p.t0, p.t1, p.total) - rot;
  const flick = speed > 0.3 ? Math.max(0, 1 - phase * 3) * Math.min(18, 6 + speed) : 0;
  return (
    <div style={{position: 'absolute', top: p.y - p.R - 30, left: 540 - p.R - 30, width: 2 * p.R + 60, height: 2 * p.R + 60, filter: SHADOW}}>
      <CameraMotionBlur samples={8} shutterAngle={200}>
        <SpinWheel sectors={p.sectors} R={p.R} t0={p.t0} t1={p.t1} total={p.total} win={0} />
      </CameraMotionBlur>
      <svg width={120} height={150} style={{position: 'absolute', left: p.R + 30 - 60, top: -62, transform: `rotate(${-flick}deg)`, transformOrigin: '60px 30px'}}>
        <defs><linearGradient id="ptr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#3a4c82" /><stop offset="100%" stopColor={INK} /></linearGradient></defs>
        <path d="M60,138 C44,100 18,70 18,44 C18,20 38,6 60,6 C82,6 102,20 102,44 C102,70 76,100 60,138 Z" fill="url(#ptr)" />
        <circle cx={60} cy={42} r={14} fill="#fff" opacity={0.9} />
        <path d="M34,36 C38,22 50,14 62,13" stroke="rgba(255,255,255,.45)" strokeWidth={6} fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
};

const spinTicks = (t0: number, t1: number, total: number) => {
  const out: number[] = []; let last = 0;
  for (let k = 0; k <= (t1 - t0) * 30; k++) {
    const tt = t0 + k / 30; const c = Math.floor(spinRot(tt, t0, t1, total) / PEG);
    if (c !== last) { out.push(tt); last = c; }
  }
  return out;
};

// ---------------------------------------------------------------- thinking timer
const Timer: React.FC<{a: number; b: number; y: number}> = ({a, b, y}) => {
  const {t, f, fps} = useT();
  if (t < a - 0.05 || t >= b) return null;
  const rem = b - t, n = Math.max(1, Math.ceil(rem - 0.05)), frac = rem / (b - a);
  const s = pop(f, fps, a), sec = pop(f, fps, b - n, {damping: 9, stiffness: 220, mass: 0.5});
  const r = 92, C = 2 * Math.PI * r;
  return (
    <div style={{position: 'absolute', top: y - 110, width: 1080, display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `scale(${s})`}}>
      <div style={{position: 'relative', width: 220, height: 220, filter: SHADOW}}>
        <svg width={220} height={220}>
          <defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#ffd25a" /><stop offset="100%" stopColor="#ff9f1c" /></linearGradient></defs>
          <circle cx={110} cy={110} r={r + 14} fill="#fff" />
          <circle cx={110} cy={110} r={r} fill="none" stroke="#efe6d8" strokeWidth={16} />
          <circle cx={110} cy={110} r={r} fill="none" stroke="url(#tg)" strokeWidth={16} strokeLinecap="round"
            strokeDasharray={`${C * frac} ${C}`} transform="rotate(-90 110 110)" />
        </svg>
        <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontFamily: FONT, fontWeight: 700, fontSize: 100, color: INK, transform: `scale(${0.7 + 0.3 * sec})`}}>{n}</div>
      </div>
      <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 40, color: MUTED, marginTop: 14}}>have a think</div>
    </div>
  );
};

// ---------------------------------------------------------------- jar of sweets
const SW = ['red', 'blue', 'yellow', 'green'];
const SLOT = [[-120, 205], [100, 215], [-10, 90], [140, 100]]; // relative to jar centre

const Fraction: React.FC<{n: string; d: string; at: number; y: number; label: string}> = ({n, d, at, y, label}) => {
  const {f, fps} = useT();
  const s = pop(f, fps, at);
  if (s <= 0.001) return null;
  return (
    <div style={{position: 'absolute', top: y, width: 1080, display: 'flex', justifyContent: 'center'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 34, padding: '20px 54px', borderRadius: 48, background: '#fff',
        boxShadow: '0 20px 40px rgba(70,45,20,.16)', transform: `scale(${0.5 + 0.5 * s})`, opacity: Math.min(1, 2 * s)}}>
        <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 104, lineHeight: 1, color: RED[1]}}>
          <span>{n}</span><div style={{width: 96, height: 10, borderRadius: 5, background: INK, margin: '8px 0'}} /><span style={{color: INK}}>{d}</span>
        </div>
        <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 50, color: MUTED, maxWidth: 300, lineHeight: 1.15}}>{label}</div>
      </div>
    </div>
  );
};

const Eyelids: React.FC<{close: number; open: number}> = ({close, open}) => {
  const {t} = useT();
  const k = t < close ? 0 : t < close + 0.3 ? Easing.inOut(Easing.cubic)((t - close) / 0.3)
    : t < open ? 1 : t < open + 0.3 ? 1 - Easing.inOut(Easing.cubic)((t - open) / 0.3) : 0;
  if (k <= 0) return null;
  const h = 1140 * k * 0.8; // lids stop short: a slit of the dimmed scene stays visible
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(60% 40% at 50% 45%, rgba(29,42,74,0) 0%, rgba(29,42,74,.75) 100%)', opacity: k}} />
      <svg width={1080} height={1920}>
        <path d={`M0,0 H1080 V${h - 120} Q540,${h + 90} 0,${h - 120} Z`} fill={INK} />
        <path d={`M0,1920 H1080 V${1920 - h + 120} Q540,${1920 - h - 90} 0,${1920 - h + 120} Z`} fill={INK} />
      </svg>
      {k > 0.6 && (
        <div style={{position: 'absolute', top: 300, width: 1080, textAlign: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 80, color: '#fff', opacity: (k - 0.6) / 0.4}}>no peeking…</div>
      )}
    </AbsoluteFill>
  );
};

const Burst: React.FC<{at: number; x: number; y: number}> = ({at, x, y}) => {
  const {t} = useT();
  const r = t - at;
  if (r < 0 || r > 1.2) return null;
  return (
    <>
      {Array.from({length: 7}).map((_, i) => {
        const a = (i / 7) * Math.PI * 2 + 0.4, d = 60 + 230 * Easing.out(Easing.cubic)(Math.min(1, r / 0.7));
        const sz = 70 + (i % 3) * 26;
        return <Img key={i} src={staticFile('img/sparkles.png')} style={{position: 'absolute', width: sz, left: x + Math.cos(a) * d - sz / 2,
          top: y + Math.sin(a) * d - sz / 2, opacity: Math.max(0, 1 - r / 1.2), transform: `rotate(${r * 120 * (i % 2 ? 1 : -1)}deg)`}} />;
      })}
    </>
  );
};

// ---------------------------------------------------------------- scenes
const Hook: React.FC = () => {
  const {f, fps} = useT();
  const cam = interpolate(spring({frame: f, fps, config: {damping: 20, stiffness: 60}}), [0, 1], [1.14, 1]);
  const t0 = 0, t1 = lineEnd(0, 1) - 0.2, total = 268 + 360 * 5; // red's centre under the pointer
  return (
    <AbsoluteFill style={{transform: `scale(${cam})`}}>
      <Spinner sectors={[{c: RED, label: 'RED'}, {c: BLUE, label: 'BLUE'}]} R={320} y={640} t0={t0} t1={t1} total={total} />
      <Pill text="CHANCE OF RED?" at={w(0, "What's")} y={1010} c={RED} size={64} />
      <Timer a={lineEnd(0, 1)} b={SC[0].end} y={1290} />
      <Sfx at={t1} src="ding" vol={0.5} />
      {spinTicks(t0, t1, total).map((x, i) => <Sfx key={i} at={x} src="tick" vol={0.45} />)}
      {Array.from({length: Math.round(SC[0].end - lineEnd(0, 1))}).map((_, i) => <Sfx key={'c' + i} at={lineEnd(0, 1) + 0.1 + i} src="tick" vol={0.6} />)}
    </AbsoluteFill>
  );
};

const World: React.FC = () => {
  const {t, f, fps} = useT();
  const S = SC[1].start;
  const tFour = w(1, 'four', 1), tRed = w(1, 'red', 1), tClose = w(1, 'close'), tOpen = lineEnd(1, 1) - 0.25;
  const tNum = w(1, 'one', 3), tDen = w(1, 'four', 2), tQ = w(1, 'quarter');
  const JX = 540, JY = 700, JS = 0.92;                 // jar stays put: same size and place all scene
  const TABLE = JY + 390 * JS - 20;                    // table top line
  const cam = 1 + 0.05 * Math.min(1, (t - S) / 7);
  const redPulse = t >= tRed && t < tClose ? Math.max(0, Math.sin(Math.min(Math.PI, (t - tRed) * 6))) : 0;
  // the pick: jar tilts + squashes, red sweet goes up through the neck and arcs onto the table
  const u = Math.max(0, Math.min(1, (t - tOpen) / 0.9));
  const tilt = t >= tOpen && t < tOpen + 0.5 ? Math.sin(((t - tOpen) / 0.5) * Math.PI) * -6 : 0;
  const squash = t >= tOpen && t < tOpen + 0.35 ? 1 - 0.05 * Math.sin(((t - tOpen) / 0.35) * Math.PI) : 1;
  const LAND = {x: 330, y: TABLE + 95};
  const redPos = () => {
    const [sx, sy] = SLOT[0]; const neck = {x: JX, y: JY - 430 * JS}; const start = {x: JX + sx * JS, y: JY + sy * JS};
    if (u < 0.4) { const k = Easing.inOut(Easing.cubic)(u / 0.4); return {x: start.x + (neck.x - start.x) * k, y: start.y + (neck.y - start.y) * k, s: 1, inside: k < 0.85}; }
    const k = Easing.out(Easing.quad)((u - 0.4) / 0.6); const peak = neck.y - 160;
    const x = neck.x + (LAND.x - neck.x) * k; const y = (1 - k) * (1 - k) * neck.y + 2 * (1 - k) * k * peak + k * k * LAND.y;
    return {x, y, s: 1 + 0.45 * k, inside: false};
  };
  const landed = t >= tOpen + 0.9;
  const bounce = landed ? Math.abs(Math.sin((t - tOpen - 0.9) * 10)) * Math.exp(-(t - tOpen - 0.9) * 6) * 26 : 0;
  const sweetImg = (c: string, x: number, y: number, rot: number, sc: number, extra = '') => (
    <Img key={c} src={staticFile(`img/sweet_${c}.png`)} style={{position: 'absolute', width: 200, left: x - 100, top: y - 100,
      transform: `rotate(${rot}deg) scale(${sc})`, filter: `drop-shadow(0 8px 6px rgba(0,0,0,.22)) ${extra}`}} />
  );
  const inJar: React.ReactNode[] = []; let front: React.ReactNode = null;
  SW.forEach((c, i) => {
    const at = tFour + 0.17 * i; if (t < at) return;
    const k = spring({frame: f - Math.round(at * fps), fps, config: {damping: 9, stiffness: 120, mass: 0.9}});
    const [x, y] = SLOT[i]; const rot = [-18, 14, 26, -8][i];
    const cnt = t >= tDen + 0.13 * i ? pop(f, fps, tDen + 0.13 * i, {damping: 8, stiffness: 240, mass: 0.5}) : 0;
    const countPulse = cnt > 0 && t < tDen + 0.13 * i + 0.4 ? 1 + 0.18 * Math.sin(Math.min(Math.PI, (t - tDen - 0.13 * i) * 8)) : 1;
    if (c === 'red' && t >= tOpen) {
      const p = redPos();
      const el = sweetImg('red', p.inside ? x + (p.x - JX) / JS - x : 0, 0, rot * (1 - u), p.s * countPulse,
        `drop-shadow(0 0 ${16 * u}px rgba(255,255,255,.9)) drop-shadow(0 0 ${30 * u}px rgba(255,214,90,.75))`);
      if (p.inside) inJar.push(<div key="r" style={{position: 'absolute', left: 0, top: (p.y - JY) / JS}}>{sweetImg('red', (p.x - JX) / JS, 0, rot * (1 - u), 1)}</div>);
      else front = <div style={{position: 'absolute', left: p.x, top: p.y - bounce}}>{el}{cnt > 0 && <div style={{position: 'absolute', left: -34, top: -175, width: 68, height: 68, borderRadius: 34,
        background: 'linear-gradient(180deg, #fff, #f1e9dc)', boxShadow: '0 8px 16px rgba(70,45,20,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: FONT, fontWeight: 700, fontSize: 44, color: INK, transform: `scale(${cnt})`}}>1</div>}</div>;
      return;
    }
    const glow = c === 'red' && redPulse > 0 ? 'drop-shadow(0 0 26px rgba(255,80,100,.85))' : '';
    inJar.push(sweetImg(c, x, y - (1 - k) * 760, rot, (1 + 0.25 * (c === 'red' ? redPulse : 0)) * countPulse, glow));
    if (cnt > 0) inJar.push(<div key={'n' + i} style={{position: 'absolute', left: x - 34, top: y - 150, width: 68, height: 68, borderRadius: 34,
      background: `linear-gradient(180deg, #fff, #f1e9dc)`, boxShadow: '0 8px 16px rgba(70,45,20,.25)', display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: FONT, fontWeight: 700, fontSize: 44, color: INK, transform: `scale(${cnt})`, zIndex: 3}}>{i + 1}</div>);
  });
  const nK = pop(f, fps, tNum), dK = pop(f, fps, tDen + 0.5);
  return (
    <AbsoluteFill style={{transform: `scale(${cam})`}}>
      {t < tClose + 0.3 && <Pill text="REAL LIFE" at={S + 0.1} y={110} c={YELLOW} size={52} tilt={2} />}
      {/* table: one surface everything sits on, light from top-left */}
      <div style={{position: 'absolute', left: -60, top: TABLE, width: 1200, height: 480, borderRadius: '50% 50% 0 0 / 40px 40px 0 0',
        background: 'linear-gradient(180deg, #f3dcc2 0%, #ecd0b1 40%, rgba(236,208,177,0) 100%)', boxShadow: 'inset 0 6px 0 rgba(255,255,255,.55)'}} />
      <div style={{position: 'absolute', left: JX - 300, top: TABLE - 30, width: 600, height: 70, borderRadius: '50%',
        background: 'radial-gradient(closest-side, rgba(90,55,25,.35), rgba(90,55,25,0))'}} />
      <div style={{position: 'absolute', left: JX, top: JY, transform: `scale(${JS}) rotate(${tilt + (t > tClose + 0.3 && t < tOpen ? Math.sin((t - tClose) * 34) * 4 : 0)}deg) scaleY(${squash})`, transformOrigin: '0 390px'}}>
        <Img src={staticFile('img/jar.png')} style={{position: 'absolute', width: 900, left: -450, top: -450, filter: SHADOW}} />
        <div style={{position: 'absolute', left: -450, top: -450, width: 900, height: 900, clipPath: 'inset(150px 138px 58px 134px round 70px)'}}>
          <div style={{position: 'absolute', left: 450, top: 450}}>
            <div style={{position: 'absolute', left: -230, top: 300, width: 460, height: 70, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(40,60,90,.3), rgba(40,60,90,0))'}} />
            {inJar}
          </div>
        </div>
        <Img src={staticFile('img/jar.png')} style={{position: 'absolute', width: 900, left: -450, top: -450, opacity: 0.16}} />
      </div>
      {front && landed && <div style={{position: 'absolute', left: LAND.x - 110, top: LAND.y + 70, width: 220, height: 44, borderRadius: '50%',
        background: 'radial-gradient(closest-side, rgba(90,40,30,.38), rgba(90,40,30,0))'}} />}
      {front}
      <Burst at={tOpen + 0.9} x={LAND.x} y={LAND.y} />
      {/* fraction builds from the scene: 1 from the red sweet, 4 from counting the jar */}
      {nK > 0.001 && (
        <div style={{position: 'absolute', left: 560, top: TABLE + 10, width: 360, height: 300, borderRadius: 44,
          background: 'linear-gradient(160deg, #ffffff 0%, #f7efe3 100%)', boxShadow: '0 26px 40px rgba(70,45,20,.22), inset 0 3px 0 #fff, inset 0 -6px 0 rgba(120,90,50,.08)',
          transform: `scale(${0.6 + 0.4 * nK}) rotate(2deg)`, opacity: Math.min(1, nK * 2), display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 26}}>
          <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: FONT, fontWeight: 700, fontSize: 112, lineHeight: 1}}>
            <span style={{color: RED[1], transform: `translate(${(1 - nK) * -220}px, ${(1 - nK) * 40}px)`}}>1</span>
            <div style={{width: 100, height: 11, borderRadius: 6, background: INK, margin: '8px 0'}} />
            <span style={{color: INK, transform: `scale(${dK})`, display: 'inline-block'}}>{t >= tDen ? Math.min(4, 1 + Math.floor((t - tDen) / 0.13)) : ''}</span>
          </div>
          <div style={{fontFamily: FONT, fontWeight: 600, fontSize: 42, color: MUTED, lineHeight: 1.15, width: 120}}>chance of red</div>
        </div>
      )}
      <Pill text="A QUARTER" at={tQ} y={110} c={GREEN} size={54} tilt={-3} />
      <Eyelids close={tClose} open={tOpen} />
      {SW.map((_, i) => <Sfx key={i} at={tFour + 0.17 * i + 0.28} src="pop" vol={0.5} />)}
      {SW.map((_, i) => <Sfx key={'c' + i} at={tDen + 0.13 * i} src="pop" vol={0.4} />)}
      <Sfx at={tRed} src="ding" vol={0.45} />
      {[0, 0.2, 0.4].map((d, i) => <Sfx key={'r' + i} at={tClose + 0.45 + d} src="thud" vol={0.5} />)}
      <Sfx at={tOpen} src="rise" vol={0.4} />
      <Sfx at={tOpen + 0.9} src="thud" vol={0.5} />
      <Sfx at={tOpen + 0.95} src="ding" vol={0.6} />
      <Sfx at={tNum} src="pop" vol={0.5} />
      <Sfx at={tQ} src="ding" vol={0.55} />
    </AbsoluteFill>
  );
};

// whip transition between scenes: old slides left with blur, new comes in from the right
const Whip: React.FC<{children: React.ReactNode; inAt?: number; outAt?: number}> = ({children, inAt, outAt}) => {
  const {t} = useT();
  let x = 0, b = 0;
  if (inAt !== undefined && t < inAt + 0.3) { const k = Easing.out(Easing.cubic)(Math.max(0, (t - inAt) / 0.3)); x = (1 - k) * 1080; b = (1 - k) * 30; }
  if (outAt !== undefined && t > outAt - 0.25) { const k = Easing.in(Easing.cubic)(Math.min(1, (t - (outAt - 0.25)) / 0.25)); x = -k * 1080; b = k * 30; }
  return <AbsoluteFill style={{transform: `translateX(${x}px)`, filter: b > 0.5 ? `blur(${b}px)` : undefined}}>{children}</AbsoluteFill>;
};

export const Proto: React.FC = () => {
  const {fps} = useVideoConfig();
  const f = useCurrentFrame();
  const [h] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all([
      new FontFace('Fredoka', `url(${staticFile('fonts/fredoka-latin-700-normal.woff')})`, {weight: '700'}).load(),
      new FontFace('Fredoka', `url(${staticFile('fonts/fredoka-latin-600-normal.woff')})`, {weight: '600'}).load(),
    ]).then((fs) => { fs.forEach((x) => (document as any).fonts.add(x)); continueRender(h); });
  }, [h]);
  const s1 = Math.round(SC[1].start * fps);
  return (
    <AbsoluteFill>
      <style>{fontCss}</style>
      <Background />
      {f < s1 && <Whip outAt={SC[0].end}><Hook /></Whip>}
      {f >= s1 - 2 && <Whip inAt={SC[1].start}><World /></Whip>}
      <Sfx at={SC[1].start - 0.2} src="whoosh" vol={0.35} />
      <Progress />
      <Captions />
      <Audio src={staticFile('voice.wav')} />
    </AbsoluteFill>
  );
};
