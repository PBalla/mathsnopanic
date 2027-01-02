// Element library: every spec "type" drawn in the soft-3D house style.
// Each element draws inside a W x h box (centred on the frame); times are absolute seconds.
import React from 'react';
import {Img, staticFile, Easing} from 'remotion';
import {CameraMotionBlur} from '@remotion/motion-blur';
import {INK, OBJ_INK, SURF, MUTED, FONT, SHADOW, SOFT, PAL, pal, col, useT, clamp, ease, springAt, Sfx, Icon, Card, Burst, W} from './kit';

export type El = Record<string, any> & {type: string; at: number; until: number; A: Record<string, any>};
type P = {e: El; h: number};

// ---------------------------------------------------------------- heights (nominal px; the scene auto-fits them)
const lines = (txt: string, size: number, maxw: number, k = 0.56) => Math.max(1, Math.ceil((String(txt).length * size * k) / maxw));
const hasFrac = (s: string) => String(s).split(/\s+/).some((x) => /^(-?\d+|\?)\/(\d+|\?)$/.test(x));
export const heightOf = (e: El): number => {
  switch (e.type) {
    case 'title': return lines(e.text, e.size || 120, 960) * (e.size || 120) * 1.12;
    case 'text': return lines(e.text, e.size || 50, 960, 0.52) * (e.size || 50) * 1.3;
    case 'pill': return (e.size || 60) + 64;
    case 'equation': return (e.size || 96) * (hasFrac(e.text) ? 2.1 : 1.3) + 70 + (e.caption ? 80 : 0);
    case 'bignum': return (e.size || 220) * 1.05 + (e.label ? 80 : 0);
    case 'rows': return e.items.length * 150 + (e.headers ? 60 : 0);
    case 'coins': return (e.size || 300) + (e.labels ? 80 : 30);
    case 'dice': return Math.ceil(e.faces.length / 3) * ((e.size || 170) + 50);
    case 'grid': return Math.ceil((e.n || 100) / (e.cols || 10)) * (e.cell || 75) + (e.counter === false ? 20 : 180);
    case 'bar': return 270;
    case 'steps': return e.items.length * 240;
    case 'triangle': return 600;
    case 'graph': return 680;
    case 'ladder': return 660;
    case 'ramp': return 740;
    case 'wordfrac': return (e.size || 84) * 2.2 + 90;
    case 'crane': return 780;
    case 'coaster': return e.mini ? 365 + (e.up ?? 9) * 70 : 880;
    case 'safeladder': return 760;
    case 'roadhill': return e.flat ? 600 : 780;
    case 'paint': return paintH(e);
    case 'ratio': return e.caption ? 720 : 560;
    case 'squash': return 620;
    case 'outline': return 740;
    case 'pizza': case 'clock': return (e.size || 620) + 80;
    case 'chocolate': return Math.min(760 / (e.cols || 4), 480 / (e.rows || 3)) * (e.rows || 3) + 80;
    case 'simplify': return 640;
    case 'taxi': return 470;
    case 'share': return 580;
    case 'savings': return 580;
    case 'notes': return 720;
    case 'growth': return e.icon ? 780 : 640;
    case 'hill': return 690;
    case 'crowd': return 560;
    case 'lineup': return 640;
    case 'price': return e.coins ? 760 : e.trail ? 640 : 440;
    case 'numberline': return 270;
    case 'spinner': return (e.size || 560) + 110;
    case 'bag': return 820;
    case 'icon': return (e.size || 300) + (e.label ? 80 : 20);
    case 'choice': return 400;
    case 'cta': return 220;
    case 'spacer': return e.h || 40;
    default: return 200;
  }
};

// ---------------------------------------------------------------- small pieces
const Txt: React.FC<{c?: string; size: number; w?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({c, size, w = 700, children, style}) => (
  <span style={{fontFamily: FONT, fontWeight: w, fontSize: size, color: c || INK, lineHeight: 1.1, ...style}}>{children}</span>
);

export const Eq: React.FC<{text: string; size: number; color: string; seen?: (i: number) => number; colors?: string[]}> = ({text, size, color, seen, colors}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: size * 0.28, fontFamily: FONT, fontWeight: 700, color}}>
    {String(text).split(/\s+/).map((tok, i) => {
      if (/^(-?\d+|\?)\/(\d+|\?)$/.test(tok)) {
        const [n, d] = tok.split('/');
        return <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: size * 0.72, lineHeight: 1, ...(seen ? {opacity: clamp(seen(i) * 2), transform: `scale(${seen(i)})`} : {})}}>
          <span style={n === '?' ? {color: PAL.pink[1]} : undefined}>{n}</span><div style={{alignSelf: 'stretch', minWidth: size * 0.6, height: Math.max(6, size / 12), borderRadius: 4, background: color, margin: `${size * 0.06}px 0`}} /><span>{d}</span></div>;
      }
      if (tok.includes('^')) { const [b, x] = tok.split('^'); return <span key={i} style={{fontSize: size}}>{b}<sup style={{fontSize: size * 0.55}}>{x}</sup></span>; }
      return <span key={i} style={{fontSize: size, ...(colors?.[i] ? {color: colors[i] === 'orange' ? PAL.orange[2] : col(colors[i])} : {}), ...(seen ? {opacity: clamp(seen(i) * 2), transform: `scale(${seen(i)})`} : {})}}>{tok}</span>;
    })}
  </div>
);

const Coin: React.FC<{face?: string; size: number; spin?: number; silver?: boolean}> = ({face, size, spin, silver}) => {
  const c = spin === undefined ? 1 : Math.cos(spin); const shown = c >= 0 ? face : face === 'H' ? 'T' : 'H';
  const g = silver ? ['#f4f7fc', '#b9c3d6', '#7c879e'] : ['#ffe8a3', '#f5bd2e', '#b77d06'];
  return (
    <div style={{width: size, height: size, borderRadius: '50%', transform: `scaleX(${Math.max(0.06, Math.abs(c))})`,
      background: `radial-gradient(circle at 35% 30%, ${g[0]}, ${g[1]} 55%, ${g[2]})`, boxShadow: `0 ${size * 0.08}px ${size * 0.12}px rgba(70,45,20,.28), inset 0 0 0 ${size * 0.06}px ${g[2]}55`,
      display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
      <div style={{width: '74%', height: '74%', borderRadius: '50%', border: `${Math.max(3, size * 0.025)}px solid ${g[2]}66`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        {Math.abs(c) > 0.3 && <Txt size={size * 0.42} c={g[2]}>{shown}</Txt>}
      </div>
    </div>
  );
};

const PIPS: Record<number, number[][]> = {1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]};
const Die: React.FC<{face: number; size: number; rot?: number}> = ({face, size, rot = 0}) => (
  <div style={{width: size, height: size, borderRadius: size * 0.22, position: 'relative', transform: `rotate(${rot}deg)`,
    background: 'linear-gradient(145deg, #ffffff, #e9e4f2)', boxShadow: `0 ${size * 0.1}px ${size * 0.14}px rgba(70,45,20,.25), inset 0 -${size * 0.05}px 0 rgba(90,80,130,.15)`}}>
    {(PIPS[face] || []).map(([x, y], i) => <div key={i} style={{position: 'absolute', width: size * 0.18, height: size * 0.18, borderRadius: '50%',
      left: size / 2 + x * size * 0.26 - size * 0.09, top: size / 2 + y * size * 0.26 - size * 0.09, background: `radial-gradient(circle at 35% 35%, #4a4f70, ${OBJ_INK})`}} />)}
  </div>
);

const SWEET: Record<string, string> = {red: 'red', pink: 'red', cyan: 'blue', blue: 'blue', yellow: 'yellow', lime: 'green', green: 'green', purple: 'purple', orange: 'orange', '?': 'grey'};
const Sweet: React.FC<{c: string; size: number; rot?: number; style?: React.CSSProperties}> = ({c, size, rot = 0, style}) => c === '?' ? (
  <div style={{width: size * 0.78, height: size * 0.78, margin: size * 0.11, borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%, #e9ecf3, #a9b0c2 60%, #7c8499)',
    boxShadow: '0 8px 10px rgba(0,0,0,.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', ...style}}><Txt size={size * 0.46} c="#fff" style={{textShadow: '0 3px 4px rgba(0,0,0,.25)'}}>?</Txt></div>
) : (
  <div style={{position: 'relative', width: size, height: size, ...style}}>
    <Img src={staticFile(`img/sweet_${SWEET[c] || 'red'}.png`)} style={{width: size, height: size, transform: `rotate(${rot}deg)`, filter: 'drop-shadow(0 8px 6px rgba(0,0,0,.22))'}} />
    {c === '?' && <div style={{position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Txt size={size * 0.4} c="#fff" style={{textShadow: '0 3px 6px rgba(0,0,0,.35)'}}>?</Txt></div>}
  </div>
);

const Badge: React.FC<{n: React.ReactNode; s: number; size?: number}> = ({n, s, size = 68}) => (
  <div style={{width: size, height: size, borderRadius: size / 2, background: `linear-gradient(180deg,${SURF[0]},${SURF[1]})`, boxShadow: '0 8px 16px rgba(70,45,20,.25)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${s})`}}><Txt size={size * 0.62}>{n}</Txt></div>
);

// ---------------------------------------------------------------- spinner
const PEG = 30;
const spinRot = (t: number, t0: number, dur: number, total: number) => total * Easing.out(Easing.poly(4))(clamp((t - t0) / dur));
const spinFinal = (n: number, land: number, lp: number, turns: number) => {
  const step = 360 / n; return ((360 - ((land + lp) * step) % 360) % 360) + 360 * turns;
};
const Wheel: React.FC<{e: El; R: number}> = ({e, R}) => {
  const {t, f, fps} = useT();
  const secs = e.sectors, n = secs.length, step = 360 / n, cx = R + 30, cy = R + 30;
  const total = spinFinal(n, e.land ?? 0, e.land_pos ?? 0.5, e.turns ?? 4);
  const g0 = e.A.spin_at, dur = e.spin_dur ?? 3;
  const rot = g0 === undefined ? total : spinRot(t, g0, dur, total);
  const pt = (a: number, r: number) => [cx + r * Math.cos((a * Math.PI) / 180), cy + r * Math.sin((a * Math.PI) / 180)];
  const hlOn = e.A.highlight_at !== undefined && t >= e.A.highlight_at; const hs = new Set(e.highlight || []);
  const glow = hlOn ? 0.55 + 0.45 * Math.sin((t - e.A.highlight_at) * 7) * Math.exp(-(t - e.A.highlight_at) * 0.4) : 0;
  const rev: number[] | undefined = e.A.reveal;
  return (
    <svg width={2 * R + 60} height={2 * R + 60} style={{transform: `rotate(${rot}deg)`}}>
      <defs>
        {secs.map((s: any, i: number) => { const p = pal(s.color, 'cyan'); return (
          <radialGradient key={i} id={`sg${i}`} cx={cx} cy={cy} r={R} gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={p[0]} /><stop offset="70%" stopColor={p[1]} /><stop offset="100%" stopColor={p[2]} /></radialGradient>); })}
        <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#e6ddcf" /></linearGradient>
        <radialGradient id="hub" cx="40%" cy="35%" r="70%"><stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#cfd5e2" /></radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={R + 24} fill="url(#rim)" />
      {secs.map((s: any, i: number) => {
        const a0 = -90 + i * step, a1 = a0 + step; const [x0, y0] = pt(a0, R); const [x1, y1] = pt(a1, R);
        const dimmed = hlOn && hs.size && !hs.has(i);
        return <path key={i} d={n === 1 ? `M${cx - R},${cy} a${R},${R} 0 1,0 ${2 * R},0 a${R},${R} 0 1,0 ${-2 * R},0` : `M${cx},${cy} L${x0},${y0} A${R},${R} 0 ${step > 180 ? 1 : 0} 1 ${x1},${y1} Z`}
          fill={`url(#sg${i})`} opacity={dimmed ? 0.72 : 1} />;
      })}
      {hlOn && [...hs].map((i: any) => { const a0 = -90 + i * step, a1 = a0 + step; const [x0, y0] = pt(a0, R); const [x1, y1] = pt(a1, R);
        return <path key={'h' + i} d={`M${cx},${cy} L${x0},${y0} A${R},${R} 0 ${step > 180 ? 1 : 0} 1 ${x1},${y1} Z`} fill="#fff" opacity={0.3 * glow} stroke="#fff6c2" strokeWidth={18 * glow} />; })}
      {n > 1 && secs.map((_: any, i: number) => { const [x, y] = pt(-90 + i * step, R); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#fff" strokeWidth={8} strokeLinecap="round" />; })}
      {Array.from({length: 360 / PEG}).map((_, i) => { const [x, y] = pt(i * PEG, R + 12); return <circle key={i} cx={x} cy={y} r={7} fill="#c9bda8" />; })}
      {secs.map((s: any, i: number) => {
        const [x, y] = pt(-90 + (i + 0.5) * step, R * 0.6);
        if (rev && i < rev.length) { const k = springAt(f, fps, rev[i], {damping: 8, stiffness: 220, mass: 0.5}); if (t < rev[i]) return null;
          return <text key={i} x={x} y={y + 30 * k} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={90 * k} fill="#fff" transform={`rotate(${-rot} ${x} ${y})`} style={{filter: 'drop-shadow(0 3px 0 rgba(0,0,0,.2))'}}>{i + 1}</text>; }
        if (!s.label) return null;
        return <text key={i} x={x} y={y + 22} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={s.label.length > 4 ? 52 : 64} fill="#fff" transform={`rotate(${-rot} ${x} ${y})`} style={{filter: 'drop-shadow(0 3px 0 rgba(0,0,0,.18))'}}>{s.label}</text>;
      })}
      <circle cx={cx} cy={cy} r={R * 0.16} fill="url(#hub)" />
      <circle cx={cx} cy={cy} r={R * 0.06} fill={OBJ_INK} opacity={0.85} />
    </svg>
  );
};
const Spinner: React.FC<P> = ({e}) => {
  const {t} = useT();
  const R = (e.size || 560) / 2;
  const n = e.sectors.length; const total = spinFinal(n, e.land ?? 0, e.land_pos ?? 0.5, e.turns ?? 4);
  const g0 = e.A.spin_at, dur = e.spin_dur ?? 3;
  const rot = g0 === undefined ? total : spinRot(t, g0, dur, total);
  const speed = g0 === undefined ? 0 : spinRot(t + 1 / 30, g0, dur, total) - rot;
  const flick = speed > 0.3 ? Math.max(0, 1 - ((rot % PEG) / PEG) * 3) * Math.min(18, 6 + speed) : 0;
  return (
    <div style={{position: 'relative', width: 2 * R + 60, height: 2 * R + 60, filter: SHADOW, marginTop: 50}}>
      {g0 !== undefined ? <CameraMotionBlur samples={8} shutterAngle={200}><Wheel e={e} R={R} /></CameraMotionBlur> : <Wheel e={e} R={R} />}
      <svg width={120} height={150} style={{position: 'absolute', left: R + 30 - 60, top: -62, transform: `rotate(${-flick}deg)`, transformOrigin: '60px 30px'}}>
        <defs><linearGradient id="ptr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#3a4c82" /><stop offset="100%" stopColor={OBJ_INK} /></linearGradient></defs>
        <path d="M60,138 C44,100 18,70 18,44 C18,20 38,6 60,6 C82,6 102,20 102,44 C102,70 76,100 60,138 Z" fill="url(#ptr)" />
        <circle cx={60} cy={42} r={14} fill="#fff" opacity={0.9} />
      </svg>
    </div>
  );
};
export const spinTicks = (e: El) => {
  if (e.A.spin_at === undefined) return [];
  const n = e.sectors.length, total = spinFinal(n, e.land ?? 0, e.land_pos ?? 0.5, e.turns ?? 4), dur = e.spin_dur ?? 3, out: number[] = [];
  let last = 0;
  for (let k = 0; k <= dur * 30; k++) { const tt = e.A.spin_at + k / 30; const c = Math.floor(spinRot(tt, e.A.spin_at, dur, total) / PEG); if (c !== last) { out.push(tt); last = c; } }
  return out;
};

// ---------------------------------------------------------------- jar of sweets ("bag" in specs)
const SWEET_SIZE = (n: number) => (n <= 3 ? 185 : n <= 4 ? 175 : n <= 6 ? 145 : 128);
const SLOTS = (n: number) => {
  const cols = n > 6 ? 4 : n === 4 ? 2 : 3, sz = SWEET_SIZE(n), gap = sz + 16, out: number[][] = [];
  for (let i = 0; i < n; i++) { const r = Math.floor(i / cols), c = i % cols; const nr = Math.min(cols, n - r * cols);
    out.push([(c - (nr - 1) / 2) * gap, 250 - sz / 2 - r * (sz + 4)]); }
  return out;
};
const Jar: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const sw: string[] = e.sweets, n = sw.length, slots = SLOTS(n), JS = 0.8, SZ = SWEET_SIZE(n);
  const fa = e.A.fill_at, dur = e.fill_dur ?? 1.2, pk = e.pick, pa = e.A.pick_at;
  const hlOn = e.A.highlight_at !== undefined && t >= e.A.highlight_at;
  const pulse = hlOn ? Math.max(0, Math.sin(Math.min(Math.PI, (t - e.A.highlight_at) * 6))) : 0;
  const u = pa !== undefined ? clamp((t - pa) / 0.9) : 0;
  const tilt = pa !== undefined && t >= pa && t < pa + 0.5 ? Math.sin(((t - pa) / 0.5) * Math.PI) * -6 : 0;
  const shake = e.A.shake_at !== undefined && t >= e.A.shake_at && t < e.A.shake_at + 0.8 ? Math.sin((t - e.A.shake_at) * 34) * 5 : 0;
  const hidden = e.A.hide_at !== undefined && t >= e.A.hide_at ? ease((t - e.A.hide_at) / 0.4) : 0;
  const JX = 540, JY = 420;                       // jar centre inside the 820px box
  const LAND = {x: 250, y: JY + 330};
  const inJar: React.ReactNode[] = []; let front: React.ReactNode = null;
  sw.forEach((c, i) => {
    const at = fa === undefined ? -99 : fa + (dur * i) / Math.max(1, n); if (t < at) return;
    const k = fa === undefined ? 1 : springAt(f, fps, at, {damping: 9, stiffness: 120, mass: 0.9});
    const [x, y] = slots[i]; const rot = [-18, 14, 26, -8, 10, -22, 4, 18][i % 8];
    const lit = hlOn && c === e.highlight;
    if (i === pk && pa !== undefined && t >= pa) {
      const neck = {x: JX, y: JY - 360 * JS}; const st = {x: JX + x * JS, y: JY + y * JS};
      let px, py, s = 1, inside = false;
      if (u < 0.4) { const kk = Easing.inOut(Easing.cubic)(u / 0.4); px = st.x + (neck.x - st.x) * kk; py = st.y + (neck.y - st.y) * kk; inside = kk < 0.85; }
      else { const kk = Easing.out(Easing.quad)((u - 0.4) / 0.6), peak = neck.y - 160; px = neck.x + (LAND.x - neck.x) * kk;
        py = (1 - kk) * (1 - kk) * neck.y + 2 * (1 - kk) * kk * peak + kk * kk * LAND.y; s = 1 + 0.4 * kk; }
      const landed = t >= pa + 0.9; const b = landed ? Math.abs(Math.sin((t - pa - 0.9) * 10)) * Math.exp(-(t - pa - 0.9) * 6) * 24 : 0;
      const node = <div style={{position: 'absolute', left: px - SZ / 2, top: py - SZ / 2 - b, transform: `scale(${s})`,
        filter: `drop-shadow(0 0 ${16 * u}px rgba(255,255,255,.9)) drop-shadow(0 0 ${30 * u}px rgba(255,214,90,.75))`}}><Sweet c={c} size={SZ} rot={rot * (1 - u)} /></div>;
      if (inside) inJar.push(<div key={i} style={{position: 'absolute', left: (px - JX) / JS - SZ / 2, top: (py - JY) / JS - SZ / 2}}><Sweet c={c} size={SZ} rot={rot} /></div>);
      else front = <>{landed && <div style={{position: 'absolute', left: LAND.x - 110, top: LAND.y + 70, width: 220, height: 44, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(90,40,30,.38), rgba(90,40,30,0))'}} />}{node}</>;
      return;
    }
    inJar.push(<div key={i} style={{position: 'absolute', left: x - SZ / 2, top: y - SZ / 2 - (1 - k) * 760, transform: `scale(${1 + (lit ? 0.25 * pulse : 0)})`,
      filter: lit ? 'drop-shadow(0 0 26px rgba(255,80,100,.85))' : undefined}}><Sweet c={c} size={SZ} rot={c === '?' ? 0 : rot / 2} /></div>);
  });
  const totQ = e.total && String(e.total).includes('?');
  return (
    <div style={{position: 'relative', width: W, height: 820}}>
      {e.label && <div style={{position: 'absolute', top: 0, width: W, textAlign: 'center'}}><Txt size={58}>{e.label}</Txt></div>}
      <div style={{position: 'absolute', left: JX - 280, top: JY + 300, width: 560, height: 70, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(90,55,25,.32), rgba(90,55,25,0))'}} />
      <div style={{position: 'absolute', left: JX, top: JY, transform: `scale(${JS}) rotate(${tilt + shake}deg)`, transformOrigin: '0 390px'}}>
        <Img src={staticFile('img/jar.png')} style={{position: 'absolute', width: 900, left: -450, top: -450, filter: SHADOW}} />
        <div style={{position: 'absolute', left: -450, top: -450, width: 900, height: 900, clipPath: 'inset(150px 138px 58px 134px round 70px)'}}>
          <div style={{position: 'absolute', left: 450, top: 450}}>
            <div style={{position: 'absolute', left: -230, top: 300, width: 460, height: 70, borderRadius: '50%', background: 'radial-gradient(closest-side, rgba(40,60,90,.3), rgba(40,60,90,0))'}} />
            {inJar}
          </div>
        </div>
        <Img src={staticFile('img/jar.png')} style={{position: 'absolute', width: 900, left: -450, top: -450, opacity: 0.16 + 0.8 * hidden}} />
        {hidden > 0.6 && <div style={{position: 'absolute', left: -60, top: -30, opacity: (hidden - 0.6) / 0.4}}><Txt size={150} c={MUTED}>?</Txt></div>}
      </div>
      {front}
      {e.total && <div style={{position: 'absolute', top: 760, width: W, display: 'flex', justifyContent: 'center'}}>
        <Card style={{padding: '8px 34px', borderRadius: 30}}><Txt size={54} c={totQ ? col('pink') : hlOn ? col('lime') : INK}>{e.total}</Txt></Card></div>}
      {pa !== undefined && <Burst at={pa + 0.9} x={LAND.x} y={LAND.y} />}
    </div>
  );
};

// ---------------------------------------------------------------- the rest of the library
const Title: React.FC<P> = ({e}) => <div style={{maxWidth: 960, textAlign: 'center'}}><Txt size={e.size || 120} c={col(e.color)} style={{textShadow: '0 6px 14px rgba(70,45,20,.12)'}}>{e.text}</Txt></div>;
const Text: React.FC<P> = ({e}) => <div style={{maxWidth: 940, textAlign: 'center'}}><Txt size={e.size || 50} w={600} c={col(e.color, 'muted')} style={{lineHeight: 1.25}}>{e.text}</Txt></div>;
const Pill: React.FC<P> = ({e}) => {
  const c = pal(e.color, 'lime');
  return <div style={{fontFamily: FONT, fontWeight: 700, fontSize: e.size || 60, color: '#fff', padding: '14px 46px', borderRadius: 999, transform: `rotate(${e.tilt ?? -2}deg)`,
    background: `linear-gradient(180deg, ${c[0]}, ${c[1]})`, boxShadow: `0 14px 28px ${c[2]}55, inset 0 3px 0 rgba(255,255,255,.35)`, textShadow: '0 2px 0 rgba(0,0,0,.12)', whiteSpace: 'nowrap'}}>{e.text}</div>;
};
const Equation: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const hl = e.A.highlight_at, on = hl !== undefined && t >= hl, k = on ? springAt(f, fps, hl, {damping: 8, stiffness: 200, mass: 0.5}) : 0;
  return <Card style={{padding: '22px 56px', textAlign: 'center', transform: `scale(${1 + 0.08 * Math.sin(Math.min(Math.PI, k * Math.PI))})`, boxShadow: on ? `${SOFT}, 0 0 0 8px ${PAL.lime[1]}55` : SOFT}}>
    {e.caption && <div style={{marginBottom: 14}}><Txt size={64} c={col(e.caption_color, 'yellow')}>{e.caption}</Txt></div>}
    <Eq text={e.text} size={e.size || 96} colors={e.colors} seen={e.A.tokens_at ? (i) => { const a = e.A.tokens_at[Math.min(i, e.A.tokens_at.length - 1)]; return t < a ? 0 : springAt(f, fps, a, {damping: 10, stiffness: 200, mass: 0.5}); } : undefined} color={on ? col(e.highlight_color, 'lime') : col(e.color)} /></Card>;
};
const BigNum: React.FC<P> = ({e}) => {
  const {t} = useT();
  const v0 = e.from ?? 0, v1 = e.to, k = ease((t - e.at) / (e.count_dur ?? 1.2)), v = v0 + (v1 - v0) * k, dec = e.decimals ?? 0;
  let num = v.toFixed(dec); if (e.commas) num = Number(num).toLocaleString('en-GB', {minimumFractionDigits: dec, maximumFractionDigits: dec});
  const c = pal(e.color, 'lime');
  return <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
    <span style={{fontFamily: FONT, fontWeight: 700, fontSize: e.size || 220, lineHeight: 1, backgroundImage: `linear-gradient(180deg, ${c[0]}, ${c[1]} 60%, ${c[2]})`,
      WebkitBackgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 10px 14px rgba(70,45,20,.18))'}}>{`${e.prefix || ''}${num}${e.suffix || ''}`}</span>
    {e.label && <Txt size={48} w={600} c={MUTED} style={{marginTop: 10}}>{e.label}</Txt>}</div>;
};
const RowIcon: React.FC<{spec: string; size: number; i: number}> = ({spec, size, i}) => {
  const [kind, val] = spec.includes(':') ? spec.split(':') : ['text', spec];
  if (kind === 'coin') return <Coin face={val} size={size} silver={i % 2 === 1} />;
  if (kind === 'die') return <Die face={Number(val)} size={size * 0.9} />;
  if (kind === 'icon') return <Icon name={val} size={size} />;
  if (kind === 'sweet') return <Sweet c={val} size={size} />;
  return <Txt size={size * 0.7}>{val}</Txt>;
};
const Rows: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const rev: number[] = e.A.reveal || e.items.map(() => e.at); const hl = e.A.highlight_at, on = hl !== undefined && t >= hl, hs = new Set(e.highlight || []);
  const ncol = Math.max(0, ...e.items.map((it: any) => (it.icons || []).length));
  return <div style={{display: 'flex', flexDirection: 'column', gap: 22, width: 860}}>
    {e.headers && <div style={{display: 'flex', gap: 60, paddingLeft: 120}}>{e.headers.map((h: string, j: number) => <Txt key={j} size={36} w={600} c={MUTED}>{h}</Txt>)}</div>}
    {e.items.map((it: any, i: number) => {
      const k = t < rev[i] ? 0 : springAt(f, fps, rev[i], {damping: 12, stiffness: 180, mass: 0.6}); const lit = on && hs.has(i), dim = on && e.dim_others !== false && hs.size > 0 && !lit;
      return <div key={i} style={{display: 'flex', alignItems: 'center', gap: 34, height: 128, padding: '0 34px', borderRadius: 34, opacity: k <= 0.01 ? 0.25 : dim ? 0.5 : 1,
        background: `linear-gradient(160deg, ${SURF[0]}, ${SURF[1]})`, boxShadow: lit ? `${SOFT}, 0 0 0 6px ${PAL.lime[1]}` : SOFT,
        transform: `translateX(${(1 - Math.min(1, k)) * 80}px) scale(${0.9 + 0.1 * Math.min(1, k)})`}}>
        <Txt size={40} c={MUTED} style={{width: 34}}>{i + 1}</Txt>
        {ncol > 0 && <div style={{display: 'flex', gap: 24, width: ncol * 124}}>{(it.icons || []).map((ic: string, j: number) => k > 0.01 && <RowIcon key={j} spec={ic} size={100 * Math.min(1, k)} i={j} />)}</div>}
        <Txt size={50} c={lit ? col('lime') : INK}>{it.label || ''}</Txt>
      </div>;
    })}
  </div>;
};
const Coins: React.FC<P> = ({e}) => {
  const {t} = useT();
  const faces: string[] = e.faces || ['H', 'T'], n = faces.length, size = n === 1 ? (e.size || 300) : Math.min(e.size || 300, 820 / n - 40), land = e.A.land;
  return <div style={{display: 'flex', gap: 60, alignItems: 'flex-start'}}>{faces.map((fc, i) => {
    const spinning = e.spin && (land === undefined || t < land);
    return <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, transform: `translateY(${spinning ? -Math.abs(Math.sin(t * 5 + i)) * 60 : 0}px)`}}>
      <Coin face={fc} size={size} spin={spinning ? t * (7.5 + i * 0.6) + i : undefined} silver={i % 2 === 1} />
      {e.labels && <Txt size={38} w={600} c={MUTED}>{e.labels[i]}</Txt>}</div>;
  })}</div>;
};
const Dice: React.FC<P> = ({e}) => {
  const {t} = useT();
  const size = e.size || 170;
  return <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 70, width: 3 * size + 180}}>{e.faces.map((fc: number, i: number) => {
    const land = 0.6 + 0.3 * i, tt = t - e.at, rolling = e.roll !== false && tt < land, kk = clamp(tt / land);
    return <div key={i} style={{transform: rolling ? `translateY(${-140 * (1 - kk) ** 2}px)` : undefined}}>
      <Die face={rolling ? 1 + ((Math.floor(t * 22) + i * 3) % 6) : fc} size={size} rot={rolling ? (1 - kk) * 260 + i * 17 : (i % 2 ? 4 : -4)} /></div>;
  })}</div>;
};
const Grid: React.FC<P> = ({e}) => {
  const {t} = useT();
  const n = e.n || 100, cols = e.cols || 10, cell = e.cell || 75, on = e.on || 0, c = pal(e.color, 'lime');
  // deterministic shuffle so lit cells look scattered
  const order = Array.from({length: n}, (_, i) => i); let s = e.seed || 7; for (let i = n - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const lit = new Set(order.slice(0, on)); const p = clamp((t - (e.A.fill_at ?? e.at)) / (e.fill_dur ?? 1.5)); const done = Math.floor(p * n); let got = 0;
  for (let i = 0; i < done; i++) if (lit.has(i)) got++;
  return <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26}}>
    <div style={{display: 'grid', gridTemplateColumns: `repeat(${cols}, ${cell - 12}px)`, gap: 12}}>{Array.from({length: n}).map((_, i) => {
      const filled = i < done, hit = lit.has(i);
      return <div key={i} style={{width: cell - 12, height: cell - 12, borderRadius: Math.min(16, cell * 0.2),
        background: filled ? (hit ? `linear-gradient(145deg, ${c[0]}, ${c[1]})` : '#e7ddcd') : 'rgba(255,255,255,.6)',
        boxShadow: filled && hit ? `0 6px 10px ${c[2]}44, inset 0 2px 0 rgba(255,255,255,.4)` : 'inset 0 0 0 3px #eadfcf', transform: filled && hit && i === done - 1 ? 'scale(1.15)' : undefined}} />;
    })}</div>
    {e.counter !== false && <div style={{display: 'flex', alignItems: 'baseline', gap: 18}}><Txt size={120} c={c[1]}>{got}</Txt><Txt size={48} w={600}>{e.label || ''}</Txt></div>}
  </div>;
};
const Bar: React.FC<P> = ({e}) => {
  const {t} = useT();
  const parts = e.parts, tot = parts.reduce((a: number, p: any) => a + p.v, 0), g = ease((t - (e.A.grow_at ?? e.at)) / 0.9);
  return <div style={{width: 880}}>
    <div style={{display: 'flex', height: 130, borderRadius: 36, background: '#ece2d3', overflow: 'hidden', boxShadow: SOFT}}>
      {parts.map((p: any, i: number) => { const c = pal(p.color, 'lime'); return <div key={i} style={{width: `${(100 * p.v * g) / tot}%`, background: `linear-gradient(180deg, ${c[0]}, ${c[1]})`,
        borderRight: i < parts.length - 1 ? '5px solid rgba(255,255,255,.85)' : undefined, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden'}}>
        {g > 0.6 && <Txt size={52} c="#fff" style={{textShadow: '0 2px 0 rgba(0,0,0,.15)'}}>{p.text ?? `${p.v}%`}</Txt>}</div>; })}
    </div>
    <div style={{display: 'flex', marginTop: 18}}>{parts.map((p: any, i: number) => <div key={i} style={{width: `${(100 * p.v) / tot}%`, textAlign: 'center', opacity: g > 0.9 ? 1 : 0}}><Txt size={36} w={600} c={MUTED}>{p.label || ''}</Txt></div>)}</div>
  </div>;
};
const Steps: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const ats: number[] = e.A.steps || e.items.map(() => e.at); const ac = ['lime', 'cyan', 'yellow', 'pink'];
  return <div style={{display: 'flex', flexDirection: 'column', gap: 30}}>{e.items.map((it: any, i: number) => {
    const k = t < ats[i] ? 0 : springAt(f, fps, ats[i]); if (k <= 0.01) return <div key={i} style={{height: 210}} />;
    const c = pal(ac[i % 4]);
    return <Card key={i} style={{display: 'flex', alignItems: 'center', gap: 34, width: 860, height: 200, padding: '0 40px', transform: `scale(${0.7 + 0.3 * k})`, opacity: Math.min(1, 2 * k)}}>
      <div style={{width: 110, height: 110, borderRadius: 55, background: `linear-gradient(145deg, ${c[0]}, ${c[1]})`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Txt size={64} c="#fff">{i + 1}</Txt></div>
      <div style={{display: 'flex', flexDirection: 'column'}}><Txt size={72}>{it.big}</Txt>{it.small && <Txt size={40} w={600} c={MUTED}>{it.small}</Txt>}</div></Card>;
  })}</div>;
};
const Triangle: React.FC<P> = ({e}) => {
  const {t} = useT();
  const on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, hs = new Set(e.highlight || []);
  const B = [250, 470], A = [850, 470], C = [250, 40];
  const side = (p: number[], q: number[], name: string, lab: string, off: number[]) => { const lit = on && hs.has(name), c = lit ? col('lime') : INK;
    return <g key={name}><line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={c} strokeWidth={lit ? 16 : 10} strokeLinecap="round" />
      {lab && <text x={(p[0] + q[0]) / 2 + off[0]} y={(p[1] + q[1]) / 2 + off[1]} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={64} fill={c}>{lab}</text>}</g>; };
  return <svg width={1080} height={580} style={{filter: SHADOW}}>
    <defs><linearGradient id="trf" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={SURF[0]} /><stop offset="100%" stopColor={SURF[1]} /></linearGradient></defs>
    <polygon points={`${B} ${A} ${C}`} fill="url(#trf)" />
    <rect x={B[0]} y={B[1] - 54} width={54} height={54} fill="none" stroke={MUTED} strokeWidth={5} />
    {side(B, A, 'adj', e.adj, [0, 76])}{side(B, C, 'opp', e.opp, [-80, 20])}{side(C, A, 'hyp', e.hyp, [70, -30])}
    {e.angle && <><path d={`M ${A[0] - 120} ${A[1]} A 120 120 0 0 1 ${A[0] - 104} ${A[1] - 60}`} fill="none" stroke={col('cyan')} strokeWidth={7} />
      <text x={A[0] - 175} y={A[1] - 22} fontFamily={FONT} fontWeight={700} fontSize={54} fill={col('cyan')}>{e.angle}</text></>}
  </svg>;
};
const Graph: React.FC<P> = ({e}) => {
  const {t} = useT();
  const [x0, x1] = e.xrange || [-3, 3], [y0, y1] = e.yrange || [-1, 9], Wd = 820, Ht = 580, L = 130, T = 40;
  const X = (x: number) => L + ((x - x0) / (x1 - x0)) * Wd, Y = (y: number) => T + Ht - ((y - y0) / (y1 - y0)) * Ht;
  const fn = new Function('x', 'with (Math) { return ' + String(e.fn).replace(/\*\*/g, '**') + '; }') as (x: number) => number;
  const pts: string[] = []; for (let i = 0; i <= 160; i++) { const x = x0 + ((x1 - x0) * i) / 160; const y = fn(x); if (isFinite(y) && y >= y0 - 5 && y <= y1 + 5) pts.push(`${X(x)},${Y(y)}`); }
  const p = ease((t - (e.A.draw_at ?? e.at)) / 1.4), len = 3000; const tk = e.ticks;
  return <svg width={1080} height={680}><defs><clipPath id="gc"><rect x={L} y={T} width={Wd} height={Ht} /></clipPath></defs>
    <rect x={L} y={T} width={Wd} height={Ht} rx={30} fill={SURF[0]} opacity={0.75} />
    {tk && Array.from({length: Math.floor((x1 - x0) / tk[0]) + 1}).map((_, i) => { const x = Math.ceil(x0 / tk[0]) * tk[0] + i * tk[0]; return x <= x1 && <g key={'x' + i}><line x1={X(x)} y1={T} x2={X(x)} y2={T + Ht} stroke="#efe5d6" strokeWidth={3} /><text x={X(x)} y={Y(0) + 46} textAnchor="middle" fontFamily={FONT} fontSize={34} fill={MUTED}>{x}</text></g>; })}
    {tk && Array.from({length: Math.floor((y1 - y0) / tk[1]) + 1}).map((_, i) => { const y = Math.ceil(y0 / tk[1]) * tk[1] + i * tk[1]; return y <= y1 && y !== 0 && <g key={'y' + i}><line x1={L} y1={Y(y)} x2={L + Wd} y2={Y(y)} stroke="#efe5d6" strokeWidth={3} /><text x={X(0) - 18} y={Y(y) + 12} textAnchor="end" fontFamily={FONT} fontSize={34} fill={MUTED}>{y}</text></g>; })}
    <line x1={L} y1={Y(0)} x2={L + Wd} y2={Y(0)} stroke={INK} strokeWidth={5} /><line x1={X(0)} y1={T} x2={X(0)} y2={T + Ht} stroke={INK} strokeWidth={5} />
    <polyline points={pts.join(' ')} fill="none" stroke={col(e.color, 'pink')} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" clipPath="url(#gc)" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
    {(e.points || []).map(([px, py]: number[], i: number) => p > 0.9 && <circle key={i} cx={X(px)} cy={Y(py)} r={18} fill={col('lime')} stroke="#fff" strokeWidth={6} />)}
    {e.label && <text x={L + Wd - 20} y={T + 60} textAnchor="end" fontFamily={FONT} fontWeight={700} fontSize={52} fill={col(e.color, 'pink')}>{e.label}</text>}
  </svg>;
};
const NumberLine: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const a = e.from ?? 0, b = e.to ?? 10, st = e.step ?? 1, x0 = 110, x1 = 970, X = (v: number) => x0 + ((v - a) / (b - a)) * (x1 - x0);
  const ticks: number[] = []; for (let v = a; v <= b + 1e-9; v += st) ticks.push(Number(v.toFixed(6)));
  const k = e.point !== undefined ? springAt(f, fps, e.A.point_at ?? e.at, {damping: 14, stiffness: 90}) : 0; const pv = a + ((e.point ?? a) - a) * k;
  return <svg width={1080} height={260}>
    <line x1={x0 - 20} y1={150} x2={x1 + 20} y2={150} stroke={INK} strokeWidth={8} strokeLinecap="round" />
    {ticks.map((v) => <g key={v}><line x1={X(v)} y1={130} x2={X(v)} y2={170} stroke={INK} strokeWidth={6} strokeLinecap="round" /><text x={X(v)} y={222} textAnchor="middle" fontFamily={FONT} fontWeight={600} fontSize={40} fill={v === 0 ? INK : MUTED}>{v}</text></g>)}
    {e.point !== undefined && <g transform={`translate(${X(pv)},150)`}><path d="M0,-12 C-14,-40 -36,-56 -36,-80 C-36,-100 -20,-114 0,-114 C20,-114 36,-100 36,-80 C36,-56 14,-40 0,-12 Z" fill={col('pink')} /><circle cx={0} cy={-80} r={13} fill="#fff" />
      {e.label && <text x={0} y={-130} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={50} fill={col('pink')}>{e.label}</text>}</g>}
  </svg>;
};
const Ladder: React.FC<P> = ({e}) => {
  const {t} = useT();
  const r = Number(e.ratio ?? 0.6), th = Math.asin(clamp(r, 0.05, 0.98)), gy = 560, wx = 330, Lp = Math.min(820, 520 / r);
  const on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, hs = new Set(e.highlight || []);
  const g = e.A.grow_at !== undefined ? ease((t - e.A.grow_at) / 1.1) : 1, ph = e.lean ? 1.9 + (th - 1.9) * g : th * g, fx = wx + (e.lean ? 36 : 0) + Lp * Math.cos(th), tx = fx - Lp * Math.cos(ph), ty = gy - Lp * Math.sin(ph);
  const top = gy - Lp * Math.sin(th), bld = e.wall === 'building', wl = bld ? 90 : 160, wtop = bld ? 20 : Math.max(20, top - 60);
  const lit = on && hs.has('len'), lc = lit ? col('lime') : PAL.orange[1], done = g >= 0.999, hl = on && hs.has('height'), hc = hl ? col('lime') : col('pink');
  const ux = (tx - fx) / Lp, uy = (ty - gy) / Lp, nx = e.lean ? 28 : -uy * 24, ny = e.lean ? 0 : ux * 24, ac = col(e.lean ? 'red' : 'cyan');
  return <svg width={1080} height={660} style={{filter: SHADOW}}>
    <defs><linearGradient id="wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={bld ? '#cfe0f7' : '#f0b49a'} /><stop offset="100%" stopColor={bld ? '#a9c3e8' : '#d98b6c'} /></linearGradient></defs>
    <rect x={wl} y={wtop} width={wx - wl} height={gy - wtop} rx={14} fill="url(#wall)" />
    {bld ? Array.from({length: Math.floor((gy - wtop - 90) / 95)}).map((_, i) => [0, 1].map((j) => <rect key={i + '-' + j} x={wl + 26 + j * 100} y={wtop + 36 + i * 95} width={60} height={55} rx={8} fill="#fff6cf" />))
      : Array.from({length: Math.floor((gy - wtop) / 40)}).map((_, i) => <line key={i} x1={wl} y1={gy - 40 * (i + 1)} x2={wx} y2={gy - 40 * (i + 1)} stroke="rgba(255,255,255,.45)" strokeWidth={4} />)}
    <rect x={40} y={gy} width={1000} height={24} rx={12} fill="#c9e7b0" />
    {[1, -1].map((sg) => <line key={sg} x1={fx + sg * nx} y1={gy + sg * ny} x2={tx + sg * nx} y2={ty + sg * ny} stroke={lc} strokeWidth={14} strokeLinecap="round" />)}
    {Array.from({length: Math.floor(Lp / 62) - 1}).map((_, k) => { const px = fx + ux * (k + 1) * 62, py = gy + uy * (k + 1) * 62; return <line key={k} x1={px + nx} y1={py + ny} x2={px - nx} y2={py - ny} stroke={lc} strokeWidth={8} strokeLinecap="round" />; })}
    {e.angle && ph > 0.05 && <><path d={`M ${fx - 130} ${gy} A 130 130 0 0 1 ${fx - 130 * Math.cos(ph)} ${gy - 130 * Math.sin(ph)}`} fill="none" stroke={ac} strokeWidth={7} /><text x={fx - (e.lean ? 245 : 200)} y={gy - 30} fontFamily={FONT} fontWeight={700} fontSize={54} fill={ac}>{e.angle}</text></>}
    {e.len && done && <text x={(fx + tx) / 2 + 100} y={(gy + ty) / 2 - 30} fontFamily={FONT} fontWeight={700} fontSize={64} fill={lc} stroke={SURF[0]} strokeWidth={8} paintOrder="stroke">{e.len}</text>}
    {e.base && done && <g><line x1={wx + 12} y1={gy + 12} x2={fx - 12} y2={gy + 12} stroke={col(String(e.base).includes('?') ? 'pink' : 'cyan')} strokeWidth={16} strokeLinecap="round" />
      <text x={(wx + fx) / 2} y={gy + 84} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={64} fill={col(String(e.base).includes('?') ? 'pink' : 'cyan')}>{e.base}</text></g>}
    {e.note && <text x={800} y={130} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={72} fill={col('cyan')} stroke={SURF[0]} strokeWidth={10} paintOrder="stroke">{e.note}</text>}
    {e.height && done && <g><line x1={wx + 45} y1={top + 10} x2={wx + 45} y2={gy - 10} stroke={hc} strokeWidth={8} strokeLinecap="round" />
      <text x={wx + 75} y={(top + gy) / 2 + 20} fontFamily={FONT} fontWeight={700} fontSize={64} fill={hc} stroke={SURF[0]} strokeWidth={8} paintOrder="stroke">{e.height}</text></g>}
  </svg>;
};
// real-world cosine: a skate ramp made of 1 m planks on 1 m ground tiles (same unit, so ground ÷ ramp can be counted)
const RampBoard: React.FC<{x: number; y: number; rot: number; o: number; roll: number}> = ({x, y, rot, o, roll}) => (
  <g transform={`translate(${x},${y}) rotate(${rot})`} opacity={o}>
    {[-52, 52].map((w) => <g key={w} transform={`translate(${w},-17) rotate(${roll})`}><circle r={17} fill={PAL.pink[1]} /><circle r={7} fill="#fff" /><circle cx={0} cy={-11} r={3} fill="#fff" /></g>)}
    <path d="M -112,-62 Q -94,-40 -70,-40 L 70,-40 Q 94,-40 112,-62" fill="none" stroke={PAL.purple[2]} strokeWidth={18} strokeLinecap="round" />
    <path d="M -112,-66 Q -94,-45 -70,-45 L 70,-45 Q 94,-45 112,-66" fill="none" stroke={PAL.purple[0]} strokeWidth={8} strokeLinecap="round" />
  </g>
);
const Ramp: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const len = e.len ?? 5, gr = e.ground ?? 4, a0 = Math.acos(gr / len), a1 = ((e.tilt ?? 0) * Math.PI) / 180;
  const rise = e.A.rise_at !== undefined ? ease((t - e.A.rise_at) / 1.5) : 1, rising = rise < 0.995;
  const a = rising ? a0 * rise : e.A.tilt_at !== undefined ? a0 + (a1 - a0) * ease((t - e.A.tilt_at) / 1.3) : a0;
  const from = e.from_len ?? len, L = e.A.extend_at !== undefined ? from + (len - from) * ease((t - e.A.extend_at) / 1.4) : len;
  const gy = 590, u = Math.min(760 / gr, 470 / (len * Math.sin(Math.max(a0, a1)))), cs = Math.cos(a), sn = Math.sin(a), fx = (1080 - (e.A.tilt_at !== undefined && !e.ghost ? L * cs : gr) * u) / 2;
  const at = (d: number, off = 0) => [fx + d * u * cs - off * sn, gy - d * u * sn - off * cs];
  const grp = e.group ?? len, gg = e.ground_group ?? gr, C = [PAL.orange, PAL.yellow], G = [PAL.cyan, ['#a9d8ff', '#5eaef7', '#2e78eb']];
  const split = (i: number) => { const s = e.A.split_at; return s === undefined ? 0 : t >= s && Math.floor(i / grp) % 2 ? 1 : 0; };
  const cnt = e.A.count_at || [], gs: number[] | undefined = e.A.ground_at, on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, hs = new Set(e.highlight || []);
  const pulse = (n: string) => (on && hs.has(n) ? 1 + 0.12 * Math.sin((t - e.A.highlight_at) * 7) * Math.max(0, 1 - (t - e.A.highlight_at) / 1.6) : 1);
  const named = (i: number) => (e.A.labels_at || [])[i] !== undefined && t >= e.A.labels_at[i], names = e.names || [];
  const top = at(L), th = 34, deg = (a * 180) / Math.PI;
  const q = String(e.ground_label ?? '').includes('?'), gc = q ? 'pink' : 'cyan';
  const joined = e.A.extend_at === undefined ? 1 : ease((t - e.A.extend_at) / 0.7), Lp = e.A.extend_at !== undefined && t < e.A.extend_at ? from : len;
  const lm = at((named(1) ? L : Lp) / 2, named(1) ? 118 : 150), gk = named(0) ? springAt(f, fps, e.A.labels_at[0]) : 1, hk = named(1) ? springAt(f, fps, e.A.labels_at[1]) : 1;
  const ap = e.A.angle_at !== undefined && t >= e.A.angle_at ? Math.max(0, Math.sin(((t - e.A.angle_at) / 0.9) * Math.PI)) * (t < e.A.angle_at + 0.9 ? 1 : 0) : 0;
  // the board rolls down, over the ground and away; then again
  const r0 = e.A.roll_at, per = e.roll_every ?? 2.6, r = r0 === undefined || t < r0 ? 0 : ((t - r0) % per) / 1.9;
  let board: React.ReactNode = null;
  if (r0 !== undefined && r < 1) { const d = (L - 0.75) * u * (1 - 1.35 * Math.pow(Math.max(0, r), 1.7)); const p = d >= 0 ? at(d / u, th / 2) : [fx + d, gy - 4];
    board = <RampBoard x={p[0]} y={p[1]} rot={d >= 0 ? -deg : -deg * clamp(1 + d / 60)} roll={d * 1.6} o={r < 0 ? 1 : clamp((1 - r) * 5)} />; }
  return <svg width={1080} height={740} style={{filter: SHADOW, overflow: 'visible'}}>
    <defs><linearGradient id="rmp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={SURF[0]} /><stop offset="100%" stopColor={SURF[1]} /></linearGradient></defs>
    <polygon points={`${fx},${gy} ${top[0]},${gy} ${top}`} fill="url(#rmp)" />
    {[0.36, 0.68, 1].map((k) => { const p = at(L * k); return <line key={k} x1={p[0] - (k === 1 ? 8 : 0)} y1={p[1]} x2={p[0] - (k === 1 ? 8 : 0)} y2={gy} stroke="#c3cbe0" strokeWidth={14} />; })}
    <rect x={30} y={gy} width={1020} height={58} rx={16} fill="#c9e7b0" />
    {!q && (rising || e.A.tilt_at !== undefined) && <rect x={fx + 4} y={gy + 4} width={L * cs * u - 8} height={50} rx={12} fill={PAL.cyan[1]} stroke={PAL.cyan[2]} strokeWidth={3} />}
    {e.ghost && <g opacity={0.45}><line x1={fx} y1={gy - th / 2} x2={fx + gr * u} y2={gy - th / 2 - len * u * Math.sin(a0)} stroke={PAL.orange[0]} strokeWidth={26} strokeLinecap="round" strokeDasharray="2 40" />
      <line x1={fx + 8} y1={gy + 78} x2={fx + gr * u} y2={gy + 78} stroke={PAL.cyan[0]} strokeWidth={14} strokeLinecap="round" strokeDasharray="2 26" /></g>}
    {!e.hide_ground && q && !(gs && t >= gs[gs.length - 1] + 0.6) && <rect x={fx + 4} y={gy + 4} width={L * cs * u - 8} height={50} rx={12} fill="#fff" stroke={PAL.pink[1]} strokeWidth={6} strokeDasharray="16 10" />}
    {e.lost && !rising && <rect x={fx + gr * u + 6} y={gy + 6} width={(len - gr) * u - 12} height={46} rx={12} fill="rgba(255,255,255,.55)" stroke={PAL.pink[1]} strokeWidth={5} strokeDasharray="14 10" />}
    {!e.hide_ground && Array.from({length: Math.round(gr)}).map((_, i) => { const g = Math.floor(i / gg), ga = gs?.[g], k = gs ? (ga !== undefined && t >= ga ? springAt(f, fps, ga + (i % gg) * 0.12) : 0) : 1;
      const c = G[gs ? g % 2 : 0], wait = k < 0.02 || (q && !gs) || rising || e.A.tilt_at !== undefined, lk = pulse('ground');
      if (wait || i + 0.5 > L * cs + 0.01) return null;   // unknown ground stays one dashed strip, so nobody can count the answer
      return <g key={i} transform={`translate(${fx + (i + 0.5) * u},${gy + 29}) scale(${0.5 + 0.5 * k},${(0.5 + 0.5 * k) * lk})`}>
        <rect x={-u / 2 + 4} y={-25} width={u - 8} height={50} rx={12} fill={c[1]} stroke={c[2]} strokeWidth={3} />
        <rect x={-u / 2 + 12} y={-19} width={u - 24} height={10} rx={5} fill="rgba(255,255,255,.4)" />
        {cnt[0] !== undefined && t >= cnt[0] + i * 0.2 && <text y={17} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={48} fill="#fff">{i + 1}</text>}</g>; })}
    {Array.from({length: Lp}).map((_, i) => { const w = 1, p = at(i + 0.5 + (i >= from ? (1 - joined) * 2.2 : 0)), c = C[split(i)], lk = pulse('len');
      return <g key={i} transform={`translate(${p[0]},${p[1]}) rotate(${-deg}) scale(1,${lk})`}>
        <rect x={(-u * w) / 2 + 4} y={-th / 2 - 8} width={Math.max(2, u * w - 8)} height={th + 14} rx={12} fill={c[1]} stroke={c[2]} strokeWidth={3} />
        {w > 0.5 && <rect x={(-u * w) / 2 + 14} y={-th / 2 - 2} width={Math.max(2, u * w - 28)} height={9} rx={4} fill="rgba(255,255,255,.45)" />}
        {cnt[1] !== undefined && t >= cnt[1] + i * 0.2 && <text y={17} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={46} fill="#fff">{i + 1}</text>}</g>; })}
    {e.angle && <><path d={`M ${fx + 150},${gy - 4} A 150 150 0 0 0 ${fx + 150 * cs},${gy - 150 * sn}`} fill="none" stroke={col('red')} strokeWidth={9 + 9 * ap} strokeLinecap="round" />
      <text opacity={e.A.angle_at !== undefined && !e.angle_pulse && t < e.A.angle_at ? 0 : 1} x={fx + 200 * Math.cos(a / 2.2)} y={gy - 200 * Math.sin(a / 2.2) + 18} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={62 + 26 * ap} fill={col('red')}>{e.angle}</text></>}
    {(e.len_label || named(1)) && <text transform={`translate(${lm[0]},${lm[1]}) rotate(${named(1) ? -deg : 0}) scale(${named(1) ? 0.6 + 0.4 * hk : 1})`} y={named(1) ? 0 : 20} textAnchor="middle" fontFamily={FONT} fontWeight={700}
      fontSize={named(1) ? 70 : 76} fill={col('orange') === PAL.orange[1] ? PAL.orange[2] : col('orange')} stroke={SURF[0]} strokeWidth={10} paintOrder="stroke">{named(1) ? names[1] : Lp < len && e.from_label ? e.from_label : e.len_label}</text>}
    {(e.ground_label || named(0)) && <text transform={`translate(${fx + (gr * u) / 2},${gy + 128}) scale(${named(0) ? 0.6 + 0.4 * gk : 1})`} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={named(0) ? 70 : 76} fill={col(!named(0) && gs && e.ground_total && t >= gs[gs.length - 1] ? 'lime' : gc)}
      stroke={SURF[0]} strokeWidth={10} paintOrder="stroke">{named(0) ? names[0] : gs && e.ground_total && t >= gs[gs.length - 1] ? e.ground_total : rising ? '' : e.ground_label}</text>}
    {board}
  </svg>;
};
// real-world cosine: a crane. Arm + angle known -> how far out the load lands (half the arm folds down to show cos 60° = 1/2)
const Crane: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const A = 600, px = 360, py = 560, gy = 700, a1 = ((e.deg ?? 60) * Math.PI) / 180, a0 = 0.3, k = e.A.grow_at !== undefined ? ease((t - e.A.grow_at) / 1.6) : 1, a = a0 + (a1 - a0) * k;
  const tx = px + A * Math.cos(a), ty = py - A * Math.sin(a), sway = Math.sin(t * 1.7) * 9 * (e.A.load_at !== undefined && t > e.A.load_at + 1.4 ? 0 : 1);
  const lk = e.A.load_at !== undefined ? ease((t - e.A.load_at) / 1.4) : 0, ly = Math.min(gy - 130, ty + 90 + (gy - 130 - ty - 90) * lk);
  const h = e.A.half_at, hk = h !== undefined ? clamp((t - h) / 0.35) : 0, fold = h !== undefined ? ease((t - h - 0.5) / 1.1) : 0, ha = a1 * (1 - fold), H = A / 2;
  const on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, rl = on ? e.reach_total ?? e.reach : e.reach, rs = on ? springAt(f, fps, e.A.highlight_at) : 1;
  const ux = Math.cos(a), uy = -Math.sin(a), nx = -uy * 20, ny = ux * 20, N = 12;
  return <svg width={1080} height={780} style={{filter: SHADOW, overflow: 'visible'}}>
    <defs><linearGradient id="crb" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffd84d" /><stop offset="100%" stopColor="#f0a800" /></linearGradient></defs>
    <rect x={30} y={gy} width={1020} height={40} rx={18} fill="#c9e7b0" />
    <line x1={px} y1={py} x2={px + A * Math.cos(a1)} y2={py} stroke={MUTED} strokeWidth={6} strokeDasharray="14 12" />
    <line x1={tx} y1={ty} x2={tx + sway} y2={ly} stroke={OBJ_INK} strokeWidth={6} />
    <image href={staticFile('icons/package.png')} x={tx + sway - 78} y={ly - 14} width={156} height={156} />
    {[1, -1].map((g) => <line key={g} x1={px + g * nx} y1={py + g * ny} x2={tx + (g * nx) / 2} y2={ty + (g * ny) / 2} stroke="#f0a800" strokeWidth={13} strokeLinecap="round" />)}
    {Array.from({length: N}).map((_, i) => { const p = (i / N) * A, r = ((i + 1) / N) * A, g = i % 2 ? 1 : -1, w = 1 - i / N / 2, w2 = 1 - (i + 1) / N / 2;
      return <line key={i} x1={px + ux * p + g * nx * w} y1={py + uy * p + g * ny * w} x2={px + ux * r - g * nx * w2} y2={py + uy * r - g * ny * w2} stroke="#d08e00" strokeWidth={7} />; })}
    <circle cx={tx} cy={ty} r={20} fill={OBJ_INK} />
    <rect x={76} y={gy - 64} width={326} height={64} rx={32} fill="#39435f" />{[112, 176, 240, 304, 368].map((x) => <g key={x} transform={`translate(${x},${gy - 32}) `}><circle r={21} fill="#8c97b5" /><circle r={8} fill="#39435f" /></g>)}
    <rect x={96} y={gy - 150} width={300} height={92} rx={24} fill="url(#crb)" /><rect x={150} y={gy - 262} width={136} height={130} rx={22} fill="url(#crb)" /><rect x={186} y={gy - 242} width={84} height={74} rx={12} fill="#bfe3ff" />
    <circle cx={px} cy={py} r={24} fill={OBJ_INK} />
    {hk > 0 && <g opacity={hk}><line x1={px + (H + 12) * ux} y1={py + (H + 12) * uy} x2={tx} y2={ty} stroke={PAL.purple[0]} strokeWidth={30} strokeLinecap="round" /><line x1={px} y1={py} x2={px + H * Math.cos(ha)} y2={py - H * Math.sin(ha)} stroke={PAL.lime[1]} strokeWidth={34} strokeLinecap="round" /><line x1={px} y1={py - 6} x2={px + H * Math.cos(ha)} y2={py - H * Math.sin(ha) - 6} stroke="rgba(255,255,255,.4)" strokeWidth={8} strokeLinecap="round" /></g>}
    {k > 0.9 && <><path d={`M ${px + 120},${py} A 120 120 0 0 0 ${px + 120 * Math.cos(a)},${py - 120 * Math.sin(a)}`} fill="none" stroke={col('red')} strokeWidth={9} strokeLinecap="round" />
      <text x={px + 190} y={py - 56} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={64} fill={col('red')}>{e.angle ?? '60°'}</text></>}
    {e.len && <text x={px + (A * ux) / 2 - 130} y={py + (A * uy) / 2 - 20} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={76} fill={PAL.orange[2]} stroke={SURF[0]} strokeWidth={10} paintOrder="stroke">{e.len}</text>}
    {rl && k > 0.9 && <text transform={`translate(${px + 134},${py + 90}) scale(${on ? 0.6 + 0.5 * rs : 1})`} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={70} fill={col(on ? 'lime' : 'pink')} stroke={SURF[0]} strokeWidth={10} paintOrder="stroke">{rl}</text>}
  </svg>;
};
// real-world gradient: a roller coaster whose slope goes `up` bricks for `along` tiles (countable, to scale); a train climbs it and dives
type Pt = [number, number];
const trackPath = (x0: number, y0: number, w: number, hgt: number, c: number): Pt[] => {
  const R = 70, a = Math.atan2(hgt, w), b = (72 * Math.PI) / 180, p: Pt[] = [], step = 6;
  const yL = y0 + R * (1 - Math.cos(a)), xs = x0 - R * Math.sin(a);
  for (let x = -330; x < xs; x += step) p.push([x, yL]);
  const arc = (cx: number, cy: number, r: number, f: number, to: number) => { const n = Math.max(2, Math.ceil((Math.abs(to - f) * r) / step)); for (let i = 0; i <= n; i++) { const q = f + ((to - f) * i) / n; p.push([cx + r * Math.sin(q), cy + r * Math.cos(q)]); } };
  const line = (x: number, y: number) => { const [u, v] = p[p.length - 1], n = Math.max(1, Math.ceil(Math.hypot(x - u, y - v) / step)); for (let i = 1; i <= n; i++) p.push([u + ((x - u) * i) / n, v + ((y - v) * i) / n]); };
  arc(xs, yL - R, R, 0, a); line(x0 + w, y0 - hgt);
  const tx = x0 + w + R * Math.sin(a), ty = y0 - hgt + R * Math.cos(a) - R; // crest
  arc(tx, ty + R, R, Math.PI + a, Math.PI); line(tx + c, ty); arc(tx + c, ty + R, R, Math.PI, Math.PI - b);
  const q = p[p.length - 1], ey = yL - R * (1 - Math.cos(b)), ex = q[0] + (ey - q[1]) / Math.tan(b);
  line(ex, ey); arc(ex + R * Math.sin(b), yL - R, R, -b, 0); line(1500, yL);
  return p;
};
const Brick: React.FC<{x: number; y: number; w: number; h: number; c: string[]; s?: number}> = ({x, y, w, h, c, s = 1}) => (
  <g transform={`translate(${x},${y}) scale(${s})`}><rect x={-w / 2 + 2} y={-h / 2 + 2} width={w - 4} height={h - 4} rx={9} fill={c[1]} stroke={c[2]} strokeWidth={3} />
    <rect x={-w / 2 + 9} y={-h / 2 + 7} width={w - 18} height={Math.min(8, h / 5)} rx={4} fill="rgba(255,255,255,.45)" /></g>
);
const Coaster: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const up = e.up ?? 9, al = e.along ?? 3, u = e.mini ? 70 : Math.min(560 / up, 420 / al, 128), y0 = 690, tc = e.mini ? PAL.purple : PAL.red, gy = 760, w = al * u, hgt = up * u, c = 130, per = up / al;
  const tail = (hgt + 60) / Math.tan((72 * Math.PI) / 180), x0 = (1080 - (w + 2 * 70 + c + 2 * 66 + tail)) / 2 + 66;
  const p = React.useMemo(() => trackPath(x0, y0, w, hgt, c), [x0, w, hgt]);
  const L = React.useMemo(() => { const l = [0]; for (let i = 1; i < p.length; i++) l.push(l[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return l; }, [p]);
  const total = L[L.length - 1];
  const pos = (s: number) => { let lo = 0, hi = p.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m; } const k = clamp((s - L[lo]) / Math.max(1e-6, L[hi] - L[lo]));
    return {x: p[lo][0] + (p[hi][0] - p[lo][0]) * k, y: p[lo][1] + (p[hi][1] - p[lo][1]) * k, a: (Math.atan2(p[hi][1] - p[lo][1], p[hi][0] - p[lo][0]) * 180) / Math.PI}; };
  const d = 'M ' + p.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' L ');
  // the train: steady climb on the chain, then it dives (constant acceleration from the top)
  const top = L[p.findIndex((q) => q[0] >= x0 + w + 70 + c * 0.7)], climb = e.climb ?? 2.3, dive = 1.05, every = e.run_every ?? 4.4, r0 = e.A.run_at;
  let cars: React.ReactNode = null;
  if (r0 !== undefined && t >= r0) {
    const q = (t - r0 + (e.run_from ?? 0) * climb) % every, v = top / climb, s = q < climb ? v * q : top + v * (q - climb) + (0.5 * 2 * (total - top - v * dive) * (q - climb) ** 2) / dive ** 2, dv = q > climb - 0.1;
    cars = [0, 1, 2].map((i) => { const z = s - i * 92; if (z < 0 || z >= total) return null; const o = pos(z), cc = [PAL.purple, PAL.yellow, PAL.lime][i];
      return <g key={i} transform={`translate(${o.x},${o.y}) rotate(${o.a})`}>
        {dv && [-1, 1].map((g) => <line key={g} x1={g * 15} y1={-62} x2={g * 46} y2={-98 + 6 * Math.sin(t * 22 + i + g)} stroke="#ffc83d" strokeWidth={11} strokeLinecap="round" />)}
        <image href={staticFile(`icons/${['partying_face', 'smiling_face_with_sunglasses', 'partying_face'][i]}.png`)} x={-32} y={-102} width={64} height={64} />
        <rect x={-42} y={-52} width={84} height={42} rx={15} fill={cc[1]} stroke={cc[2]} strokeWidth={3} /><rect x={-32} y={-46} width={64} height={9} rx={4} fill="rgba(255,255,255,.5)" />
        {[-24, 24].map((k) => <circle key={k} cx={k} cy={-8} r={11} fill={OBJ_INK} />)}</g>; });
  }
  const sh: number[] = e.A.share_at || [], ua = e.A.up_at, aa = e.A.along_at, qu = String(e.up_label ?? '').includes('?');
  const cmp = e.A.compare_at !== undefined ? ease((t - e.A.compare_at) / 0.7) : 0;
  const bx = x0 + w + 30, on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, hk = on ? 1 + 0.1 * Math.sin((t - e.A.highlight_at) * 7) * Math.max(0, 1 - (t - e.A.highlight_at) / 1.6) : 1;
  const lab = (a?: number) => (a === undefined ? 1 : t >= a ? springAt(f, fps, a) : 0);
  const tag = (x: number, y: number, s: number, c_: string, txt: string, size = 76) => <text transform={`translate(${x},${y}) scale(${s})`} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={size} fill={c_} stroke={SURF[0]} strokeWidth={12} paintOrder="stroke">{txt}</text>;
  return <svg width={1080} height={e.mini ? 365 + up * 70 : 880} viewBox={e.mini ? `0 ${515 - up * 70} 1080 ${365 + up * 70}` : '0 0 1080 880'} style={{filter: SHADOW, overflow: 'visible'}}>
    <rect x={-200} y={gy} width={1480} height={104} fill="#c9e7b0" /><rect x={-200} y={gy} width={1480} height={18} fill="#b2d996" />
    {[90, 150].filter((x) => x < x0 - 30).concat([0, 62, 124, 186, 248].map((k) => x0 + w + 205 + k).filter((x) => x < 1030)).map((x) => p.find((q) => q[0] >= x)!).map((q, i) => <line key={i} x1={q[0]} y1={q[1]} x2={q[0]} y2={gy + 6} stroke="#c3cbe0" strokeWidth={10} />)}
    <polygon points={`${x0},${y0} ${x0 + w},${y0} ${x0 + w},${y0 - hgt}`} fill={SURF[0]} opacity={0.75} />
    <clipPath id={`cst${up}-${al}`}><polygon points={`${x0},${y0} ${x0 + w},${y0} ${x0 + w},${y0 - hgt}`} /></clipPath>
    <g clipPath={`url(#cst${up}-${al})`}>{!qu && Array.from({length: up}).map((_, i) => <line key={i} x1={x0} x2={x0 + w} y1={y0 - i * u} y2={y0 - i * u} stroke="#d5dbea" strokeWidth={4} />)}
      {Array.from({length: al}).map((_, i) => <line key={i} x1={x0 + i * u} x2={x0 + i * u} y1={y0} y2={y0 - hgt} stroke="#d5dbea" strokeWidth={4} />)}</g>
    <path d={d} fill="none" stroke="#8c97b5" strokeWidth={36} strokeDasharray="9 21" />
    <path d={d} fill="none" stroke={tc[2]} strokeWidth={22} strokeLinejoin="round" /><path d={d} fill="none" stroke={tc[1]} strokeWidth={16} strokeLinejoin="round" /><path d={d} fill="none" stroke="rgba(255,255,255,.45)" strokeWidth={4} transform="translate(-2,-4)" />
    {cars}
    <g opacity={1 - cmp}>{Array.from({length: al}).map((_, i) => { const s = aa === undefined ? 1 : t >= aa + i * 0.16 ? springAt(f, fps, aa + i * 0.16) : 0, g = sh[i] !== undefined ? ease((t - sh[i]) / 0.7) : 0;
      return s > 0.01 && <Brick key={i} x={x0 + (i + 0.5) * u} y={y0 - g * i * per * u} w={u} h={36} c={PAL.orange} s={s * (on ? hk : 1)} />; })}
    {qu ? <rect x={bx - 21} y={y0 - hgt} width={42} height={hgt} rx={12} fill={SURF[0]} stroke={PAL.pink[1]} strokeWidth={6} strokeDasharray="16 10" opacity={lab(ua)} />
      : Array.from({length: up}).map((_, i) => { const s = ua === undefined ? 1 : t >= ua + i * 0.09 ? springAt(f, fps, ua + i * 0.09) : 0, k = Math.floor(i / per), g = sh[k] !== undefined ? ease((t - sh[k]) / 0.7) : 0;
        return s > 0.01 && <Brick key={i} x={bx + (x0 + (k + 1) * u - bx) * g} y={y0 - (i + 0.5) * u} w={42} h={u} c={PAL.cyan} s={s * (on ? hk : 1)} />; })}
    {sh.map((a, i) => t >= a + 0.3 && <g key={i} fontFamily={FONT} fontWeight={700} textAnchor="middle">
      <text x={x0 + (i + 0.5) * u} y={y0 - i * per * u + 12} fontSize={34} fill="#fff" opacity={clamp((t - a - 0.3) / 0.2)}>1</text>
      {Array.from({length: per}).map((_, k) => t >= a + 0.6 + k * 0.17 && <text key={k} x={x0 + (i + 1) * u} y={y0 - (i * per + k + 0.5) * u + 15} fontSize={42} fill="#fff">{k + 1}</text>)}
      {[[`${per} up`, col('cyan'), -6], ['1 along', PAL.orange[2], 46]].map(([v, c_, dy]) => <React.Fragment key={v as string}>{tag(x0 + (i + 1) * u + 136, y0 - (i + 0.5) * per * u + (dy as number), t >= a + 0.6 + per * 0.17 ? springAt(f, fps, a + 0.6 + per * 0.17) : 0, c_ as string, v as string, 54)}</React.Fragment>)}</g>)}</g>
    {qu && Array.from({length: al}).map((_, i) => <text key={i} x={x0 + (i + 0.5) * u} y={y0 + 12} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={34} fill="#fff" opacity={lab(aa)}>{i + 1}</text>)}
    {cmp > 0 && <g><line x1={x0} y1={y0} x2={x0 + (up / e.compare) * u * cmp} y2={y0 - hgt * cmp} stroke={PAL.purple[1]} strokeWidth={20} strokeLinecap="round" />
      {tag(x0 - 20, y0 - hgt * 0.62, cmp, PAL.red[1], String(per), 130)}{tag(x0 - 70, y0 - hgt * 0.62 - 120, cmp, PAL.red[1], 'gradient', 50)}{tag(x0 + (up / e.compare) * u * 0.62 + 75, y0 - hgt * 0.45, cmp, PAL.purple[1], String(e.compare), 130)}{tag(x0 + (up / e.compare) * u * 0.62 + 75, y0 - hgt * 0.45 + 60, cmp, PAL.purple[1], 'gradient', 50)}</g>}
    {e.A.ask_at !== undefined && t >= e.A.ask_at && <g><rect x={x0 - 4} y={y0 - 24} width={u + 8} height={48} rx={12} fill="none" stroke={PAL.pink[1]} strokeWidth={6} strokeDasharray="12 8" />
      <g transform={`translate(${x0 + u},${y0 - 0.5 * per * u}) scale(${springAt(f, fps, e.A.ask_at) * (1 + 0.08 * Math.sin(t * 5))})`}><circle r={44} fill={SURF[0]} stroke={PAL.pink[1]} strokeWidth={7} strokeDasharray="14 9" /><text y={23} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={64} fill={PAL.pink[1]}>?</text></g></g>}
    {e.up_label && !(sh.length && t >= sh[0]) && tag(bx + 100, y0 - hgt * 0.42, lab(ua), col(qu ? 'pink' : 'cyan'), e.up_label)}
    {e.note && <g transform={`translate(168,100) scale(${lab(e.A.sign_at)})`}><rect x={-145} y={-100} width={290} height={200} rx={40} fill={PAL.pink[1]} /><text y={-20} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={50} fill="#fff">{String(e.note).split(' = ')[0]}</text><text y={66} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={80} fill="#fff">= {String(e.note).split(' = ')[1]}</text></g>}
    {e.along_label && !(sh.length && t >= sh[0]) && tag(x0 + w / 2, gy + 84, lab(aa), PAL.orange[2], e.along_label)}
  </svg>;
};
// real-world ratio: tins of red and blue paint (countable) that make one purple, and the wall they are for.
// pots_at = the tins slide into `groups` equal pots; patch_at = a roller paints over the scratch with THIS mix (a wrong ratio shows)
const paintH = (e: El) => Math.round(0.9 * paintRaw(e));
const paintRaw = (e: El) => (e.wall ? (e.wall_h ?? 300) + 56 : 0) + (e.red || e.blue ? 380 + (e.groups ? 110 : 0) : 0);
const mixCol = (r: number, b: number) => { const k = clamp((r / (r + b) - 0.2) / 0.23), a = [58, 104, 238], c = [146, 66, 214]; return `rgb(${a.map((v, i) => Math.round(v + (c[i] - v) * k)).join(',')})`; };
const Tin: React.FC<{x: number; y: number; s: number; c: string[]}> = ({x, y, s, c}) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <path d="M -46,-44 Q 0,-104 46,-44" fill="none" stroke="#aab3c8" strokeWidth={5} />
    <path d="M -46,-44 L -46,50 Q 0,70 46,50 L 46,-44 Z" fill="#dfe4ee" /><path d="M 20,-40 L 20,61 Q 36,58 46,50 L 46,-44 Z" fill="rgba(40,50,90,.16)" />
    <path d="M -46,-24 L -46,36 Q 0,56 46,36 L 46,-24 Q 0,-4 -46,-24 Z" fill={c[1]} /><path d="M -38,-16 L -38,34 L -26,38 L -26,-12 Z" fill="rgba(255,255,255,.4)" />
    <ellipse cx={0} cy={-44} rx={46} ry={15} fill="#f4f6fa" stroke="#aab3c8" strokeWidth={3} /><ellipse cx={0} cy={-43} rx={37} ry={10} fill={c[1]} />
    <path d="M 8,-36 L 8,-12 Q 15,-3 22,-12 L 22,-37 Z" fill={c[1]} />
  </g>
);
const Paint: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const r = e.red ?? 0, b = e.blue ?? 0, g = e.groups ?? 1, wh = e.wall ? e.wall_h ?? 300 : 0, y0 = e.wall ? wh + 56 : 0, H0 = paintRaw(e);
  const tk = e.take ?? 0, ka = e.A.take_at, gone = ka !== undefined && t >= ka + 0.3, mr = r - tk, mb = b - tk, ma = e.A.mixed_at, mk = ma === undefined ? 0 : ease((t - ma) / 0.6), ha = e.A.hint_at, fa = e.A.flow_at;
  const [wr, wb] = e.wall_mix || [6, 8], wallC = mixCol(wr, wb), sp: number[] = e.A.pots_at || [];
  const pop = (a: number | undefined, i = 0, d = 0) => (a === undefined ? 1 : t >= a + i * d ? springAt(f, fps, a + i * d) : 0);
  const mx = Math.max(r, b, 1), pitch = Math.min(150, 880 / mx), ts = Math.min(1.15, pitch / 104), tw = (1040 - 36 * (g - 1)) / g, p2 = Math.min(pitch, (tw - 24) / (mx / g));
  const splitAll = sp.length ? ease((t - sp[0]) / 0.6) : 0;
  const tins = (n: number, y: number, c: string[], at?: number) => Array.from({length: n}).map((_, i) => {
    const per = n / g, k = Math.floor(i / per), q = sp.length ? ease((t - (sp[k] ?? sp[sp.length - 1])) / 0.7) : 0;
    const xa = (e.nums === false ? 540 : 600) + (i - (n - 1) / 2) * pitch, xb = 20 + k * (tw + 36) + tw / 2 + ((i % per) - (per - 1) / 2) * p2, s = pop(at, i, 0.07);
    const hop = -13 * Math.max(0, Math.sin(t * 3.2 - i * 0.45)) ** 6;
    const off = i >= n - tk && ka !== undefined && t >= ka ? clamp((t - ka - (n - 1 - i) * 0.09) / 0.5) : 0;
    return s > 0.01 && off < 1 && <g key={i} opacity={1 - off * off} transform={`translate(${off * 40},${300 * off * off})`}><Tin x={xa + (xb - xa) * q + (20 + k * (tw + 36) + tw / 2 - xb) * mk} y={(y + hop - Math.sin(Math.PI * q) * 34) * (1 - mk) + (y0 + 190) * mk} s={ts * s * (1 - 0.95 * mk)} c={c} /></g>;
  });
  const num = (y: number, v: string, c: string, a?: number) => <text transform={`translate(72,${y + 42}) scale(${pop(a) * (1 - splitAll)})`} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={126} fill={c}>{v}</text>;
  const sa = e.A.scratch_at, sk = sa === undefined ? 1 : clamp((t - sa) / 0.55), pa = e.A.patch_at, pk = pa === undefined ? 0 : clamp((t - pa) / 1.1), pd = ease(pk);
  const good = Math.abs(mr / (mr + mb) - wr / (wr + wb)) < 1e-6, sw = Math.min(520, 120 + wh * 0.45), px = 540 - sw / 2 - 50, pw = sw + 100, mid = wh / 2, sx = (x: number) => 540 - sw / 2 + x * sw;
  const zig = [[0, 0.1], [0.16, -0.16], [0.3, 0.14], [0.48, -0.12], [0.62, 0.17], [0.8, -0.1], [1, 0.12]].map(([x, y]) => `${sx(x)},${mid + y * Math.min(wh, 560)}`).join(' L ');
  const ry = 30 + (wh - 60) * (pk < 1 ? pd : 1);
  return <svg width={1080} height={paintH(e)} viewBox={`-60 0 1200 ${H0}`} style={{filter: SHADOW, overflow: 'visible'}}>
    {e.wall && <g>
      <rect x={30} y={0} width={1020} height={wh + 26} rx={22} fill="#fff6e6" /><rect x={48} y={18} width={984} height={wh - 34} rx={8} fill={wallC} />
      <rect x={48} y={18} width={984} height={12} fill="rgba(0,0,0,.12)" />{[0, 1, 2].map((i) => <rect key={i} x={110 + i * 330 + 16 * Math.sin(t * 0.5 + i)} y={30} width={120} height={wh - 46} fill="rgba(255,255,255,.07)" />)}
      <rect x={30} y={wh - 16} width={1020} height={42} rx={12} fill="#fffaf0" /><rect x={30} y={wh - 16} width={1020} height={7} fill="#e3d5bd" />
      {e.scratch && <g fill="none" strokeLinejoin="round" strokeLinecap="round"><path d={`M ${zig}`} stroke="#4b1f7a" strokeWidth={34} pathLength={1} strokeDasharray={`${sk} 1`} opacity={sk > 0 ? 1 : 0} /><path d={`M ${zig}`} stroke="#fff3dc" strokeWidth={22} pathLength={1} strokeDasharray={`${sk} 1`} opacity={sk > 0 ? 1 : 0} /></g>}
      {sa !== undefined && (() => { const u = (t - sa) / 0.55, x = sx(u), y = u < 1 ? mid - 30 - 60 * Math.sin(Math.PI * clamp(u)) : mid - 30 + 900 * ((t - sa - 0.55) ** 2), yy = Math.min(y, wh - 74);
        return <g transform={`translate(${u < 1 ? x : Math.min(905, sx(1) + (t - sa - 0.55) * 380)},${yy}) rotate(${u < 1 ? -25 + 30 * u : Math.max(0, 5 - (t - sa - 0.55) * 20)})`}><image href={staticFile('icons/skateboard.png')} x={-100} y={-100} width={200} height={200} /></g>; })()}
      {pa !== undefined && t >= pa && <g><clipPath id="pch"><rect x={px} y={18} width={pw} height={Math.max(0, ry - 18 + (pk >= 1 ? 60 : 0))} /></clipPath>
        <rect x={px} y={18} width={pw} height={wh - 34} fill={mixCol(mr, mb)} clipPath="url(#pch)" />
        {pk < 1 && <g transform={`translate(${px + pw / 2},${ry})`}><path d={`M ${pw / 2 + 4},0 h 34 v -74 h -120 v -60`} fill="none" stroke="#8c97b5" strokeWidth={13} strokeLinejoin="round" /><rect x={pw / 2 - 100} y={-226} width={36} height={96} rx={16} fill={PAL.orange[1]} /><rect x={-pw / 2 - 8} y={-32} width={pw + 16} height={64} rx={24} fill={mixCol(mr, mb)} stroke="#fff" strokeWidth={5} /><rect x={-pw / 2 + 8} y={-22} width={pw - 16} height={12} rx={6} fill="rgba(255,255,255,.4)" /></g>}
        {t >= pa + 1.15 && <g transform={`translate(${px + pw / 2},${mid}) scale(${springAt(f, fps, pa + 1.15)})`}><image href={staticFile(`icons/${good ? 'check_mark_button' : 'cross_mark'}.png`)} x={-85} y={-85} width={170} height={170} /></g>}</g>}
    </g>}
    {sp.map((a, k) => t >= a && <g key={k} opacity={clamp((t - a) / 0.3)}><rect x={20 + k * (tw + 36)} y={y0 + 2} width={tw} height={372} rx={36} fill={SURF[0]} stroke={col('purple')} strokeWidth={6} />
      <g transform={`translate(${20 + k * (tw + 36) + tw / 2},${y0 + 456}) scale(${t >= a + 0.5 ? springAt(f, fps, a + 0.5) : 0})`} fontFamily={FONT} fontWeight={700} fontSize={84}><text textAnchor="middle"><tspan fill={col('red')}>{r / g}</tspan><tspan fill={INK}> : </tspan><tspan fill={col('cyan')}>{b / g}</tspan></text></g></g>)}
    {r > 0 && e.nums !== false && <>{num(y0 + 104, String(gone ? r - tk : r), col('red'), gone ? ka + 0.3 : e.A.red_at)}{num(y0 + 288, String(gone ? b - tk : b), col('cyan'), gone ? ka + 0.3 : e.A.blue_at)}</>}
    {tins(r, y0 + 104, PAL.red, e.A.red_at)}{tins(b, y0 + 288, PAL.cyan, e.A.blue_at)}
    {ma !== undefined && t >= ma + 0.35 && sp.map((_, k) => <Tin key={k} x={20 + k * (tw + 36) + tw / 2} y={y0 + 200 - 8 * Math.abs(Math.sin(t * 2.4))} s={2.5 * springAt(f, fps, ma + 0.35)} c={['', mixCol(r, b), '']} />)}
    {ha !== undefined && t >= ha && <line x1={600} x2={600} y1={y0 + 6} y2={y0 + 6 + 376 * ease((t - ha) / 0.6)} stroke={col('yellow')} strokeWidth={10} strokeDasharray="24 18" strokeLinecap="round" />}
    {fa !== undefined && t >= fa && Array.from({length: r + b}).map((_, i) => { const red = i < r, j = red ? i : i - r, n = red ? r : b, u = ((t - fa) * 0.75 + i * 0.37) % 1, xs = 600 + (j - (n - 1) / 2) * pitch, ys = y0 + (red ? 60 : 244);
      return <circle key={i} cx={xs + (540 - xs) * u * 0.5} cy={ys + (wh - 50 - ys) * ease(u)} r={17 * Math.sin(Math.PI * clamp(u * 1.05))} fill={u > 0.72 ? wallC : (red ? PAL.red : PAL.cyan)[1]} stroke="#fff" strokeWidth={3} opacity={clamp((fa + 2.6 - t) / 0.4)} />; })}
  </svg>;
};
// a ratio made simpler: `from` [6,8] above `to` [3,4], a "÷ n" arrow down each side (top_at = left side, bottom_at = right side)
const Ratio: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const [a, b] = e.from, [c, d] = e.to, ta = e.A.top_at ?? e.at, ba = e.A.bottom_at ?? e.at, on = e.A.highlight_at !== undefined && t >= e.A.highlight_at;
  const k = on ? 1 + 0.12 * Math.sin(Math.min(Math.PI, (t - e.A.highlight_at) * 6)) : 1;
  const n = (x: number, y: number, v: number | string, cl: string, at?: number) => <text transform={`translate(${x},${y}) scale(${(at === undefined ? 1 : t >= at ? springAt(f, fps, at) : 0) * (y > 300 ? k : 1)})`} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={190} fill={cl}>{v}</text>;
  const arc = (at: number, s: number) => { if (t < at) return null; const p = ease((t - at) / 0.5), x = 500 + s * 225;
    return <g fill="none" stroke={col('yellow')} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round"><path d={`M ${x},150 Q ${x + s * 120},280 ${x},415`} pathLength={1} strokeDasharray={`${p} 1`} />{p > 0.95 && <path d={`M ${x + s * 48},395 L ${x},415 L ${x + s * 6},362`} />}
      <g transform={`translate(${x + s * 105},282) scale(${springAt(f, fps, at + 0.1)})`} stroke="none"><rect x={-84} y={-48} width={168} height={96} rx={48} fill={PAL.orange[1]} /><text y={25} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={70} fill="#fff">÷ {e.by}</text></g></g>; };
  return <div style={{position: 'relative', width: 1000, height: e.caption ? 720 : 560}}><Card style={{position: 'absolute', left: 50, right: 50, top: 0, bottom: 0}} /><svg width={1000} height={560} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
    {n(365, 220, a, col('red'))}{n(500, 208, ':', INK)}{n(635, 220, b, col('cyan'))}
    {n(365, 490, c, col('red'), ta + 0.45)}{n(500, 478, ':', INK, Math.min(ta, ba) + 0.45)}{n(635, 490, d, col('cyan'), ba + 0.45)}
    {arc(ta, -1)}{arc(ba, 1)}</svg>
    {e.caption && t >= (e.A.caption_at ?? 0) && <div style={{position: 'absolute', left: 90, right: 90, top: 535, textAlign: 'center', opacity: clamp((t - (e.A.caption_at ?? 0)) / 0.25)}}><Txt size={70} c={col('yellow')}>{e.caption}</Txt></div>}</div>;
};
// real-world ratio, scaling up: glasses of squash (orange) and water. Top line = the recipe, second line (more_at) = more squash, water "?"
const Squash: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const sq = e.squash ?? 1, wa = e.water ?? 4, m = e.more ?? 2;
  const pop = (a: number | undefined, i: number) => (a === undefined ? 1 : t >= a + i * 0.12 ? springAt(f, fps, a + i * 0.12) : 0);
  const cup = (x: number, y: number, c: string, s: number, i: number) => { const w = 5 * Math.sin(t * 3 + i);
    return s > 0.01 && <g key={`${x}-${y}`} transform={`translate(${x},${y}) scale(${s})`}><path d={`M -46,${-42 + w} Q 0,${-42 - w * 2} 46,${-42 - w} L 36,84 Q 0,94 -36,84 Z`} fill={c} /><path d="M -56,-88 L -40,88 Q 0,100 40,88 L 56,-88" fill="rgba(255,255,255,.16)" stroke="#eef4ff" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" /><path d="M -34,-20 L -27,52" stroke="rgba(255,255,255,.6)" strokeWidth={9} strokeLinecap="round" /></g>; };
  const line = (y: number, n: number, sAt: number | undefined, right: React.ReactNode, cAt: number | undefined) => <g>
    {Array.from({length: n}).map((_, i) => cup(190 + (i - (n - 1) / 2) * 124, y, '#ff9430', pop(sAt, i), i))}
    <text transform={`translate(365,${y + 32}) scale(${pop(cAt, 0)})`} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={120} fill={INK}>:</text>{right}</g>;
  return <svg width={1080} height={620} style={{filter: SHADOW, overflow: 'visible'}}>
    <text x={190} y={44} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={56} fill={col('orange')}>squash</text><text x={700} y={44} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={56} fill={col('cyan')}>water</text>
    {line(170, sq, e.A.squash_at, Array.from({length: wa}).map((_, i) => cup(700 + (i - (wa - 1) / 2) * 136, 170, '#7cc8f5', pop(e.A.water_at, i), i + 3)), e.A.water_at)}
    {(e.A.more_at === undefined || t >= e.A.more_at) && line(465, m, e.A.more_at, <g transform={`translate(700,465) scale(${pop(e.A.more_at, 3) * (1 + 0.04 * Math.sin(t * 5))})`}><rect x={-250} y={-94} width={500} height={188} rx={36} fill={SURF[0]} stroke={PAL.pink[1]} strokeWidth={8} strokeDasharray="20 14" /><text y={48} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={140} fill={col('pink')}>?</text></g>, e.A.more_at)}
  </svg>;
};
// real-world gradient: a ladder on a wall, `up` blue bricks for `along` orange tiles; at slip_at a flat one slides away
const SafeLadder: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const up = e.up ?? 4, al = e.along ?? 1, u = 540 / up, wx = 400, gy = 600, L = Math.hypot(up, al) * u, a0 = Math.atan2(up, al), sl = e.A.slip_at !== undefined ? clamp((t - e.A.slip_at) / 0.9) : 0;
  const a = a0 * (1 - 0.93 * sl * sl) + (e.A.wobble_at !== undefined && t > e.A.wobble_at && !sl ? 0.014 * Math.sin(t * 26) : 0), fx = wx + 14 + L * Math.cos(a), ux = -Math.cos(a), uy = -Math.sin(a), nx = -uy * 30, ny = ux * 30, N = Math.floor(L / 62) - 1;
  const s = (at: number | undefined, i: number, d: number) => (at === undefined ? 1 : t >= at + i * d ? springAt(f, fps, at + i * d) : 0);
  const txt = (x: number, y: number, k: number, c: string, v: string) => <text transform={`translate(${x},${y}) scale(${k})`} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={76} fill={c} stroke={SURF[0]} strokeWidth={12} paintOrder="stroke">{v}</text>;
  return <svg width={1080} height={760} style={{filter: SHADOW, overflow: 'visible'}}>
    <rect x={-200} y={gy} width={1480} height={150} fill="#c9e7b0" /><rect x={-200} y={gy} width={1480} height={16} fill="#b2d996" />
    <rect x={60} y={10} width={wx - 60} height={gy - 10} rx={12} fill="#e8a98c" />{Array.from({length: 14}).map((_, i) => <line key={i} x1={60} x2={wx} y1={gy - 42 * (i + 1)} y2={gy - 42 * (i + 1)} stroke="rgba(255,255,255,.4)" strokeWidth={4} />)}
    {[1, -1].map((g) => <line key={g} x1={fx + g * nx} y1={gy - 6 + g * ny} x2={fx + ux * L + g * nx} y2={gy - 6 + uy * L + g * ny} stroke={PAL.purple[1]} strokeWidth={15} strokeLinecap="round" />)}
    {Array.from({length: N}).map((_, k) => { const x = fx + ux * (k + 1) * 62, y = gy - 6 + uy * (k + 1) * 62; return <line key={k} x1={x + nx} y1={y + ny} x2={x - nx} y2={y - ny} stroke={PAL.purple[0]} strokeWidth={10} strokeLinecap="round" />; })}
    {Array.from({length: up}).map((_, i) => { const k = s(e.A.up_at, i, 0.13); return k > 0.01 && <g key={i}><Brick x={wx - 34} y={gy - (i + 0.5) * u} w={56} h={u} c={PAL.cyan} s={k} /><text x={wx - 34} y={gy - (i + 0.5) * u + 17} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={48 * k} fill="#fff">{i + 1}</text></g>; })}
    {Array.from({length: al}).map((_, i) => { const k = s(e.A.along_at, i, 0.2); return k > 0.01 && <g key={i}><Brick x={wx + 14 + (i + 0.5) * u} y={gy + 32} w={u} h={52} c={PAL.orange} s={k} /><text x={wx + 14 + (i + 0.5) * u} y={gy + 49} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={46 * k} fill="#fff">{i + 1}</text></g>; })}
    {txt(wx - 190, gy - 250, s(e.A.up_at, 0, 0), col('cyan'), `${up} up`)}{txt(wx + 14 + (al * u) / 2, gy + 128, s(e.A.along_at, 0, 0), PAL.orange[2], `${al} along`)}
  </svg>;
};
// real-world gradient: a road that climbs 1 m (blue) for every `along` m (orange); `flat` = no climb. A car drives it, a warning sign pops up
const RoadHill: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const al = e.along ?? 10, up = e.flat ? 0 : e.up ?? 1, u = 880 / al, x0 = 70, y0 = e.flat ? 520 : 560, hgt = up * u, x1 = x0 + 880, a = (Math.atan2(hgt, 880) * 180) / Math.PI;
  const r0 = e.A.drive_at, q = r0 === undefined ? 0.25 : t < r0 ? -0.2 : (((t - r0) / (e.drive_dur ?? 4) + (e.drive_from ?? 0)) % 1) * 1.35 - 0.2, cx = x0 + 880 * q, cy = q < 0 ? y0 : q > 1 ? y0 - hgt : y0 - hgt * q;
  const s = (at: number | undefined, i = 0, d = 0) => (at === undefined ? 1 : t >= at + i * d ? springAt(f, fps, at + i * d) : 0), flip = !e.sign_from || t >= (e.A.sign_at ?? 0), sg = !e.sign ? 0 : e.sign_from ? (flip ? 0.75 + 0.25 * s(e.A.sign_at) : 1) : s(e.A.sign_at), sign = flip ? e.sign : e.sign_from;
  const aa = e.A.along_at, ua = e.A.up_at;
  return <svg width={1080} height={e.flat ? 600 : 780} style={{filter: SHADOW, overflow: 'visible'}}>
    <image href={staticFile('icons/sun.png')} x={850} y={-10} width={170} height={170} transform={`rotate(${t * 6} 935 75)`} />
    {[[90, 90, 1], [520, 30, 0.8]].map(([x, y, k], i) => <g key={i} transform={`translate(${x + ((t * 14) % 260)},${y}) scale(${k})`} fill={SURF[0]}><rect x={0} y={34} width={210} height={58} rx={29} /><circle cx={74} cy={40} r={40} /><circle cx={132} cy={34} r={50} /></g>)}
    <path d={`M -200,${y0} Q 120,${y0 - 260} 420,${y0 - 90} Q 760,${y0 - 400} 1280,${y0 - 120} L 1280,${y0} Z`} fill="#dcefc9" />
    <path d={`M -200,${y0} L ${x0},${y0} L ${x1},${y0 - hgt} L 1280,${y0 - hgt} L 1280,${y0 + 72} L -200,${y0 + 72} Z`} fill="#c9e7b0" />
    <path d={`M -200,${y0} L ${x0},${y0} L ${x1},${y0 - hgt} L 1280,${y0 - hgt}`} fill="none" stroke="#5b657f" strokeWidth={30} strokeLinejoin="round" />
    <path d={`M -200,${y0} L ${x0},${y0} L ${x1},${y0 - hgt} L 1280,${y0 - hgt}`} fill="none" stroke="#fff" strokeWidth={5} strokeDasharray="30 24" strokeLinejoin="round" />
    {sg > 0 && <g transform={`translate(${e.sign_x ?? 250},${y0 - 30}) scale(${sg})`}><rect x={-9} y={-130} width={18} height={130} rx={8} fill="#9aa4bf" />
      <path d="M 0,-370 L 150,-118 L -150,-118 Z" fill="#fff" stroke={PAL.red[1]} strokeWidth={30} strokeLinejoin="round" /><text y={-142} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={sign === '?' ? 130 : 82} fill={sign === '?' ? PAL.pink[1] : OBJ_INK}>{sign}</text></g>}
    <g transform={`translate(${cx},${cy - 12}) rotate(${q > 0 && q < 1 ? -a : 0}) scale(-1,1)`}><image href={staticFile('icons/automobile.png')} x={-105} y={-178 + Math.sin(t * 16) * 2} width={210} height={210} /></g>
    {!e.flat && Array.from({length: al}).map((_, i) => { const k = s(aa, i, 0.1); return k > 0.01 && <g key={i}><Brick x={x0 + (i + 0.5) * u} y={y0 + 40} w={u} h={52} c={PAL.orange} s={k} />
      <text x={x0 + (i + 0.5) * u} y={y0 + 56} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={42 * k} fill="#fff">{i + 1}</text></g>; })}
    {!e.flat && s(ua) > 0.01 && <><Brick x={x1 + 26} y={y0 - u / 2 + 14} w={52} h={u} c={PAL.cyan} s={s(ua)} />
      <text transform={`translate(${x1 - 10},${y0 + 150}) scale(${s(ua)})`} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={66} fill={col('cyan')} stroke={SURF[0]} strokeWidth={12} paintOrder="stroke">{e.up_label ?? '1 m up'}</text></>}
    {!e.flat && <text transform={`translate(${x0 + 330},${y0 + 150}) scale(${s(aa)})`} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={72} fill={PAL.orange[2]} stroke={SURF[0]} strokeWidth={12} paintOrder="stroke">{e.along_label ?? '10 m along'}</text>}
  </svg>;
};
// real-world perimeter: a rectangle (window with fairy lights / garden with a fence) whose edges fill in one after the other
const BULB = ['red', 'yellow', 'lime', 'cyan', 'orange'];
const Outline: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const w = Number(e.w), h = Number(e.h), k = Math.min((e.kind === 'pitch' ? 580 : 640) / w, 500 / h), rw = w * k, rh = h * k, x0 = 540 - rw / 2, y0 = 370 - rh / 2;
  const garden = e.kind === 'garden', pitch = e.kind === 'pitch', grass = garden || pitch, unit = e.unit ?? 'm', lens = [w, h, w, h], dur = e.trace_dur ?? 0.55, rev: number[] | undefined = e.A.reveal, lat: number[] = e.A.labels_at || [];
  const sides: string[] = e.sides || lens.map((v) => `${v} ${unit}`), on = e.A.highlight_at !== undefined && t >= e.A.highlight_at;
  // top, right, bottom, left (clockwise from the top-left corner)
  const C = [[x0, y0], [x0 + rw, y0], [x0 + rw, y0 + rh], [x0, y0 + rh]];
  const prog = (i: number) => (e.lit ? 1 : rev && i < rev.length ? clamp((t - rev[i]) / dur) : 0);
  const at = (i: number, u: number) => { const a = C[i], b = C[(i + 1) % 4]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  // something travels round the edge (keeps thinking time alive): `lap` seconds per lap
  const lap0 = e.A.drive_at ?? e.at, lapPos = e.lap ? ((Math.max(0, t - lap0) / e.lap) % 1) * 2 * (w + h) : 0; let lap: number[] | null = null;
  if (e.lap && t >= lap0) { let d = lapPos, q = 0; while (q < 3 && d > lens[q]) { d -= lens[q]; q++; } lap = at(q, d / lens[q]); }
  const step = garden ? 40 : 50; let idx = 0;
  const posts = [0, 1, 2, 3].flatMap((i) => { const n = Math.max(2, Math.round((lens[i] * k) / step)); return Array.from({length: n}).map((_, j) => ({i, u: j / n, n: idx++})); });
  let sum = 0; if (rev) rev.forEach((r, i) => { if (t >= r + 0.1) sum += lens[i]; });
  const head = rev ? rev.findIndex((r, i) => t >= r && t < r + dur && i < 4) : -1;
  const tot = e.count ? `${sum} ${unit}` : e.total, totQ = String(tot || '').includes('?');
  const tsz = Math.min(110, rh * ((e.inside || []).length ? 0.28 : 0.42), (rw - 150) / Math.max(3, String(tot || '').length * 0.52));
  const inside: string[] = e.inside || [], isz = Math.min(200, rh * 0.42, (rw - 60) / Math.max(1, inside.length) - 16);
  const flash = e.A.flash_at !== undefined && t >= e.A.flash_at ? 0.65 + 0.35 * Math.sin((t - e.A.flash_at) * 9) : 0;
  const L = [[540, y0 - 62], [x0 + rw + (e.lap_icon ? 84 : 40), 370], [540, y0 + rh + 62], [x0 - (e.lap_icon ? 84 : 40), 370]];
  return <div style={{position: 'relative', width: W, height: 740}}>
    <div style={{position: 'absolute', left: x0 - 24, top: y0 - 24, width: rw + 48, height: rh + 48, borderRadius: 26, filter: SHADOW,
      background: pitch ? 'linear-gradient(160deg, #8fd06a, #6fb44b)' : garden ? 'linear-gradient(160deg, #e2c79b, #c9a56e)' : 'linear-gradient(160deg, #a8653f, #74401f)'}} />
    <div style={{position: 'absolute', left: x0 + 20, top: y0 + 20, width: rw - 40, height: rh - 40, borderRadius: 12, overflow: 'hidden',
      background: grass ? 'repeating-linear-gradient(90deg, #8fd06a 0 60px, #7fc25b 60px 120px)' : 'linear-gradient(180deg, #24386f, #3f5fa8 60%, #ffcf87)', boxShadow: 'inset 0 6px 16px rgba(20,25,60,.35)'}}>
      {!grass && <div style={{position: 'absolute', left: '-10%', top: '-30%', width: '34%', height: '170%', background: 'rgba(255,255,255,.10)', transform: 'rotate(18deg)'}} />}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 8, display: 'flex', justifyContent: 'center', gap: 16}}>
        {inside.map((n, i) => <Icon key={i} name={n} size={isz} style={{transform: `translateY(${Math.sin(t * 2.6 + i * 1.7) * 6}px)`}} />)}</div>
    </div>
    <svg width={W} height={740} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      {flash > 0 && (e.flash || []).map((i: number) => { const a = C[i], b = C[(i + 1) % 4], ok = lat[i] !== undefined && t >= lat[i];
        return <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={ok ? PAL.lime[0] : PAL.pink[0]} strokeWidth={38} strokeLinecap="round" opacity={ok ? 0.9 : flash} />; })}
      {garden && [0, 1, 2, 3].map((i) => { const p = prog(i), a = at(i, 0), b = at(i, p); return p > 0 && <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#fff" strokeWidth={12} strokeLinecap="round" />; })}
      {!grass && <rect x={x0} y={y0} width={rw} height={rh} rx={6} fill="none" stroke="#2c4a35" strokeWidth={6} />}
      {pitch && <g fill="none" stroke="#fff" strokeWidth={9} opacity={0.95}><rect x={x0} y={y0} width={rw} height={rh} rx={4} /><line x1={540} y1={y0} x2={540} y2={y0 + rh} /><circle cx={540} cy={370} r={rh * 0.2} />
        <rect x={x0} y={370 - rh * 0.24} width={rw * 0.11} height={rh * 0.48} /><rect x={x0 + rw - rw * 0.11} y={370 - rh * 0.24} width={rw * 0.11} height={rh * 0.48} /></g>}
      {!pitch && posts.map(({i, u, n}) => {
        const [x, y] = at(i, u), lit = prog(i) > u || prog(i) >= 1, age = rev && !e.lit ? t - (rev[i] ?? 1e9) - u * dur : 9;
        const pop = lit ? 1 + 0.6 * Math.max(0, 1 - age / 0.25) : 1;
        if (garden) return <g key={n} transform={`translate(${x},${y}) scale(${pop})`} opacity={lit ? 1 : 0.35}><path d="M-11,24 L-11,-20 L0,-34 L11,-20 L11,24 Z" fill={lit ? '#fff' : '#d9c39d'} stroke="#b08a52" strokeWidth={3} /></g>;
        const c = PAL[BULB[n % BULB.length]], tw = e.chase ? (((Math.floor(t * 7) - n) % 4) + 4) % 4 < 2 : true, gl = lit && tw ? 0.55 + 0.25 * Math.sin(t * 5 + n * 1.9) : 0;
        return <g key={n} transform={`translate(${x},${y}) scale(${pop})`}>
          {gl > 0 && <><circle r={34} fill={c[0]} opacity={gl * 0.45} /><circle r={24} fill={c[0]} opacity={gl * 0.6} /></>}
          <circle r={15} fill={lit ? (tw ? c[0] : c[1]) : '#8d93a8'} stroke={lit ? '#fff' : '#6d7389'} strokeWidth={3} /><circle cx={-5} cy={-5} r={4} fill="#fff" opacity={0.85} /></g>;
      })}
      {lap && !e.lap_icon && <g><circle cx={lap[0]} cy={lap[1]} r={44} fill="#ffe27a" opacity={0.5} /><circle cx={lap[0]} cy={lap[1]} r={24} fill="#fff6c2" stroke="#fac428" strokeWidth={6} /></g>}
      {head >= 0 && (() => { const [x, y] = at(head, prog(head)); return <g transform={`translate(${x},${y})`}><circle r={46} fill="#fff6c2" opacity={0.55} /><circle r={24} fill="#fff" /></g>; })()}
      {sides.map((lab, i) => { const la = lat[i]; if (!lab || (la !== undefined && t < la)) return null; const kk = la === undefined ? 1 : springAt(f, fps, la, {damping: 9, stiffness: 200, mass: 0.5});
        const act = !!rev && t >= rev[i] && t < rev[i] + dur + 0.35 && (i === 3 || t < rev[i + 1]), q = lab.includes('?');
        return <g key={i} transform={`translate(${L[i][0]},${L[i][1]}) scale(${kk * (act ? 1.18 : 1)})`}><text textAnchor={i === 1 ? 'start' : i === 3 ? 'end' : 'middle'} y={22} fontFamily={FONT} fontWeight={700} fontSize={68}
          fill={q ? col('pink') : act ? col('lime') : INK} stroke={SURF[0]} strokeWidth={10} paintOrder="stroke">{lab}</text></g>; })}
    </svg>
    {lap && e.lap_icon && <Icon name={e.lap_icon} size={120} style={{position: 'absolute', left: lap[0] - 60, top: lap[1] - 60, transform: `rotate(${(t - e.at) * 300}deg)`}} />}
    {tot && (!e.count || sum > 0) && <div style={{position: 'absolute', left: 0, top: inside.length ? y0 + 34 : 370 - tsz * 0.62, width: W, display: 'flex', justifyContent: 'center'}}>
      <Card style={{padding: '4px 36px', borderRadius: 30, transform: `scale(${on ? 1.1 + 0.03 * Math.sin(t * 6) : 1})`, boxShadow: on ? `${SOFT}, 0 0 0 8px ${PAL.lime[1]}` : SOFT}}>
        <Txt size={tsz} c={totQ ? col('pink') : on ? col('lime') : INK}>{tot}</Txt></Card></div>}
  </div>;
};
// real-world fractions: a pizza cut into n slices. Slices get eaten (fly off, dashed gaps stay) and every second cut can vanish,
// so the same pizza becomes fewer, bigger slices
const Pizza: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const n: number = e.slices || 8, gone: number = e.gone || 0, g: number = e.group || 1, R = (e.size || 620) / 2, c = R + 40, st = 360 / n;
  const ma = e.A.merge_at, m = ma === undefined ? 0 : ease((t - ma) / 0.7), ea = e.A.eat_at, cnt: number[] = e.A.count_at || [];
  const big = m > 0.5 ? g : 1, left = n - gone;                                            // slices per piece as seen now
  const pt = (a: number, r: number) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)];
  const sector = (a0: number, a1: number, r: number) => { const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r); return `M0,0 L${x0},${y0} A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1},${y1} Z`; };
  const flash = ma !== undefined && t >= ma - 0.9 && m < 1;                                // the cuts that are about to go glow pink
  const per = Math.max(1, Math.round(8 / n)), counted = cnt.filter((x) => t >= x).length;
  const slice = (i: number) => {
    const a0 = -90 + i * st, mid = a0 + st / 2, gi = Math.floor(i / g), gm = -90 + (gi + 0.5) * g * st;
    const o1 = pt(mid, 13), o2 = pt(gm, 13), ov = 0.9 * m; let x = o1[0] + (o2[0] - o1[0]) * m, y = o1[1] + (o2[1] - o1[1]) * m, rot = 0, op = 1, sc = 1;
    if (i >= left) {
      const k = ea === undefined ? 1 : clamp((t - ea - (i - left) * 0.18) / 0.6); if (k >= 1) return null;
      const q = k * k, d = pt(mid, q * 620); x += d[0]; y += d[1]; rot = q * 50; sc = 1 + 0.25 * k; op = clamp((1 - k) * 3);
    }
    return <g key={i} transform={`translate(${x},${y}) rotate(${rot}) scale(${sc})`} opacity={op}>
      <path d={sector(a0 - ov, a0 + st + ov, R)} fill="url(#pzc)" /><path d={sector(a0 - ov, a0 + st + ov, R * 0.88)} fill="url(#pzs)" /><path d={sector(a0 - ov * 1.8, a0 + st + ov * 1.8, R * 0.84)} fill="url(#pzm)" />
      {Array.from({length: per}).map((_, j) => { const [px, py] = pt(a0 + (st * (j + 0.5)) / per, R * 0.63); const [bx, by] = pt(a0 + (st * (j + 0.3)) / per, R * 0.36);
        return <g key={j}><circle cx={px} cy={py + 4} r={R * 0.115} fill="#7d1a12" opacity={0.35} /><circle cx={px} cy={py} r={R * 0.115} fill="url(#pzp)" /><circle cx={px - R * 0.035} cy={py - R * 0.04} r={R * 0.022} fill="#ffb09a" opacity={0.8} />
          <ellipse cx={bx} cy={by} rx={R * 0.05} ry={R * 0.026} transform={`rotate(${a0 * 1.7 + 30} ${bx} ${by})`} fill="#4c9a3c" /></g>; })}
    </g>;
  };
  const gaps = Math.ceil(gone / big), wob = Math.sin(t * 1.6) * 1.2;
  return <svg width={2 * c} height={2 * c} viewBox={`${-c} ${-c} ${2 * c} ${2 * c}`} style={{overflow: 'visible', filter: SHADOW, transform: `rotate(${wob}deg)`}}>
    <defs>
      <radialGradient id="pzw" cx="40%" cy="30%" r="80%"><stop offset="0%" stopColor="#e9c492" /><stop offset="100%" stopColor="#b9834a" /></radialGradient>
      <radialGradient id="pzc" cx="0" cy="0" r={R} gradientUnits="userSpaceOnUse"><stop offset="86%" stopColor="#c97a2b" /><stop offset="94%" stopColor="#f0b562" /><stop offset="100%" stopColor="#b9681f" /></radialGradient>
      <radialGradient id="pzs" cx="0" cy="0" r={R} gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#d9482b" /><stop offset="100%" stopColor="#c23a1f" /></radialGradient>
      <radialGradient id="pzm" cx="0" cy="0" r={R} gradientUnits="userSpaceOnUse"><stop offset="0%" stopColor="#ffe08a" /><stop offset="70%" stopColor="#ffcb52" /><stop offset="100%" stopColor="#f7b233" /></radialGradient>
      <radialGradient id="pzp" cx="35%" cy="30%" r="75%"><stop offset="0%" stopColor="#f0624a" /><stop offset="100%" stopColor="#b3261a" /></radialGradient>
    </defs>
    <circle r={R + 36} fill="url(#pzw)" /><circle r={R + 20} fill="none" stroke="#a06f3a" strokeWidth={4} opacity={0.5} />
    {(ea === undefined || t > ea + 0.35) && Array.from({length: gaps}).map((_, j) => { const a1 = 270 - j * big * st, a0 = a1 - big * st; const [ox, oy] = pt((a0 + a1) / 2, 13);
      return <path key={j} d={sector(a0, a1, R - 6)} transform={`translate(${ox},${oy})`} fill="#fff" fillOpacity={0.22} stroke="#fff" strokeWidth={6} strokeDasharray="18 14" strokeLinejoin="round" />; })}
    {Array.from({length: n}).map((_, i) => slice(i))}
    {flash && Array.from({length: n}).map((_, i) => { if (i % g === 0 || i >= left) return null; const [x, y] = pt(-90 + i * st, R * 0.98);
      return <line key={i} x1={0} y1={0} x2={x} y2={y} stroke={PAL.pink[1]} strokeWidth={16} strokeLinecap="round" strokeDasharray="30 20" opacity={(1 - m) * (0.7 + 0.3 * Math.sin(t * 14))} />; })}
    {counted > 0 && (() => { const a0 = -90 + (counted - 1) * big * st, [ox, oy] = pt(a0 + (big * st) / 2, 13); return <path d={sector(a0, a0 + big * st, R)} transform={`translate(${ox},${oy})`} fill="#fff" opacity={0.28} />; })()}
    {cnt.map((at, i) => { if (t < at) return null; const [x, y] = pt(-90 + (i + 0.5) * big * st, R * 0.6), s = springAt(f, fps, at, {damping: 9, stiffness: 200, mass: 0.5}), r = R * 0.17;
      return <g key={i} transform={`translate(${x},${y}) rotate(${-wob}) scale(${s})`}><circle r={r} fill="#fff" stroke={PAL.lime[1]} strokeWidth={8} /><text textAnchor="middle" y={r * 0.42} fontFamily={FONT} fontWeight={700} fontSize={r * 1.25} fill={PAL.lime[1]}>{i + 1}</text></g>; })}
  </svg>;
};
// a clock whose minute hand sweeps from 12 and shades the part of the hour that has gone by
const Clock: React.FC<P> = ({e}) => {
  const {t} = useT();
  const R = (e.size || 620) / 2, c = R + 40, sw = e.A.sweep_at, k = sw === undefined ? 1 : Easing.inOut(Easing.cubic)(clamp((t - sw) / (e.sweep_dur ?? 1.4))), min = (e.minutes ?? 30) * k, a = min * 6;
  const on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, pt = (d: number, r: number) => [r * Math.sin((d * Math.PI) / 180), -r * Math.cos((d * Math.PI) / 180)], r = R * 0.84, [x, y] = pt(a, r);
  const hand = (d: number, len: number, w: number, cl: string) => { const [hx, hy] = pt(d, len); return <line x1={0} y1={0} x2={hx} y2={hy} stroke={cl} strokeWidth={w} strokeLinecap="round" />; };
  return <svg width={2 * c} height={2 * c} viewBox={`${-c} ${-c} ${2 * c} ${2 * c}`} style={{overflow: 'visible', filter: SHADOW}}>
    <defs><linearGradient id="ckr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={PAL.cyan[0]} /><stop offset="100%" stopColor={PAL.cyan[2]} /></linearGradient>
      <radialGradient id="ckf" cx="40%" cy="30%" r="80%"><stop offset="0%" stopColor="#fff" /><stop offset="100%" stopColor="#efe7da" /></radialGradient></defs>
    <circle r={R + 26} fill="url(#ckr)" /><circle r={R} fill="url(#ckf)" />
    {a > 0.5 && <path d={a >= 359.9 ? `M0,${-r} A${r},${r} 0 1 1 -0.1,${-r} Z` : `M0,0 L0,${-r} A${r},${r} 0 ${a > 180 ? 1 : 0} 1 ${x},${y} Z`} fill={PAL.lime[0]} opacity={on ? 0.75 + 0.2 * Math.sin(t * 6) : 0.6} />}
    {Array.from({length: 60}).map((_, i) => { const [x0, y0] = pt(i * 6, R * 0.95), [x1, y1] = pt(i * 6, R * (i % 5 ? 0.91 : 0.86)); return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke={i % 5 ? '#b9b3a8' : OBJ_INK} strokeWidth={i % 5 ? 4 : 9} strokeLinecap="round" />; })}
    {[12, 3, 6, 9].map((h) => { const [tx, ty] = pt(h * 30, R * 0.7); return <text key={h} x={tx} y={ty + R * 0.085} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={R * 0.25} fill={OBJ_INK}>{h}</text>; })}
    {hand(min / 2, R * 0.34, 24, OBJ_INK)}{hand(a, R * 0.54, 16, PAL.red[1])}<circle r={24} fill={OBJ_INK} /><circle r={9} fill="#fff" />
  </svg>;
};
// chocolate bar: the wrapper slides off, then the last `gone` squares snap off and drop away
const Chocolate: React.FC<P> = ({e}) => {
  const {t} = useT();
  const cols: number = e.cols || 4, rows: number = e.rows || 3, s = Math.min(760 / cols, 480 / rows), w = cols * s, h = rows * s, x0 = 540 - w / 2, y0 = 40;
  const o = e.A.open_at === undefined ? 1 : Easing.inOut(Easing.cubic)(clamp((t - e.A.open_at) / 0.8)), sh = ((t * 0.55) % 1.6) * (cols + 2) - 1;
  const gone: number = e.gone || 0, sn = e.A.snap_at, first = cols * rows - gone, k = gone === 0 ? 0 : sn === undefined ? 1 : clamp((t - sn) / 0.7);
  return <div style={{position: 'relative', width: W, height: h + 80, filter: SHADOW}}>
    <div style={{position: 'absolute', left: x0 - 34, top: y0 - 26, width: w + 68, height: h + 52, borderRadius: 14, background: 'repeating-linear-gradient(115deg, #fff3c4 0 26px, #f3cf6b 26px 60px, #ffe59a 60px 84px)'}} />
    {Array.from({length: cols * rows}).map((_, i) => { const cx = i % cols, cy = Math.floor(i / cols), off = i >= first ? k : 0; if (off >= 1) return <div key={i} style={{position: 'absolute', left: x0 + cx * s + 8, top: y0 + cy * s + 8, width: s - 16, height: s - 16, boxSizing: 'border-box', borderRadius: 14, border: '6px dashed #b98a2b', opacity: 0.7}} />;
      const gl = Math.max(0, 1 - Math.abs(cx + cy * 0.35 - sh));
      return <div key={i} style={{position: 'absolute', left: x0 + cx * s, top: y0 + cy * s, width: s, height: s, background: '#5a2f17', padding: 5, boxSizing: 'border-box', zIndex: off ? 2 : undefined,
        transform: off ? `translateY(${off * 40 + off * off * 480}px) rotate(${off * (cx % 2 ? 24 : -20)}deg)` : undefined, opacity: clamp((1 - off) * 3)}}>
        <div style={{width: '100%', height: '100%', borderRadius: 14, background: 'linear-gradient(145deg, #a5663a, #7a4423 60%, #64361a)', boxShadow: 'inset 0 5px 0 rgba(255,220,180,.35), inset 0 -7px 0 rgba(40,18,6,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{width: '62%', height: '62%', borderRadius: 10, background: 'linear-gradient(145deg, #8a4f2a, #9c6036)', boxShadow: 'inset 0 4px 6px rgba(40,18,6,.4)', filter: `brightness(${1 + 0.12 * gl})`}} /></div></div>; })}
    {o < 1 && <div style={{position: 'absolute', left: x0 - 44 + o * 1100, top: y0 - 34, width: w + 88, height: h + 68, borderRadius: 18, background: `linear-gradient(160deg, ${PAL.purple[0]}, ${PAL.purple[1]} 55%, ${PAL.purple[2]})`, transform: `rotate(${o * 9}deg)`,
      display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Txt size={110} c="#ffe27a">CHOC BAR</Txt></div>}
  </div>;
};
// fraction -> simpler fraction, with a curved "÷ 2" arrow over the top numbers and another under the bottom ones
const Simplify: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const [a, b] = String(e.from).split('/'), [c, d] = String(e.to).split('/'), on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, ta = e.A.top_at ?? e.at, ba = e.A.bottom_at ?? e.at, ink = on ? col('lime') : INK;
  const num = (x: number, y: number, v: string, cl: string, at?: number) => { const k = at === undefined ? 1 : t < at ? 0 : springAt(f, fps, at, {damping: 9, stiffness: 190, mass: 0.6});
    return <g transform={`translate(${x},${y}) scale(${k})`}><text textAnchor="middle" y={62} fontFamily={FONT} fontWeight={700} fontSize={180} fill={cl}>{v}</text></g>; };
  const arc = (at: number, up: boolean) => { const p = ease((t - at) / 0.5), s = up ? -1 : 1, y = 320 + s * 205; if (t < at) return null;
    return <g><path d={`M250,${y} Q500,${y + s * 150} 750,${y}`} fill="none" stroke={col('pink')} strokeWidth={13} strokeLinecap="round" pathLength={1} strokeDasharray={`${p} 1`} />
      {p > 0.95 && <path d={`M${750 - 44},${y + s * 8} L750,${y} L${750 - 8},${y + s * 50}`} fill="none" stroke={col('pink')} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />}
      <g transform={`translate(500,${y + s * 76}) scale(${springAt(f, fps, at + 0.1)})`}><rect x={-88} y={-46} width={176} height={92} rx={46} fill={col('pink')} /><text textAnchor="middle" y={24} fontFamily={FONT} fontWeight={700} fontSize={68} fill="#fff">{`÷ ${e.by}`}</text></g></g>; };
  return <svg width={1000} height={640} style={{overflow: 'visible'}}>
    {num(250, 215, a, INK)}{num(250, 425, b, INK)}<rect x={150} y={312} width={200} height={16} rx={8} fill={INK} />
    <text x={500} y={362} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={130} fill={MUTED}>=</text>
    {num(750, 215, c, ink, ta + 0.55)}{num(750, 425, d, ink, ba + 0.55)}<rect x={650} y={312} width={200} height={16} rx={8} fill={ink} />
    {arc(ta, true)}{arc(ba, false)}
  </svg>;
};
const Taxi: React.FC<P> = ({e}) => {
  const {t} = useT();
  const k = e.A.drive_at !== undefined ? ease((t - e.A.drive_at) / 1.2) : 1, on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, q = String(e.fare || '').includes('?');
  return <div style={{position: 'relative', width: W, height: 470}}>
    <div style={{position: 'absolute', left: 40, right: 40, top: 360, height: 60, borderRadius: 30, background: 'linear-gradient(180deg,#8d93a8,#6d7389)'}}>
      {Array.from({length: 7}).map((_, i) => <div key={i} style={{position: 'absolute', left: 40 + i * 140 - ((t * 300 * (1 - k)) % 140), top: 26, width: 70, height: 8, borderRadius: 4, background: '#fff'}} />)}</div>
    <Icon name="taxi" size={340} style={{position: 'absolute', left: -340 + (60 + 340) * k, top: 90, transform: `scaleX(-1) translateY(${Math.sin(t * 18) * 3 * (1 - k)}px)`}} />
    <Card style={{position: 'absolute', left: 560, top: 70, width: 420, padding: '18px 0', textAlign: 'center', boxShadow: on ? `${SOFT}, 0 0 0 8px ${PAL.lime[1]}66` : SOFT}}>
      <Txt size={36} w={600} c={MUTED}>{e.meter_label || 'FARE'}</Txt><br /><Txt size={110} c={q ? col('pink') : on ? col('lime') : INK}>{e.fare}</Txt>
      {e.km && <><br /><Txt size={40} w={600} c={MUTED}>{e.km}</Txt></>}</Card>
  </div>;
};
const Share: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const counts: number[] = e.counts, k = counts.length, parts = e.parts || counts.map(() => 1), names = e.names || counts.map(() => ''), totals = e.totals || counts.map(String);
  const order: number[] = []; const left = [...counts]; while (left.some((x) => x > 0)) for (let i = 0; i < k; i++) for (let j = 0; j < parts[i]; j++) if (left[i] > 0) { order.push(i); left[i]--; }
  const g = e.A.deal_at, dur = e.deal_dur ?? 1.6, N = Math.max(1, order.length), seen = counts.map(() => 0), on = e.A.highlight_at !== undefined && t >= e.A.highlight_at;
  const bw = Math.min(440, 900 / k - 40), cols3 = ['red', 'yellow', 'blue', 'green'];
  return <div style={{display: 'flex', gap: 50, alignItems: 'flex-end'}}>{counts.map((c, i) => {
    const q = String(totals[i]).includes('?'); const items: React.ReactNode[] = [];
    order.forEach((oi, j) => { if (oi !== i || q) return; const n_i = seen[i]++; const tj = g !== undefined ? g + (dur * j) / N : e.at; const kk = springAt(f, fps, tj, {damping: 10, stiffness: 200, mass: 0.5});
      if (t < tj) return; items.push(<div key={j} style={{transform: `scale(${kk})`}}>{e.item === 'coin' ? <Coin face="€" size={62} /> : <Sweet c={cols3[(n_i + i) % 4]} size={78} />}</div>); });
    return <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, width: bw}}>
      <Txt size={56}>{names[i]}</Txt>
      <Card style={{width: bw, height: 300, display: 'flex', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: 6, padding: 20,
        boxShadow: q ? `${SOFT}, 0 0 0 6px ${col('pink')}` : on ? `${SOFT}, 0 0 0 6px ${col('lime')}` : SOFT}}>{q ? <Txt size={160} c={col('pink')}>?</Txt> : items}</Card>
      <Txt size={72} c={q ? col('pink') : on ? col('lime') : INK}>{totals[i]}</Txt></div>;
  })}</div>;
};
const Savings: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const ys: string[] = e.years || [], dur = e.drop_dur ?? 1.5, on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, totQ = String(e.total || '').includes('?');
  return <div style={{position: 'relative', width: W, height: 580}}>
    <div style={{position: 'absolute', left: 60, top: 40, width: 420, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      {e.label && <Txt size={40} w={600} c={MUTED}>{e.label}</Txt>}
      <Icon name={e.kind === 'bike' ? 'bicycle' : 'pig_face'} size={280} />
      {e.start && <Card style={{padding: '6px 28px', marginTop: -20}}><Txt size={60}>{e.start}</Txt></Card>}
      {e.total && <Txt size={70} c={totQ ? col('pink') : on ? col('lime') : INK} style={{marginTop: 14}}>{e.total}</Txt>}
    </div>
    <div style={{position: 'absolute', left: 520, top: 30, width: 500, display: 'flex', flexDirection: 'column', gap: 14}}>
      {ys.length === 0 && e.note && <Txt size={110} c={col('pink')} style={{marginTop: 160}}>{e.note}</Txt>}
      {ys.map((lab, j) => { const tj = (e.A.drop_at ?? e.at) + (dur * j) / Math.max(1, ys.length); const kk = springAt(f, fps, tj, {damping: 10, stiffness: 160, mass: 0.6}); const q = lab.includes('?');
        return <div key={j} style={{display: 'flex', alignItems: 'center', gap: 24, opacity: t < tj ? 0.2 : 1, transform: `translateY(${(1 - Math.min(1, kk)) * -80}px)`}}>
          <Txt size={38} w={600} c={MUTED} style={{width: 130, whiteSpace: 'nowrap'}}>{`Year ${j + 1}`}</Txt>{q ? <Txt size={84} c={col('pink')}>?</Txt> : <><Coin face="€" size={84} /><Txt size={52}>{lab}</Txt></>}</div>; })}
    </div>
  </div>;
};
// money in the bank as n equal notes: at 10% every note earns one small coin; the coins can fly together into one new (green) note,
// which then earns a coin of its own: interest on the interest
const Note: React.FC<{v: string; green?: boolean; ring?: boolean}> = ({v, green, ring}) => {
  const g = green ? PAL.lime : PAL.orange;
  return <div style={{width: 212, height: 128, borderRadius: 22, background: `linear-gradient(145deg, ${g[0]}, ${g[1]})`, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center',
    boxShadow: `0 14px 22px rgba(70,45,20,.22), inset 0 3px 0 rgba(255,255,255,.55), inset 0 -5px 0 ${g[2]}55${ring ? `, 0 0 0 9px #fff, 0 0 0 17px ${PAL.pink[1]}` : ''}`}}>
    <div style={{position: 'absolute', inset: 11, borderRadius: 14, border: '3px solid rgba(255,255,255,.5)'}} />
    <Txt size={62} c="#fff" style={{textShadow: `0 3px 0 ${g[2]}aa`}}>{v}</Txt></div>;
};
const Notes: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const n: number = e.n ?? 10, green: number = e.green ?? 0, val: number = e.note ?? 10, coin: number = e.coin ?? 1, cols = 4, cw = 240, rh = 172, x0 = (W - cols * cw) / 2, y0 = 206;
  const at = (i: number) => ({x: x0 + (i % cols) * cw + (cw - 212) / 2, y: y0 + Math.floor(i / cols) * rh});
  const {fill_at: fa, earn_at: ea, merge_at: ma, shake_at: sa, highlight_at: ha} = e.A, ed = e.earn_dur ?? 1.2, fd = e.fill_dur ?? 0.9;
  const hi = ha !== undefined && t >= ha, hk = hi ? springAt(f, fps, ha, {damping: 10, stiffness: 150, mass: 0.6}) : 0;
  const earnT = (i: number) => (e.earned ? -1 : ea === undefined ? 1e9 : ea + (ed * i) / n);
  const got = Array.from({length: n}).filter((_, i) => t >= earnT(i)).length, merged = ma !== undefined && t >= ma + 0.75, mk = merged ? springAt(f, fps, ma + 0.75, {damping: 9, stiffness: 170, mass: 0.6}) : 0;
  const end = at(n), total = n * val + (merged ? n * coin : 0), plus = got > 0 && !merged;
  return <div style={{position: 'relative', width: W, height: 720}}>
    <div style={{position: 'absolute', left: 0, top: 0, width: W, height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 26}}>
      <div style={{position: 'relative', width: 170, height: 170, transform: `translateY(${Math.sin(t * 2.4) * 5}px)`}}><Icon name="bank" size={170} />
        <div style={{position: 'absolute', left: 61, top: 27}}><Coin face="€" size={48} /></div></div>
      <Txt size={128} c={merged ? col('lime') : INK} style={{transform: `scale(${merged ? 1 + 0.18 * (1 - clamp((t - ma - 0.75) / 0.5)) : 1})`}}>€{total}</Txt>
      {plus && <Txt size={104} c={col('lime')}>+€{got * coin}</Txt>}
    </div>
    {Array.from({length: n}).map((_, i) => {
      const p = at(i), ft = fa === undefined ? -1 : fa + (fd * i) / n, k = ft < 0 ? 1 : t < ft ? 0 : springAt(f, fps, ft, {damping: 12, stiffness: 170, mass: 0.6});
      const isG = i >= n - green, hop = sa !== undefined ? Math.sin(Math.PI * clamp((t - sa - i * 0.09) / 0.3)) * 34 : 0, idle = Math.sin(t * 2.2 + i * 0.7) * 3;
      const sc = isG && hi ? 1 + 0.22 * hk : 1, op = hi && !isG ? 1 - 0.68 * clamp(hk) : 1;
      return <div key={i} style={{position: 'absolute', left: p.x, top: p.y - hop + idle - (1 - k) * 260, opacity: clamp(k * 2) * op, transform: `scale(${sc})`, zIndex: isG ? 2 : 1}}><Note v={`€${val}`} green={isG} ring={isG && hi} /></div>;
    })}
    {merged && <div style={{position: 'absolute', left: end.x, top: end.y, transform: `scale(${mk}) rotate(${(1 - mk) * -14}deg)`, zIndex: 4}}><Note v={`€${n * coin}`} green /></div>}
    {merged && <Burst at={ma + 0.75} x={end.x + 106} y={end.y + 64} n={6} />}
    {Array.from({length: n}).map((_, i) => {
      const te = earnT(i); if (t < te) return null;
      const p = at(i), isG = i >= n - green, k = te < 0 ? 1 : springAt(f, fps, te, {damping: 9, stiffness: 200, mass: 0.5});
      const m = ma === undefined ? 0 : Easing.inOut(Easing.cubic)(clamp((t - ma - i * 0.02) / 0.6)); if (m >= 1) return null;
      const x = p.x + 144 + (end.x + 62 - p.x - 144) * m + (isG ? 46 * hk : 0), y = p.y + 78 + (end.y + 22 - p.y - 78) * m + (isG ? 26 * hk : 0) - Math.sin(Math.PI * m) * 90;
      const sc = (isG && hi ? 1 + 0.55 * hk : 1) * k;
      return <div key={i} style={{position: 'absolute', left: x, top: y + Math.sin(t * 2.2 + i * 0.7) * 3, transform: `scale(${sc})`, opacity: hi && !isG ? 1 - 0.68 * clamp(hk) : 1, zIndex: 5}}><Coin face={`€${coin}`} size={88} /></div>;
    })}
  </div>;
};
const GameCase: React.FC<{tilt: number}> = ({tilt}) => (
  <div style={{width: 118, height: 146, margin: '2px 16px', borderRadius: 12, background: `linear-gradient(145deg, ${PAL.purple[0]}, ${PAL.purple[2]})`, transform: `rotate(${tilt}deg)`, boxShadow: '0 12px 18px rgba(70,45,20,.28), inset 12px 0 0 rgba(0,0,0,.22), inset 0 3px 0 rgba(255,255,255,.4)',
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingLeft: 12, boxSizing: 'border-box'}}>
    <Img src={staticFile('icons/video_game.png')} style={{width: 82}} /><Txt size={27} c="#fff">RARE</Txt></div>
);
// a value growing step by step: columns drawn to scale, the part added each year in its own colour, "+10%" tags hop between them
const Growth: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const vals: string[] = e.values.map(String), nums = vals.map((v) => (v.includes('?') ? NaN : parseFloat(v))), n = vals.length, labels: string[] = e.labels || vals.map((_, i) => (i ? `Year ${i}` : 'Start')), links: string[] = e.links || [];
  const top0 = e.icon ? 140 : 0, H0 = 640, cw = 250, gap = 90, x0 = (W - n * cw - (n - 1) * gap) / 2, base = top0 + H0 - 76, max = Math.max(...nums.filter((x) => !isNaN(x))), known = nums.some(isNaN) ? 350 : 410;
  const on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, debt = e.color === 'red', seg = debt ? [PAL.red, PAL.orange, PAL.yellow, PAL.pink] : [PAL.cyan, PAL.lime, PAL.yellow, PAL.orange], tag = col(debt ? 'red' : 'lime');
  return <div style={{position: 'relative', width: W, height: top0 + H0}}>
    <div style={{position: 'absolute', left: x0 - 40, right: x0 - 40, top: base, height: 10, borderRadius: 5, background: '#e0d2bd'}} />
    {vals.map((v, i) => {
      const ra = e.A.reveal?.[i], ta = ra ?? e.at, shown = t >= ta, k = ra === undefined ? 1 : shown ? springAt(f, fps, ra, {damping: 14, stiffness: 120, mass: 0.7}) : 0;
      const q = isNaN(nums[i]), x = x0 + i * (cw + gap), h = (q ? 430 : (nums[i] / max) * known) * k, last = i === n - 1;
      if (!shown) return null;
      const parts = q ? [] : nums.some((x, j) => j > 0 && x < nums[j - 1]) ? [nums[i]] : Array.from({length: i + 1}).map((_, j) => (j === 0 ? nums[0] : nums[j] - nums[j - 1]));
      return <React.Fragment key={i}>
        <div style={{position: 'absolute', left: x, top: base - h, width: cw, height: h, borderRadius: '26px 26px 0 0', overflow: 'hidden', display: 'flex', flexDirection: 'column-reverse', boxSizing: 'border-box',
          boxShadow: q ? undefined : `0 18px 30px rgba(70,45,20,.2)${on && last ? `, 0 0 0 9px ${col('lime')}` : ''}`, border: q ? `8px dashed ${col('pink')}` : undefined, background: q ? 'rgba(234,60,114,.09)' : undefined, alignItems: q ? 'center' : undefined, justifyContent: q ? 'center' : undefined}}>
          {q ? <Txt size={190} c={col('pink')} style={{transform: `scale(${1 + 0.07 * Math.sin(t * 5)})`}}>?</Txt> : parts.map((p, j) => <div key={j} style={{height: `${(100 * p) / nums[i]}%`, background: `linear-gradient(90deg, ${seg[j % 4][0]}, ${seg[j % 4][1]})`, borderTop: '4px solid rgba(255,255,255,.75)', boxSizing: 'border-box', flexShrink: 0}} />)}
        </div>
        {!q && <div style={{position: 'absolute', left: x - 40, width: cw + 80, top: base - h - 96, textAlign: 'center', opacity: clamp(k * 2)}}><Txt size={80} c={on && last ? col('lime') : INK}>{`€${v}`}</Txt></div>}
        {e.icon && <div style={{position: 'absolute', left: x + cw / 2 - 75, top: base - h - (q ? 160 : 236)}}>{e.icon === 'game_case' ? <GameCase tilt={Math.sin(t * 2.4 + i) * 5} /> : <Icon name={e.icon} size={150} style={{transform: `rotate(${Math.sin(t * 2.4 + i) * 5}deg)`}} />}</div>}
        <div style={{position: 'absolute', left: x - 40, width: cw + 80, top: base + 20, textAlign: 'center'}}><Txt size={48} w={600} c={MUTED}>{labels[i]}</Txt></div>
        {i > 0 && links[i - 1] && <div style={{position: 'absolute', left: x - gap / 2 - 100, width: 200, top: base - 190 + Math.sin(t * 3 + i) * 5, display: 'flex', justifyContent: 'center', transform: `scale(${Math.min(1.1, k)})`, zIndex: 3}}>
          <div style={{padding: '8px 22px', borderRadius: 40, background: SURF[0], boxShadow: '0 10px 20px rgba(70,45,20,.25)', whiteSpace: 'nowrap'}}><Txt size={50} c={/[?−-]/.test(links[i - 1]) ? col('pink') : tag}>{links[i - 1]}</Txt></div></div>}
      </React.Fragment>;
    })}
  </div>;
};
const IconEl: React.FC<P> = ({e}) => {
  const {t} = useT();
  const n = e.count || 1, size = (e.size || 300) / (n > 3 ? 1.6 : 1);
  if (e.name === 'game_case') return <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20}}>
    <div style={{width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center'}}><div style={{transform: `scale(${size / 155})`}}><GameCase tilt={Math.sin(t * 2.4) * 6} /></div></div>
    {e.label && <Txt size={110} c={col(e.color)}>{e.label}</Txt>}</div>;
  return <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
    <div style={{display: 'flex', gap: 24, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 1000}}>{Array.from({length: n}).map((_, i) =>
      <Icon key={i} name={e.name} size={size} style={{transform: `translateY(${e.anim === 'still' ? 0 : Math.sin(t * 3 + i) * 10}px) rotate(${e.anim === 'still' ? 0 : Math.sin(t * 2 + i) * 3}deg)`}} />)}</div>
    {e.label && <Txt size={52} c={col(e.color)}>{e.label}</Txt>}</div>;
};
// rounding: a football on a grassy hill between two numbers. Digits 0-10 run along the slope, 5 is the very top;
// below 5 the ball rolls back to `from`, from 5 on it rolls to `to`
const Hill: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const X = (d: number) => 120 + d * 84, Y = (d: number) => 505 - 145 * (1 - Math.cos((d * Math.PI) / 5)), R = 58, base = 690;
  const balls: number[] = e.balls || [], on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, za = e.A.zones_at || [];
  const path = Array.from({length: 121}).map((_, i) => { const d = -1.3 + (12.6 * i) / 120; return `${X(d)},${Y(d)}`; }).join(' L');
  const look = ({grass: ['#7ed66f', '#2f8f4a', '#c5f2a0', 16], snow: ['#6fa8e8', '#2c5aa8', '#ffffff', 34], sunset: ['#b48cf0', '#6440b0', '#ffc36b', 18]} as Record<string, any[]>)[e.look || 'grass'];
  const goal = balls.length ? (balls[balls.length - 1] >= 5 ? 1 : 0) : -1;
  const sign = (d: number, txt: string, i: number) => { const sa = e.A.signs_at?.[i]; if (sa !== undefined && t < sa) return null; const pk = sa === undefined ? 1 : springAt(f, fps, sa, {damping: 9, stiffness: 190, mass: 0.6}); const lit = on && goal === i, q = String(txt).includes('?'), k = lit ? springAt(f, fps, e.A.highlight_at, {damping: 8, stiffness: 180, mass: 0.6}) : 0;
    return <div key={d} style={{position: 'absolute', left: X(d) - 93, top: 584, width: 186, height: 102, borderRadius: 26, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${pk * (1 + 0.1 * k)})`,
      background: lit ? `linear-gradient(160deg, ${PAL.lime[0]}, ${PAL.lime[1]})` : '#fffdf6', border: `7px solid ${lit ? '#fff' : '#b98246'}`, boxSizing: 'border-box', boxShadow: '0 12px 20px rgba(30,50,20,.3)'}}>
      <Txt size={74} c={lit ? '#fff' : q ? PAL.pink[1] : OBJ_INK}>{txt}</Txt></div>; };
  return <div style={{position: 'relative', width: W, height: 690}}>
    {(e.look === 'snow' ? ['snowflake', 'snowflake'] : e.look === 'sunset' ? ['sparkles', 'sparkles', 'rainbow'] : ['sun']).map((nm, i) => <Icon key={'s' + i} name={nm} size={[130, 90, 210][i]} style={{position: 'absolute', left: [70, 270, 30][i] + Math.sin(t * 0.9 + i) * 14, top: [20, 120, 250][i] + Math.cos(t * 1.1 + i) * 10, opacity: 0.9}} />)}
    <svg width={W} height={690} style={{position: 'absolute', left: 0, top: 0, filter: SHADOW}}>
      <defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={look[0]} /><stop offset="100%" stopColor={look[1]} /></linearGradient></defs>
      <path d={`M${path} L${X(11.3)},${base - 40} Q${X(11.3)},${base} ${X(11.3) - 40},${base} L${X(-1.3) + 40},${base} Q${X(-1.3)},${base} ${X(-1.3)},${base - 40} Z`} fill="url(#hg)" />
      <path d={`M${path}`} fill="none" stroke={look[2]} strokeWidth={look[3]} strokeLinecap="round" />
      {e.digits !== false && Array.from({length: 9}).map((_, i) => { const d = i + 1, zi = d < 5 ? 0 : 1, z = za[zi] !== undefined && t >= za[zi], hit = e.mark_digit === d, k = z ? springAt(f, fps, za[zi] + (d < 5 ? 4 - d : d - 5) * 0.08) : 0;
        return <g key={d} transform={`translate(${X(d)},${Y(d) + 58})`}>{(z || hit) && <circle r={35 * (hit ? 1 : k)} fill={hit ? PAL.pink[1] : zi ? PAL.orange[1] : PAL.cyan[1]} />}
          <text y={18} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={52} fill="#fff">{d}</text></g>; })}
    </svg>
    {sign(0, e.from, 0)}{sign(10, e.to, 1)}
    {e.A.highlight_at !== undefined && goal >= 0 && <Burst at={e.A.highlight_at} x={X(goal ? 9.6 : 0.4)} y={470} n={9} />}
    {balls.map((d0, i) => { const ap = e.A.balls_at?.[i] ?? e.at, ra = e.A.rolls_at?.[i]; if (t < ap) return null;
      const T = d0 >= 5 ? 10 : 0, dir = T ? 1 : -1, dur = 0.55 + 0.11 * Math.abs(T - d0), u = ra === undefined ? 0 : (t - ra) / dur;
      const top = e.A.settle_at !== undefined ? 5 : d0, en = i === 0 && e.A.enter_at !== undefined ? clamp((t - e.A.enter_at) / 1.3) : 1;
      const d = u <= 0 ? (en < 1 || (e.A.settle_at !== undefined && t < e.A.settle_at) ? -1 + (top + 1) * ease(en) + (en < 1 ? 0 : Math.sin(t * 5) * 0.3) : top + (d0 - top) * ease((t - (e.A.settle_at ?? 0)) / 0.8) + Math.sin(t * 5) * (e.A.enter_at !== undefined ? 0.22 : 0.06)) : u < 1 ? d0 + (T - d0) * Math.pow(u, d0 === 5 ? 2.4 : 1.8) : T + dir * 0.5 * Math.exp(-3 * (t - ra - dur)) * Math.sin(8 * (t - ra - dur));
      const sl = (Y(d + 0.01) - Y(d - 0.01)) / (X(d + 0.01) - X(d - 0.01)), n = Math.hypot(1, sl), cx = X(d) + (sl / n) * (R + 6), cy = Y(d) - (1 / n) * (R + 6), k = springAt(f, fps, ap, {damping: 9, stiffness: 190, mass: 0.6});
      const lab: string | undefined = e.labels?.[i], m = e.mark || 0, kp = e.A.keep_at !== undefined && t >= e.A.keep_at, lx = Math.max(150, Math.min(W - 150, cx));
      return <React.Fragment key={i}>
        <Img src={staticFile('icons/soccer_ball.png')} style={{position: 'absolute', left: cx - R, top: cy - R, width: 2 * R, height: 2 * R, transform: `scale(${k}) rotate(${((X(d) - X(d0)) / R) * 57.3}deg)`}} />
        {lab && <div style={{position: 'absolute', left: lx - 140, top: cy - R - 128, width: 280, display: 'flex', justifyContent: 'center', transform: `scale(${k})`, transformOrigin: '50% 100%'}}>
          <div style={{padding: '4px 30px 8px', borderRadius: 34, background: '#fff', boxShadow: '0 12px 22px rgba(30,40,60,.28)'}}><Txt size={86} c={OBJ_INK}>{kp ? <span style={{borderBottom: `9px solid ${OBJ_INK}`}}>{lab.slice(0, -m)}</span> : m ? lab.slice(0, -m) : lab}{m > 0 && <span style={{color: PAL.pink[1]}}>{lab.slice(-m)}</span>}</Txt></div></div>}
      </React.Fragment>; })}
  </div>;
};
// a crowd of `n` people plus one vehicle with its number of seats on it: "how many buses?"
const Crowd: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const n: number = e.n || 24, cols: number = e.cols || 8, s = 100, k = e.A.drive_at === undefined ? 1 : ease((t - e.A.drive_at) / 1.1);
  const la = e.A.leave_at, cap: number = e.board || 0, q = la === undefined ? 0 : t - la, go = Math.pow(clamp((q - 1) / 0.8), 2), back = ease((q - 1.8) / 1);   // `board` people hop on, the bus drives off, the next one pulls in
  return <div style={{position: 'relative', width: W, height: 560}}>
    <div style={{position: 'absolute', left: (W - cols * s) / 2, top: 0, width: cols * s, display: 'flex', flexWrap: 'wrap', justifyContent: 'center'}}>
      {Array.from({length: n}).map((_, i) => <Icon key={i} name={e.icon || 'smiling_face_with_sunglasses'} size={s - 8} style={{margin: 4, ...(() => { const b = i < cap ? ease((q - 0.05 * i) / 0.45) : 0, c = i % cols, r = Math.floor(i / cols), bx = 325 - ((W - cols * s) / 2 + c * s + s / 2), by = 420 - (r * s + s / 2);
        if (b >= 1) return {opacity: 0.28 * clamp((q - 0.05 * i - 0.6) / 0.4), filter: 'grayscale(1)'};      // already on a bus: a faded face keeps the full crowd countable
        return {transform: `translate(${b * bx}px, ${b * by + Math.sin(t * 5 + i * 1.7) * 6}px) scale(${springAt(f, fps, e.at + 0.03 * i) * (1 - 0.5 * b)})`}; })()}} />)}</div>
    <div style={{position: 'absolute', left: 60, right: 60, top: 520, height: 26, borderRadius: 13, background: 'linear-gradient(180deg,#8d93a8,#6d7389)'}} />
    <Icon name={e.vehicle || 'bus'} size={270} style={{position: 'absolute', left: go < 1 ? W + 20 - k * (W - 190) - go * 520 : W + 20 - back * (W - 190), top: 290 + Math.sin(t * 18) * 3 * (1 - k)}} />
    {e.seats && k > 0.9 && <Card style={{position: 'absolute', left: 520, top: 350, padding: '14px 44px', transform: `scale(${springAt(f, fps, (e.A.drive_at ?? e.at) + 0.7)})`}}><Txt size={76}>{e.seats}</Txt></Card>}
  </div>;
};
// numbered penguins on an ice floe, or phones on a shelf, that swap places, line up smallest to biggest, and lose both ends until the middle one is left (median)
const Penguin: React.FC<{v: string; c: string[]; q?: boolean; flap: number; blink: boolean; nc: string}> = ({v, c, q, flap, blink, nc}) => {
  const id = 'pg' + c[1].slice(1), wing = (d: 1 | -1) => <ellipse cx={120 + d * 92} cy={196} rx={20} ry={66} fill="#26345c" transform={`rotate(${-d * (14 + flap)} ${120 + d * 84} 145)`} />;
  if (q) return <g><path d="M120,14 C190,14 214,90 214,196 C214,290 184,322 120,322 C56,322 26,290 26,196 C26,90 50,14 120,14 Z" fill="#ffffffcc" stroke={PAL.pink[1]} strokeWidth={8} strokeDasharray="22 16" strokeLinecap="round" />
    <text x={120} y={236} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={170} fill={PAL.pink[1]}>?</text></g>;
  return <g>
    <defs><radialGradient id={id} cx="38%" cy="22%" r="85%"><stop offset="0%" stopColor="#5b6fa8" /><stop offset="55%" stopColor="#2b3a66" /><stop offset="100%" stopColor="#161f3d" /></radialGradient>
      <radialGradient id={id + 'b'} cx="45%" cy="30%" r="80%"><stop offset="0%" stopColor="#fff" /><stop offset="100%" stopColor="#d8e2f4" /></radialGradient></defs>
    <ellipse cx={80} cy={320} rx={36} ry={15} fill="#ff9a2e" /><ellipse cx={160} cy={320} rx={36} ry={15} fill="#ff9a2e" />
    {wing(-1)}{wing(1)}
    <path d="M120,10 C190,10 214,90 214,196 C214,288 184,320 120,320 C56,320 26,288 26,196 C26,90 50,10 120,10 Z" fill={`url(#${id})`} />
    <path d="M120,140 C176,140 188,180 188,216 C188,280 160,308 120,308 C80,308 52,280 52,216 C52,180 64,140 120,140 Z" fill={`url(#${id}b)`} />
    <ellipse cx={92} cy={76} rx={34} ry={37} fill="#fff" /><ellipse cx={148} cy={76} rx={34} ry={37} fill="#fff" />
    {[98, 142].map((x) => <g key={x}><ellipse cx={x} cy={74} rx={12} ry={blink ? 2 : 15} fill="#161f3d" />{!blink && <circle cx={x + 4} cy={68} r={5} fill="#fff" />}</g>)}
    <path d="M100,92 Q120,82 140,92 Q120,120 100,92 Z" fill="#ff9a2e" />
    <path d="M36,122 Q120,160 204,122 L208,150 Q120,190 32,150 Z" fill={c[1]} /><path d="M160,150 l34,-8 l10,58 l-34,6 Z" fill={c[0]} />
    <text x={114} y={282} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={v.length > 1 ? 92 : 112} fill={nc}>{v}</text></g>;
};
const Lineup: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const vals: (number | string)[] = e.values || [7, 2, 5], n = vals.length, phone = e.kind === 'phone', A = e.A, house = e.kind === 'house', num = vals.filter((v) => v !== '?').map(Number);
  const top = e.max ?? Math.max(...num), lo = Math.min(...num), slot = Math.min(300, (phone ? 1000 : 920) / n), X = (i: number) => W / 2 + (i - (n - 1) / 2) * slot, FL = 540, mid = (n - 1) / 2;
  const sorted = num.length < n ? vals : [...num].sort((a, b) => a - b), orders: [number, any[]][] = [[-99, vals]];
  if (e.shuffle) orders.push([A.shuffle_at ?? e.at, e.shuffle]);
  if (A.sort_at !== undefined) orders.push([A.sort_at, sorted]);
  const DUR = 0.95, fin = orders[orders.length - 1][1], colours = ['cyan', 'orange', 'purple', 'lime', 'red'];
  const mOn = A.mid_at !== undefined && t >= A.mid_at, sOn = A.spot_at !== undefined && t >= A.spot_at && !(t >= A.sort_at + 0.15), sk = sOn ? springAt(f, fps, A.spot_at) : mOn ? springAt(f, fps, A.mid_at) : 0;
  return <div style={{position: 'relative', width: W, height: 640}}>
    <svg width={W} height={640} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}>
      <defs><linearGradient id="floe" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#c4e4fb" /></linearGradient></defs>
      {phone ? <rect x={30} y={FL} width={W - 60} height={40} rx={18} fill="#b5763c" stroke="#8a5424" strokeWidth={5} />
        : house ? <rect x={20} y={FL - 6} width={W - 40} height={56} rx={26} fill="#58b368" stroke="#3b8c4d" strokeWidth={5} />
        : <><path d={`M36,${FL + 8} L90,${FL + 78} H990 L1044,${FL + 8} Z`} fill="#6fb6ea" /><ellipse cx={W / 2} cy={FL + 6} rx={506} ry={46} fill="url(#floe)" /></>}
      {sk > 0 && <g transform={`translate(${W / 2},${phone ? FL + 20 : FL + 14}) scale(${sk})`}><ellipse rx={slot * 0.46} ry={phone ? 15 : 28} fill={mOn ? PAL.lime[1] : PAL.pink[1]} /></g>}
    </svg>
    {vals.map((v, i) => {
      let x = X(i), hop = 0, z = 1;
      for (let o = 1; o < orders.length; o++) { const [at, ord] = orders[o], u = clamp((t - at) / DUR), to = X(ord.indexOf(v)); if (u > 0 && u < 1 && Math.abs(to - x) > 1) { hop = Math.abs(Math.sin(u * Math.PI * 3)) * 34; z = to > x ? 3 : 2; } x += (to - x) * Easing.inOut(Easing.cubic)(u); }
      const rank = fin.indexOf(v), edge = Math.min(rank, n - 1 - rank), oa = A.out_at?.[edge], gone = oa !== undefined && edge < mid ? ease((t - oa) / 0.4) : 0, isMid = rank === mid;
      const k = isMid && mOn ? springAt(f, fps, A.mid_at, {damping: 9, stiffness: 170, mass: 0.7}) : 0, pop = springAt(f, fps, e.at + (e.anim === 'none' ? -9 : 0.08 * i));
      const jump = k > 0 ? Math.abs(Math.sin((t - A.mid_at) * 5)) * 26 * Math.exp(-(t - A.mid_at) * 0.6) : 0;
      const ch = e.change && e.change[0] === v && A.change_at !== undefined && t >= A.change_at, shown = ch ? e.change[1] : v, ck = ch ? ease((t - A.change_at) / 0.7) : 0;
      const val = v === '?' ? (top + lo) / 2 : Number(v) + (ch ? (Number(e.change[1]) - Number(v)) * ck : 0);
      const wrap: React.CSSProperties = {position: 'absolute', zIndex: k > 0 ? 5 : z, transformOrigin: '50% 100%', opacity: 1 - 0.5 * gone, filter: SHADOW + (gone ? ` grayscale(${gone})` : '')};
      const cross = gone > 0 && <svg key="x" viewBox="0 0 100 100" style={{position: 'absolute', left: X(rank) - 48, top: phone ? FL - 116 : FL + 6, width: 96, height: 96, zIndex: 6, transform: `scale(${springAt(f, fps, oa)})`}}><path d="M20,20 L80,80 M80,20 L20,80" stroke={PAL.pink[1]} strokeWidth={17} strokeLinecap="round" /></svg>;
      if (phone) { const w = slot * 0.84, h = 350, bh = (h - 44) * clamp(val / top);
        return <React.Fragment key={i}><div style={{...wrap, left: x - w / 2, top: FL - h - hop - jump, width: w, height: h, transform: `scale(${pop * (1 + 0.1 * k)}) rotate(${ch ? Math.sin((t - A.change_at) * 34) * 4 * Math.exp(-(t - A.change_at) * 2.5) : hop ? Math.sin(t * 16) * 4 : 0}deg)`}}>
          <div style={{position: 'absolute', inset: 0, borderRadius: 32, background: 'linear-gradient(145deg,#46507a,#171e38)', boxShadow: k > 0 ? `0 0 0 ${9 * k}px ${PAL.lime[1]}` : undefined}} />
          <div style={{position: 'absolute', left: 11, right: 11, top: 22, bottom: 22, borderRadius: 18, overflow: 'hidden', background: '#f3f6ff'}}>
            <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: bh, background: k > 0 ? 'linear-gradient(180deg,#8ff0b6,#4fcf88)' : ch ? 'linear-gradient(180deg,#ffb3c9,#ff7aa2)' : 'linear-gradient(180deg,#a9ccff,#6aa8ff)'}} />
            <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingBottom: 80}}><Txt size={String(shown).length > 1 ? 104 : 124} c={OBJ_INK}>{shown}</Txt><Txt size={46} c={OBJ_INK}>{e.unit || (Number(shown) === 1 ? 'hour' : 'hours')}</Txt></div></div></div>{cross}</React.Fragment>; }
      if (house) { const big = e.mansion === v, w = slot * (big ? 0.84 : 0.62 + 0.42 * Math.sqrt((val - lo) / Math.max(1, top - lo))), fl = e.flash === v && t >= A.flash_at, j = fl ? Math.abs(Math.sin((t - A.flash_at) * 6)) * 26 * Math.exp(-(t - A.flash_at) * 1.4) : 0;
        return <React.Fragment key={i}><div style={{...wrap, left: x - w / 2, top: FL + 16 - w - hop - jump - j, width: w, height: w, transform: `scale(${pop * (1 + 0.1 * k)}) rotate(${hop ? Math.sin(t * 16) * 4 : 0}deg)`}}>
          {big && [-1, 1].map((q) => <Img key={q} src={staticFile('icons/house.png')} style={{position: 'absolute', width: w * 0.64, height: w * 0.64, left: w * (0.18 + 0.4 * q), bottom: 0, transform: q > 0 ? 'scaleX(-1)' : undefined}} />)}
          <Img src={staticFile('icons/house.png')} style={{position: 'relative', width: w, height: w}} />
          <Card style={{position: 'absolute', left: '50%', top: -92, padding: '8px 26px', whiteSpace: 'nowrap', transform: 'translateX(-50%)', boxShadow: k > 0 || fl ? `${SOFT}, 0 0 0 8px ${k > 0 ? PAL.lime[1] : PAL.pink[1]}` : SOFT}}><Txt size={66} c={k > 0 ? col('lime') : fl ? col('pink') : INK}>{e.labels?.[i] ?? shown}</Txt></Card></div>{cross}</React.Fragment>; }
      const s = (slot / 300) * (0.86 + 0.52 * (e.same ? 0.62 : top === lo ? 1 : (val - lo) / (top - lo))), w = 240 * s, h = 334 * s, seed = Number(v) || 3;
      return <React.Fragment key={i}><svg viewBox="0 0 240 334" style={{...wrap, overflow: 'visible', left: x - w / 2, top: FL + 14 - h - hop - jump, width: w, height: h,
        transform: `scale(${pop * (1 + 0.08 * k)}) rotate(${hop ? Math.sin(t * 17) * 7 : Math.sin(t * 2.2 + seed) * 2}deg)`}}>
        <Penguin v={String(shown)} q={v === '?'} c={PAL[colours[num.slice().sort((a, b) => a - b).indexOf(Number(v)) % 5] || 'cyan']} flap={hop || jump ? 22 * Math.abs(Math.sin(t * 14)) : 4 + 4 * Math.sin(t * 3 + seed)} blink={(t + seed * 0.7) % 2.9 < 0.12} nc={k > 0 ? PAL.lime[1] : OBJ_INK} />
      </svg>{cross}</React.Fragment>; })}
    {mOn && <Burst at={A.mid_at} x={W / 2} y={FL - 220} n={9} />}
    {e.no && <div style={{position: 'absolute', left: 40, top: 20, width: 100, height: 100, borderRadius: 50, background: `linear-gradient(145deg,${PAL.pink[0]},${PAL.pink[1]})`, boxShadow: SOFT, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${springAt(f, fps, e.at)})`}}><Txt size={68} c="#fff">{e.no}</Txt></div>}
  </div>;
};
// a thing with a swinging price tag that flips to a new price; underneath, the old price as coins and the extra coin(s) next to it.
// match: the old coins are counted one by one next to the extra coin, so "1 out of 4" can be seen (percentage change). trail: every price change stays on screen as a chain
const PCoin: React.FC<{v: string; size: number; green?: boolean}> = ({v, size, green}) => {
  const g = green ? PAL.lime : ['#ffe8a3', '#f5bd2e', '#a86f00'];
  return <div style={{width: size, height: size, borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, ${g[0]}, ${g[1]} 60%, ${g[2]})`, boxShadow: `0 ${size * 0.08}px ${size * 0.12}px rgba(20,10,40,.35), inset 0 0 0 ${size * 0.06}px ${g[2]}66`,
    display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Txt size={size * (v.length > 2 ? 0.36 : 0.42)} c={green ? '#fff' : '#6b4500'}>{v}</Txt></div>;
};
const Price: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const prices: string[] = e.prices || ['€10'], badges: string[] = e.badges || [], fl: number[] = e.A.flip_at || prices.slice(1).map(() => -9), dur = 0.45;
  const cur = fl.filter((x) => t >= x + dur / 2).length, last = cur > 0 ? fl[cur - 1] : -9, act = fl.find((x) => t >= x && t < x + dur), rx = act === undefined ? 0 : ((t - act) / dur) * 180, turn = rx > 90 ? rx - 180 : rx;
  const on = e.A.highlight_at !== undefined && t >= e.A.highlight_at, q = prices[cur].includes('?'), sw = Math.sin(t * 2.3) * 3 + (cur ? Math.sin((t - last) * 9) * 9 * Math.exp(-(t - last) * 2.2) : 0);
  const ri = e.A.roll_at === undefined ? 1 : ease((t - e.A.roll_at + 0.15) / 0.6);
  const ba = e.A.badge_at, bi = ba === undefined ? cur : t >= ba ? cur : -1, bt = ba ?? last, hop = Math.sin(Math.PI * clamp((t - last) / 0.4)) * 30;
  const n: number = e.coins || 0, m: number = e.extra || 0, cols = n > 5 ? Math.ceil(n / 2) : n, rows = n > 5 ? 2 : 1, s = rows > 1 ? 106 : 138, g = 16, tw = cols * s + (cols - 1) * g + 60, th = 280, top = 480;
  const ew = m * s + 60, x0 = (W - tw - 50 - ew) / 2, xa = e.A.extra_at, hidden = xa !== undefined && t < xa, xk = xa === undefined ? 1 : springAt(f, fps, xa, {damping: 9, stiffness: 150, mass: 0.6});
  const oa = e.A.old_at, og = oa !== undefined && t >= oa, ma = e.A.match_at, md = 0.14, cnt = (i: number) => (e.matched ? 1 : ma === undefined || t < ma + i * md ? 0 : springAt(f, fps, ma + i * md, {damping: 9, stiffness: 220, mass: 0.5})), done = !!e.matched || (ma !== undefined && t >= ma + n * md), pa = e.A.pulse_at, pu = pa !== undefined && t >= pa ? 1 + 0.22 * Math.abs(Math.sin((t - pa) * 5)) * Math.exp(-(t - pa) * 0.9) : 1, cy0 = top + (th - rows * s - (rows - 1) * g) / 2;
  const pos = (i: number) => ({x: x0 + 30 + (i % cols) * (s + g), y: cy0 + Math.floor(i / cols) * (s + g)});
  const lab = (x: number, w: number, txt: string, c: string) => <div style={{position: 'absolute', left: x - 60, width: w + 120, top: top - 58, textAlign: 'center'}}><Txt size={44} c={c}>{txt}</Txt></div>;
  return <div style={{position: 'relative', width: W, height: n ? 760 : e.trail ? 640 : 440}}>
    {e.glow && <div style={{position: 'absolute', left: -15, top: -85, width: 580, height: 580, borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,224,130,.75) 0%, rgba(255,150,90,.35) 40%, transparent 68%)', transform: `scale(${1 + 0.05 * Math.sin(t * 3)})`}} />}
    <Icon name={e.icon} size={370} style={{position: 'absolute', left: 90 - 520 * (1 - ri), top: 20 - hop + Math.sin(t * 2.1) * 6, transform: `rotate(${-50 * (1 - ri) + (e.glow ? Math.sin((t - last) * 22) * 10 * Math.exp(-Math.max(0, t - last) * 3) : 0)}deg)`}} />
    {e.no && <div style={{position: 'absolute', left: 60, top: -10, width: 96, height: 96, borderRadius: 48, background: `linear-gradient(145deg, ${PAL.pink[0]}, ${PAL.pink[1]})`, boxShadow: '0 10px 18px rgba(0,0,0,.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5}}><Txt size={62} c="#fff">{e.no}</Txt></div>}
    <div style={{position: 'absolute', left: 500, top: 70, width: 450, height: 230, transformOrigin: '0% 50%', transform: `rotate(${sw}deg)`}}>
      <svg width={130} height={60} style={{position: 'absolute', left: -88, top: 85, overflow: 'visible'}}><path d="M0,10 Q60,70 128,30" fill="none" stroke={MUTED} strokeWidth={7} strokeLinecap="round" /></svg>
      <div style={{width: '100%', height: '100%', transform: `perspective(1200px) rotateX(${turn}deg)`, filter: SHADOW}}>
        <svg width={450} height={230} style={{position: 'absolute', inset: 0}}><defs><linearGradient id="ptag" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffffff" /><stop offset="100%" stopColor="#ffe9b8" /></linearGradient></defs>
          <path d="M84,8 H418 Q442,8 442,32 V198 Q442,222 418,222 H84 L12,140 Q2,115 12,90 Z" fill="url(#ptag)" stroke={on ? PAL.lime[0] : '#e6b94f'} strokeWidth={on ? 12 : 6} strokeLinejoin="round" /><circle cx={50} cy={115} r={17} fill="#3a2c5a" /></svg>
        <div style={{position: 'absolute', left: 74, right: 10, top: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Txt size={prices[cur].length > 4 ? 104 : 136} c={q ? PAL.pink[1] : on ? PAL.lime[1] : OBJ_INK}>{prices[cur]}</Txt></div></div></div>
    {cur > 0 && !q && e.was !== false && <div style={{position: 'absolute', left: 640, top: -14, transform: `scale(${springAt(f, fps, last + 0.3)})`}}><Txt size={64} c={MUTED} style={{textDecoration: 'line-through', textDecorationThickness: 7, textDecorationColor: col('pink')}}>{prices[cur - 1]}</Txt></div>}
    {bi >= 0 && badges[bi] && !e.trail && <div style={{position: 'absolute', left: 620, top: 300, transform: `scale(${springAt(f, fps, bt + 0.15)}) rotate(-4deg)`, padding: '8px 34px', borderRadius: 50, background: `linear-gradient(180deg, ${(badges[bi].includes('?') || badges[bi][0] === '-' ? PAL.pink : PAL.lime).slice(0, 2).join(',')})`, boxShadow: '0 12px 22px rgba(0,0,0,.3)'}}>
      <Txt size={68} c="#fff">{badges[bi]}</Txt></div>}
    {e.trail && <div style={{position: 'absolute', left: 0, width: W, top: 440, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22}}>{prices.map((p, i) => i > cur ? null : <React.Fragment key={i}>
      {i > 0 && <div style={{textAlign: 'center', transform: `scale(${springAt(f, fps, fl[i - 1] + 0.15)})`}}><Txt size={56} c={col(badges[i]?.[0] === '-' ? 'pink' : 'lime')}>{badges[i]}</Txt><svg width={150} height={34} style={{display: 'block', margin: '4px auto 0'}}><path d="M6,17 H138 M120,4 L140,17 L120,30" fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" /></svg></div>}
      <Card style={{padding: '22px 34px', transform: `scale(${i ? springAt(f, fps, fl[i - 1] + 0.35) : 1})`}}><Txt size={84} c={p.includes('?') ? col('pink') : INK}>{p}</Txt></Card></React.Fragment>)}</div>}
    {n > 0 && <>
      {lab(x0, tw, done ? `OLD PRICE: ${n} COINS` : 'OLD PRICE', og ? col('yellow') : MUTED)}
      <div style={{position: 'absolute', left: x0, top, width: tw, height: th, borderRadius: 44, background: `linear-gradient(180deg,${SURF[0]},${SURF[1]})`, boxShadow: og ? `${SOFT}, 0 0 0 ${8 + 3 * Math.sin((t - oa) * 6)}px ${PAL.yellow[1]}` : SOFT}} />
      {Array.from({length: n}).map((_, i) => { const p = pos(i), h = og ? Math.sin(Math.PI * clamp((t - oa - i * 0.06) / 0.35)) * 22 : 0; return <div key={i} style={{position: 'absolute', left: p.x, top: p.y - h}}><PCoin v={e.coin || '€1'} size={s} />{cnt(i) > 0 && <div style={{position: 'absolute', right: -14, top: -16}}><div style={{width: 48, height: 48, borderRadius: 24, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 5px 10px rgba(0,0,0,.35)', transform: `scale(${cnt(i)})`}}><Txt size={32} c={OBJ_INK}>{i + 1}</Txt></div></div>}</div>; })}
      {m > 0 && <>{lab(x0 + tw + 50, ew, done ? `${m} EXTRA` : 'EXTRA', hidden ? col('pink') : col('lime'))}
        <div style={{position: 'absolute', left: x0 + tw + 50, top, width: ew, height: th, borderRadius: 44, boxSizing: 'border-box', border: `7px dashed ${hidden ? col('pink') : col('lime')}`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>{hidden && <Txt size={130} c={col('pink')} style={{transform: `scale(${1 + 0.08 * Math.sin(t * 5)})`}}>?</Txt>}</div>
        {!hidden && Array.from({length: m}).map((_, i) => <div key={i} style={{position: 'absolute', left: x0 + tw + 80 + i * s, top: top + (th - s) / 2 - (1 - xk) * 300, opacity: clamp(xk * 3), transform: `scale(${pu * (done && ma !== undefined ? 1 + 0.06 * Math.sin((t - ma) * 5) : 1)})`}}><PCoin v={e.coin || '€1'} size={s} green /></div>)}</>}
    </>}
  </div>;
};
// two big options instead of a timer: viewer picks one, then the right one lights up
const Choice: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const ra = e.A.reveal_at, rev = ra !== undefined && t >= ra, k = rev ? springAt(f, fps, ra, {damping: 9, stiffness: 180, mass: 0.6}) : 0, letters = ['A', 'B', 'C'];
  const th = e.A.think_at, td = e.think_dur ?? 3, rem = th === undefined ? 0 : th + td - t, ring = th !== undefined && t >= th - 0.05 && rem > 0 && !rev, C = 2 * Math.PI * 56, sec = Math.max(1, Math.ceil(rem - 0.05));
  const three = e.options.length > 2;
  return <div style={{display: 'flex', gap: three ? 36 : 50, position: 'relative'}}>
    {ring && <div style={{position: 'absolute', left: '50%', top: 85, width: 150, height: 150, marginLeft: -75, zIndex: 2, filter: SHADOW, transform: `scale(${springAt(f, fps, th)})`}}>
      <svg width={150} height={150}><circle cx={75} cy={75} r={72} fill={SURF[0]} /><circle cx={75} cy={75} r={56} fill="none" stroke="#efe6d8" strokeWidth={14} />
        <circle cx={75} cy={75} r={56} fill="none" stroke={PAL.orange[1]} strokeWidth={14} strokeLinecap="round" strokeDasharray={`${C * clamp(rem / td)} ${C}`} transform="rotate(-90 75 75)" />
        <text x={75} y={98} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={66} fill={INK}>{sec}</text></svg></div>}
    {e.options.map((o: string, i: number) => {
    const right = i === e.correct, bob = rev ? 0 : Math.sin(t * 4 + i * Math.PI) * 10, sc = rev ? (right ? 1 + 0.12 * k : 1 - 0.1 * k) : 1 + 0.03 * Math.sin(t * 4 + i * Math.PI);
    const c = pal(['cyan', 'orange', 'purple'][i]);
    return <div key={i} style={{position: 'relative', transform: `translateY(${bob}px) scale(${sc})`, opacity: rev && !right ? 0.55 : 1}}>
      <Card style={{width: three ? 300 : 380, height: three ? 260 : 320, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: rev && right ? `${SOFT}, 0 0 0 10px ${col('lime')}` : SOFT}}>
        <Eq text={o} size={e.size || (three ? 92 : 120)} color={rev && right ? col('lime') : INK} /></Card>
      <div style={{position: 'absolute', left: -20, top: -26, width: 92, height: 92, borderRadius: 46, background: `linear-gradient(145deg, ${c[0]}, ${c[1]})`, boxShadow: `0 10px 18px ${c[2]}55`,
        display: 'flex', alignItems: 'center', justifyContent: 'center'}}><Txt size={56} c="#fff">{letters[i]}</Txt></div>
      {rev && <Icon name={right ? 'check_mark_button' : 'cross_mark'} size={120} style={{position: 'absolute', right: -30, top: -40, transform: `scale(${k})`}} />}
    </div>;
  })}</div>;
};
const Cta: React.FC<P> = ({e}) => {
  const {t} = useT();
  const bob = Math.sin(t * 6) * 12;
  return <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `translateY(${bob}px)`}}>
    <Pill e={{...e, color: 'lime', size: e.size || 54, tilt: 0, text: e.text || 'COMMENT YOUR ANSWER'} as El} h={0} />
    <svg width={90} height={70}><path d="M10,10 L80,10 L45,60 Z" fill={col('lime')} /></svg></div>;
};

// a rule as a stacked fraction in words, built up piece by piece in the colours of the picture: cos θ = adjacent / hypotenuse
const WordFrac: React.FC<P> = ({e}) => {
  const {t} = useT();
  const s = e.size || 84;
  const fly = (a: number | undefined, x: number, y: number) => { const g = a === undefined ? 1 : ease((t - a) / 0.6); return {opacity: a === undefined || t >= a ? 1 : 0, transform: `translate(${x * (1 - g)}px,${y * (1 - g)}px)`}; };
  return <Card style={{padding: '30px 50px', display: 'flex', alignItems: 'center', gap: 34}}><Txt size={s * 1.15}>{e.left}</Txt>
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}><Txt size={s} c={col('cyan')} style={fly(e.A.top_at, -190, -230)}>{e.top}</Txt>
      <div style={{alignSelf: 'stretch', height: 9, borderRadius: 5, background: INK, margin: '10px 0'}} /><Txt size={s} c={PAL.orange[2]} style={fly(e.A.bottom_at, -330, -640)}>{e.bottom}</Txt></div></Card>;
};

export const REGISTRY: Record<string, React.FC<P>> = {
  title: Title, text: Text, pill: Pill, equation: Equation, bignum: BigNum, rows: Rows, coins: Coins, dice: Dice, grid: Grid, bar: Bar, steps: Steps,
  triangle: Triangle, graph: Graph, numberline: NumberLine, hill: Hill, crowd: Crowd, lineup: Lineup, price: Price, ladder: Ladder, wordfrac: WordFrac, ramp: Ramp, crane: Crane, coaster: Coaster, roadhill: RoadHill, safeladder: SafeLadder, paint: Paint, ratio: Ratio, squash: Squash, outline: Outline, pizza: Pizza, clock: Clock, chocolate: Chocolate, simplify: Simplify, taxi: Taxi, share: Share, savings: Savings, notes: Notes, growth: Growth, spinner: Spinner, bag: Jar,
  icon: IconEl, choice: Choice, cta: Cta, spacer: () => null,
};

// sound design per element: ONE sound per picture moment. No sound for things the voice is already counting or
// listing (reveal numbers, each sweet/coin/year dropping in): the voice is the rhythm. Short.tsx then thins out
// anything closer than 0.35 s (dings: 1 s).
export type SfxEv = {at: number; src: string; vol: number};
export const sfxFor = (e: El): SfxEv[] => {
  const out: SfxEv[] = []; const add = (at: number, src: string, vol: number) => { if (at !== undefined && !isNaN(at)) out.push({at, src, vol}); };
  if (e.ding) add(e.at, 'ding', 0.55);
  else if ((e.anim ?? 'pop') === 'pop' && !['text', 'spacer', 'title'].includes(e.type)) add(e.at, 'pop', 0.3);
  if (e.A.highlight_at !== undefined) add(e.A.highlight_at, 'ding', 0.45);
  if (e.type === 'spinner') spinTicks(e).forEach((x) => add(x, 'tick', 0.35));          // the wheel's own clicks
  if (e.type === 'bag') {
    if (e.A.shake_at !== undefined) add(e.A.shake_at, 'thud', 0.45);
    if (e.A.pick_at !== undefined) add(e.A.pick_at + 0.9, 'ding', 0.55);                  // one reward when the sweet lands
  }
  if (e.type === 'choice' && e.A.think_at !== undefined) for (let i = 0; i < Math.floor(e.think_dur ?? 3); i++) add(e.A.think_at + 0.1 + i, 'tick', 0.45);
  if (e.type === 'choice' && e.A.reveal_at !== undefined) add(e.A.reveal_at, 'ding', 0.6);
  if (e.type === 'pizza') { if (e.A.eat_at !== undefined) add(e.A.eat_at, 'whoosh', 0.4); if (e.A.merge_at !== undefined) add(e.A.merge_at + 0.4, 'thud', 0.4); }
  if (e.type === 'chocolate') { if (e.A.open_at !== undefined) add(e.A.open_at, 'whoosh', 0.35); if (e.A.snap_at !== undefined) add(e.A.snap_at, 'thud', 0.45); }
  if (e.type === 'notes') { if (e.A.fill_at !== undefined) add(e.A.fill_at, 'whoosh', 0.35); if (e.A.merge_at !== undefined) add(e.A.merge_at + 0.75, 'ding', 0.5); }
  if (e.type === 'dice' && e.roll !== false) add(e.at + 0.6, 'thud', 0.45);
  if (e.type === 'ramp') { add(e.A.extend_at, 'whoosh', 0.35); add(e.A.tilt_at, 'whoosh', 0.35); }
  if (e.type === 'crane') { add(e.A.half_at + 0.5, 'whoosh', 0.35); add(e.A.load_at + 1.3, 'thud', 0.4); }
  if (e.type === 'coaster' && e.A.share_at) add(e.A.share_at[0], 'whoosh', 0.35);
  if (e.type === 'safeladder') add(e.A.slip_at + 0.7, 'thud', 0.5);
  if (e.type === 'paint') { add(e.A.scratch_at, 'whoosh', 0.4); add(e.A.pots_at?.[0], 'whoosh', 0.35); add(e.A.patch_at, 'whoosh', 0.35); add(e.A.take_at, 'thud', 0.45); add(e.A.mixed_at, 'whoosh', 0.35); if (e.A.patch_at !== undefined) { const ok = Math.abs((e.red - (e.take ?? 0)) / (e.red + e.blue - 2 * (e.take ?? 0)) - (e.wall_mix || [6, 8])[0] / ((e.wall_mix || [6, 8])[0] + (e.wall_mix || [6, 8])[1])) < 1e-6; add(e.A.patch_at + 1.15, ok ? 'ding' : 'thud', 0.5); } }
  if (e.type === 'roadhill') add(e.A.sign_at, 'ding', 0.45);
  if (e.type === 'hill') (e.A.rolls_at || []).forEach((x: number) => add(x, 'whoosh', 0.35));
  if (e.type === 'lineup') { [e.A.shuffle_at, e.A.sort_at, e.A.change_at].forEach((x) => add(x, 'whoosh', 0.35)); add(e.A.mid_at, 'ding', 0.5); }
  if (e.type === 'price') { (e.A.flip_at || []).forEach((x: number) => add(x, 'whoosh', 0.35)); if (e.A.extra_at !== undefined) add(e.A.extra_at + 0.3, 'ding', 0.45); }
  if ((e.type === 'taxi' || e.type === 'crowd') && e.A.drive_at !== undefined) add(e.A.drive_at, 'whoosh', 0.35);
  return out;
};
