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
    case 'equation': return (e.size || 96) * (hasFrac(e.text) ? 2.1 : 1.3) + 70;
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
    case 'outline': return 740;
    case 'pizza': case 'clock': return (e.size || 620) + 80;
    case 'chocolate': return Math.min(760 / (e.cols || 4), 480 / (e.rows || 3)) * (e.rows || 3) + 80;
    case 'simplify': return 640;
    case 'taxi': return 470;
    case 'share': return 580;
    case 'savings': return 580;
    case 'notes': return 720;
    case 'growth': return e.icon ? 780 : 640;
    case 'cubes': return 560;
    case 'scales': return 680;
    case 'tank': return 830;
    case 'numberline': return 270;
    case 'spinner': return (e.size || 560) + 110;
    case 'bag': return 820;
    case 'icon': return (e.size || 300) + (e.label ? 80 : 20);
    case 'choice': return 400;
    case 'cta': return e.recap ? 340 : 220;
    case 'spacer': return e.h || 40;
    default: return 200;
  }
};

// ---------------------------------------------------------------- small pieces
const Txt: React.FC<{c?: string; size: number; w?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({c, size, w = 700, children, style}) => (
  <span style={{fontFamily: FONT, fontWeight: w, fontSize: size, color: c || INK, lineHeight: 1.1, ...style}}>{children}</span>
);

export const Eq: React.FC<{text: string; size: number; color: string}> = ({text, size, color}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: size * 0.28, fontFamily: FONT, fontWeight: 700, color}}>
    {String(text).split(/\s+/).map((tok, i) => {
      if (/^(-?\d+|\?)\/(\d+|\?)$/.test(tok)) {
        const [n, d] = tok.split('/');
        return <div key={i} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: size * 0.72, lineHeight: 1}}>
          <span style={n === '?' ? {color: PAL.pink[1]} : undefined}>{n}</span><div style={{alignSelf: 'stretch', minWidth: size * 0.6, height: Math.max(6, size / 12), borderRadius: 4, background: color, margin: `${size * 0.06}px 0`}} /><span>{d}</span></div>;
      }
      if (tok.includes('^')) { const [b, x] = tok.split('^'); return <span key={i} style={{fontSize: size}}>{b}<sup style={{fontSize: size * 0.55}}>{x}</sup></span>; }
      return <span key={i} style={{fontSize: size}}>{tok}</span>;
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
  return <Card style={{padding: '22px 56px', transform: `scale(${1 + 0.08 * Math.sin(Math.min(Math.PI, k * Math.PI))})`, boxShadow: on ? `${SOFT}, 0 0 0 8px ${PAL.lime[1]}55` : SOFT}}>
    <Eq text={e.text} size={e.size || 96} color={on ? col(e.highlight_color, 'lime') : col(e.color)} /></Card>;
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
  const ph = th * (e.A.grow_at !== undefined ? ease((t - e.A.grow_at) / 1.1) : 1), fx = wx + Lp * Math.cos(th), tx = fx - Lp * Math.cos(ph), ty = gy - Lp * Math.sin(ph);
  const top = gy - Lp * Math.sin(th), bld = e.wall === 'building', wl = bld ? 90 : 160, wtop = bld ? 20 : Math.max(20, top - 60);
  const lit = on && hs.has('len'), lc = lit ? col('lime') : PAL.orange[1], done = ph >= th - 1e-3, hl = on && hs.has('height'), hc = hl ? col('lime') : col('pink');
  const ux = (tx - fx) / Lp, uy = (ty - gy) / Lp, nx = -uy * 24, ny = ux * 24;
  return <svg width={1080} height={660} style={{filter: SHADOW}}>
    <defs><linearGradient id="wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor={bld ? '#cfe0f7' : '#f0b49a'} /><stop offset="100%" stopColor={bld ? '#a9c3e8' : '#d98b6c'} /></linearGradient></defs>
    <rect x={wl} y={wtop} width={wx - wl} height={gy - wtop} rx={14} fill="url(#wall)" />
    {bld ? Array.from({length: Math.floor((gy - wtop - 90) / 95)}).map((_, i) => [0, 1].map((j) => <rect key={i + '-' + j} x={wl + 26 + j * 100} y={wtop + 36 + i * 95} width={60} height={55} rx={8} fill="#fff6cf" />))
      : Array.from({length: Math.floor((gy - wtop) / 40)}).map((_, i) => <line key={i} x1={wl} y1={gy - 40 * (i + 1)} x2={wx} y2={gy - 40 * (i + 1)} stroke="rgba(255,255,255,.45)" strokeWidth={4} />)}
    <rect x={40} y={gy} width={1000} height={24} rx={12} fill="#c9e7b0" />
    {[1, -1].map((sg) => <line key={sg} x1={fx + sg * nx} y1={gy + sg * ny} x2={tx + sg * nx} y2={ty + sg * ny} stroke={lc} strokeWidth={14} strokeLinecap="round" />)}
    {Array.from({length: Math.floor(Lp / 62) - 1}).map((_, k) => { const px = fx + ux * (k + 1) * 62, py = gy + uy * (k + 1) * 62; return <line key={k} x1={px + nx} y1={py + ny} x2={px - nx} y2={py - ny} stroke={lc} strokeWidth={8} strokeLinecap="round" />; })}
    {e.angle && ph > 0.05 && <><path d={`M ${fx - 130} ${gy} A 130 130 0 0 1 ${fx - 130 * Math.cos(ph)} ${gy - 130 * Math.sin(ph)}`} fill="none" stroke={col('cyan')} strokeWidth={7} /><text x={fx - 200} y={gy - 30} fontFamily={FONT} fontWeight={700} fontSize={54} fill={col('cyan')}>{e.angle}</text></>}
    {e.len && done && <text x={(fx + tx) / 2 + 100} y={(gy + ty) / 2 - 30} fontFamily={FONT} fontWeight={700} fontSize={64} fill={lc} stroke={SURF[0]} strokeWidth={8} paintOrder="stroke">{e.len}</text>}
    {e.height && done && <g><line x1={wx + 45} y1={top + 10} x2={wx + 45} y2={gy - 10} stroke={hc} strokeWidth={8} strokeLinecap="round" />
      <text x={wx + 75} y={(top + gy) / 2 + 20} fontFamily={FONT} fontWeight={700} fontSize={64} fill={hc} stroke={SURF[0]} strokeWidth={8} paintOrder="stroke">{e.height}</text></g>}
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
// ---------------------------------------------------------------- density: blocks made of 1 cm cubes, a balance scale, a water tank
const MAT: Record<string, string[]> = { // front light, front dark, top, side, edge
  brick: ['#e98a62', '#c4532f', '#f4ab88', '#9c3d20', '#8a3219'], wood: ['#e9bd7c', '#c98f45', '#f5d6a2', '#a06d2d', '#8d5f26'], stone: ['#b9c0d2', '#838ca6', '#d9deea', '#626a83', '#555d75'],
  gold: ['#ffe07a', '#eda915', '#fff0b0', '#b87a00', '#a86f00'], steel: ['#a9b6cc', '#66748f', '#d3dcea', '#4b5670', '#414b63'],
};
const DX = 0.38, DY = 0.3; // how far one cube of depth shifts right / up
const MatDefs: React.FC<{m: string}> = ({m}) => <defs><linearGradient id={`m_${m}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor={MAT[m][0]} /><stop offset="100%" stopColor={MAT[m][1]} /></linearGradient></defs>;
// w x h x d cubes of side u; (x, y) = top-left corner of the front face
const Solid: React.FC<{m: string; x: number; y: number; u: number; w?: number; h?: number; d?: number}> = ({m, x, y, u, w = 1, h = 1, d = 1}) => {
  const c = MAT[m], ox = d * DX * u, oy = d * DY * u, X = x + w * u, Y = y + h * u, ln = {stroke: c[4], strokeWidth: Math.max(2.5, u / 38), strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const};
  return <g>
    <path d={`M${x},${y} l${ox},${-oy} H${X + ox} L${X},${y} Z`} fill={c[2]} {...ln} /><path d={`M${X},${y} l${ox},${-oy} V${Y - oy} L${X},${Y} Z`} fill={c[3]} {...ln} />
    {Array.from({length: w * h}).map((_, i) => { const cx = x + (i % w) * u, cy = y + Math.floor(i / w) * u;
      return <g key={i}><rect x={cx} y={cy} width={u} height={u} fill={`url(#m_${m})`} {...ln} /><path d={`M${cx + u * 0.12},${cy + u * 0.1} H${cx + u * 0.6}`} stroke="#fff" opacity={0.45} strokeWidth={u * 0.05} strokeLinecap="round" />
        {(m === 'stone' || m === 'brick') && [[0.2, 0.75], [0.8, 0.3], [0.72, 0.86]].map(([a, b], j) => <circle key={j} cx={cx + a * u} cy={cy + b * u} r={u * 0.03} fill={c[4]} opacity={0.5} />)}
        {m === 'wood' && [0.35, 0.65].map((b) => <path key={b} d={`M${cx + 4},${cy + b * u} q${u * 0.25},${-u * 0.09} ${u * 0.5},0 t${u * 0.5 - 8},0`} fill="none" stroke={c[4]} opacity={0.45} strokeWidth={3} />)}</g>; })}
    {Array.from({length: w - 1}).map((_, i) => <path key={`t${i}`} d={`M${x + (i + 1) * u},${y} l${ox},${-oy}`} {...ln} />)}
    {Array.from({length: h - 1}).map((_, i) => <path key={`s${i}`} d={`M${X},${y + (i + 1) * u} l${ox},${-oy}`} {...ln} />)}
    {Array.from({length: d - 1}).map((_, i) => { const a = (i + 1) * DX * u, b = (i + 1) * DY * u; return <path key={`d${i}`} d={`M${x + a},${y - b} H${X + a} V${Y - b}`} fill="none" {...ln} />; })}
  </g>;
};
const GRAM_POS: Record<number, number[][]> = {1: [[0.5, 0.52]], 2: [[0.27, 0.52], [0.73, 0.52]], 3: [[0.5, 0.29], [0.27, 0.72], [0.73, 0.72]], 4: [[0.27, 0.29], [0.73, 0.29], [0.27, 0.74], [0.73, 0.74]]};
// a block cut into 1 cm cubes: 1 g weights wait above it, then fly into the cubes in equal shares
const Cubes: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const n: number = e.n ?? 5, m: string = e.material || 'brick', G: number = e.grams ?? 0, per = n ? G / n : 0, sa = e.A.share_at, dur = e.share_dur ?? 1.2, la = e.A.label_at, ha = e.A.highlight_at;
  const sp = e.shared ? 1 : sa === undefined ? 0 : springAt(f, fps, sa - 0.25, {damping: 14, stiffness: 120, mass: 0.7}), gap = 26 * sp, u = Math.min(230, (900 - 26 * (n - 1)) / (n + DX)), tot = n * u + (n - 1) * gap + DX * u;
  const x0 = (W - tot) / 2, y0 = 445 - u, X = (i: number) => x0 + i * (u + gap), on = ha !== undefined && t >= ha, hk = on ? springAt(f, fps, ha, {damping: 8, stiffness: 180, mass: 0.6}) : 0;
  const dk = e.A.drop_at === undefined ? 1 : t < e.A.drop_at ? 0 : springAt(f, fps, e.A.drop_at, {damping: 11, stiffness: 130, mass: 0.9}), tagTxt = e.A.drop_at === undefined ? e.tag : String(e.tag).replace(/\d+/, (v) => String(Math.round(Number(v) * ease((t - e.A.drop_at - 0.3) / 0.9)))); // the block lands, then its weight counts up
  const ma = e.A.mass_at, va = e.A.volume_at, mk = ma !== undefined && t >= ma ? springAt(f, fps, ma) : 0, vk = va !== undefined && t >= va ? springAt(f, fps, va) : 0, bump = (at?: number) => (at === undefined ? 0 : Math.sin(Math.PI * clamp((t - at) / 0.5)));
  const r = e.tag ? 0 : Math.min(u * 0.2, 44), step = Math.min(92, 900 / Math.max(1, G));
  return <div style={{position: 'relative', width: W, height: 560}}>
    {e.tag && <Card style={{position: 'absolute', left: W / 2 - 150, top: 10 + Math.sin(t * 2.6) * 6, width: 300, padding: '8px 0', textAlign: 'center'}}><Txt size={96}>{tagTxt}</Txt></Card>}
    <svg width={W} height={560} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', filter: SHADOW}}><MatDefs m={m} />
      {Array.from({length: n}).map((_, i) => <g key={i} transform={`translate(0,${Math.sin(t * 2.4 + i * 0.8) * 4 * sp - (1 - dk) * 420 - bump(va === undefined ? undefined : va + i * 0.12) * 26})`}><Solid m={m} x={X(i)} y={y0} u={u} /></g>)}</svg>
    {!e.tag && Array.from({length: G}).map((_, j) => {
      const c = j % n, slot = Math.floor(j / n), pp = (GRAM_POS[per] || GRAM_POS[4])[slot] || [0.5, 0.5], k = e.shared ? 1 : sa === undefined ? 0 : Easing.inOut(Easing.cubic)(clamp((t - sa - (dur * j) / G) / 0.45));
      const ax = W / 2 + (j - (G - 1) / 2) * step, ay = 70 + Math.sin(t * 3 + j * 0.7) * 6, bx = X(c) + pp[0] * u, by = y0 + pp[1] * u, x = ax + (bx - ax) * k, y = ay + (by - ay) * k - Math.sin(Math.PI * k) * 60;
      return <div key={j} style={{position: 'absolute', left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: r, background: 'radial-gradient(circle at 34% 28%, #6f7fb8, #2c3d73 60%, #1a2550)', boxShadow: '0 8px 12px rgba(20,20,60,.35), inset 0 2px 0 rgba(255,255,255,.4)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3, transform: `scale(${1 + 0.16 * Math.sin(Math.min(Math.PI, hk * Math.PI)) + 0.35 * bump(ma)})`}}><Txt size={r * 0.92} c="#fff">1 g</Txt></div>; })}
    {mk > 0 && <div style={{position: 'absolute', left: 0, width: W, top: 40, textAlign: 'center', transform: `scale(${mk})`}}><Txt size={80} c={col('cyan')}>MASS = the grams</Txt></div>}
    {vk > 0 && <div style={{position: 'absolute', left: 0, width: W, top: 466, textAlign: 'center', transform: `scale(${vk})`}}><Txt size={80} c={col('orange')} style={{color: PAL.orange[2]}}>VOLUME = the cubes</Txt></div>}
    {e.edge && t >= (e.A.edge_at ?? e.at) && <svg width={W} height={560} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', transform: `scale(${1.5 - 0.5 * springAt(f, fps, e.A.edge_at ?? e.at)})`, transformOrigin: '50% 60%'}}><path d={`M${X(0)},${y0 + u + 26} H${X(0) + u} M${X(0)},${y0 + u + 10} v32 M${X(0) + u},${y0 + u + 10} v32 M${X(0) - 26},${y0} V${y0 + u} M${X(0) - 42},${y0} h32 M${X(0) - 42},${y0 + u} h32`} stroke={INK} strokeWidth={6} strokeLinecap="round" />
      <text x={X(0) + u / 2} y={y0 + u + 92} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={60} fill={INK}>{e.edge}</text><text x={X(0) - 60} y={y0 + u / 2 + 20} textAnchor="end" fontFamily={FONT} fontWeight={700} fontSize={60} fill={INK}>{e.edge}</text></svg>}
    {e.note && <div style={{position: 'absolute', left: 0, width: W, top: 470, textAlign: 'center'}}><Txt size={66} c={col('cyan')}>{e.note}</Txt></div>}
    {la !== undefined && t >= la && Array.from({length: n}).map((_, i) => <div key={i} style={{position: 'absolute', left: X(i) - 40, width: u + 80, top: 466, textAlign: 'center', transform: `scale(${springAt(f, fps, la + i * 0.08)})`}}>
      <Txt size={Math.min(92, u * 0.5)} c={e.label === '?' ? col('pink') : col('lime')}>{e.label || `${per} g`}</Txt></div>)}
  </div>;
};
const Feather: React.FC<{x: number; y: number; r: number; c: string}> = ({x, y, r, c}) => <g transform={`translate(${x},${y}) rotate(${r})`}>
  <path d="M0,44 C-26,22 -24,-24 0,-50 C24,-24 26,22 0,44 Z" fill={c} stroke="#4f6db0" strokeWidth={3.5} /><path d="M0,-40 V62 M0,-14 L-13,-24 M0,-14 L13,-24 M0,8 L-16,-4 M0,8 L16,-4 M0,28 L-13,16 M0,28 L13,16" stroke="#4f6db0" strokeWidth={3.5} strokeLinecap="round" fill="none" /></g>;
// balance scale: a box of feathers against a same-size block of steel; at tip_at the steel side drops
const Scales: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const ta = e.A.tip_at, tipped = ta !== undefined && t >= ta, a = tipped ? 13 * springAt(f, fps, ta, {damping: 7, stiffness: 70, mass: 0.9}) : Math.sin(t * 2.2) * 2.2, L = 320, rad = (a * Math.PI) / 180, px = 540, py = 130, B = 190;
  const side = (s: number) => { const x = px + s * L * Math.cos(rad), y = py + s * L * Math.sin(rad), q = y + 270, steel = s > 0;
    return <g><path d={`M${x},${y} L${x - 142},${q} M${x},${y} L${x + 142},${q}`} stroke="#7a86a3" strokeWidth={6} /><path d={`M${x - 156},${q} H${x + 156} Q${x + 120},${q + 36} ${x},${q + 36} Q${x - 120},${q + 36} ${x - 156},${q} Z`} fill="url(#brass)" stroke="#a86f00" strokeWidth={3} />
      {steel ? <Solid m="steel" x={x - B / 2 - 20} y={q - B} u={B} /> : <g>
        <path d={`M${x - B / 2 - 20},${q - B} l${B * DX},${-B * DY} h${B} v${B} l${-B * DX},${B * DY} h${-B} Z`} fill="#eef6ff" stroke="#8fb2e0" strokeWidth={5} strokeLinejoin="round" />
        {[[-52, -46, 20, '#fff'], [10, -120, -30, '#ff9dbd'], [54, -56, 60, '#fff'], [-50, -128, -60, '#7fc4ff'], [2, -60, -12, '#ffd968'], [70, -140, 25, '#fff'], [44, -120, 100, '#7fc4ff']].map(([dx, dy, r, c], i) => <Feather key={i} x={x - 16 + (dx as number)} y={q + (dy as number) + Math.sin(t * 2 + i) * 4} r={(r as number) + Math.sin(t * 1.6 + i * 2) * 5} c={c as string} />)}
        <rect x={x - B / 2 - 20} y={q - B} width={B} height={B} fill="rgba(170,205,255,.10)" stroke="#8fb2e0" strokeWidth={5} /></g>}
      <text x={x} y={q + 92} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={52} fill={steel && tipped ? col('lime') : INK}>{steel ? 'STEEL' : 'FEATHERS'}</text></g>; };
  return <svg width={W} height={680} style={{overflow: 'visible', filter: SHADOW}}><MatDefs m="steel" /><defs><linearGradient id="brass" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#ffe07a" /><stop offset="100%" stopColor="#e0a020" /></linearGradient></defs>
    <rect x={px - 13} y={py} width={26} height={500} rx={13} fill="url(#brass)" stroke="#a86f00" strokeWidth={3} /><path d={`M${px - 150},660 Q${px - 120},610 ${px},610 Q${px + 120},610 ${px + 150},660 Z`} fill="url(#brass)" stroke="#a86f00" strokeWidth={3} />
    {side(-1)}{side(1)}
    <g transform={`translate(${px},${py}) rotate(${a})`}><rect x={-L - 14} y={-13} width={2 * L + 28} height={26} rx={13} fill="url(#brass)" stroke="#a86f00" strokeWidth={3} /></g>
    <circle cx={px} cy={py} r={52} fill={tipped ? col('lime') : col('pink')} stroke="#fff" strokeWidth={6} /><text x={px} y={py + 25} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={70} fill="#fff">{tipped ? '!' : '?'}</text>
  </svg>;
};
// glass water tank: a 5-cube brick sinks, a 30-cube block of wood (same cube size) floats half under water
const Tank: React.FC<P> = ({e}) => {
  const {t, f, fps} = useT();
  const da = e.A.drop_at, tau = da === undefined ? 99 : t - da, u = 74, S = 300, floor = 772, tags: string[] = e.tags || [], tl_ = e.A.labels_at || [], on = e.A.highlight_at !== undefined && t >= e.A.highlight_at;
  const air = 0.32, y1 = -40, hit = S - u; // brick: falls through the air, then sinks steadily
  const by = tau < 0 ? y1 : tau < air ? y1 + (hit - y1) * (tau / air) ** 2 : hit + (floor - u - hit) * (1 - (1 - clamp((tau - air) / 1.0)) ** 1.7), landed = tau > air + 1.0;
  const wrest = S - 1.5 * u, wy = tau < 0 ? -190 : tau < air ? -190 + (wrest + 190) * (tau / air) ** 2 : wrest + 74 * Math.exp(-2 * (tau - air)) * Math.sin(6 * (tau - air)) + Math.sin(t * 2) * 6;
  const bx = 100, wx = 556, wave = (y: number, ph: number) => `M44,${y} ` + Array.from({length: 25}).map((_, i) => `L${44 + (i + 1) * 39.7},${(y + Math.sin(t * 2.6 + i * 0.75 + ph) * 7 + (tau > air && tau < 3 ? Math.sin(t * 11 + i * 1.3) * 16 * Math.exp(-1.6 * (tau - air)) : 0)).toFixed(1)}`).join(' ') + ` L1036,790 L44,790 Z`;
  const tag = (i: number, cx: number, y: number, c: string) => { const a = tl_[i] ?? e.at; if (!tags[i] || t < a) return null; const s = tl_[i] === undefined ? 1 : springAt(f, fps, a);
    return <div style={{position: 'absolute', left: cx - 250, width: 500, top: y, display: 'flex', justifyContent: 'center', transform: `scale(${s})`}}><Card style={{padding: '4px 30px', whiteSpace: 'nowrap'}}><Txt size={tags[i].length > 14 ? 46 : 64} c={c}>{tags[i]}</Txt></Card></div>; };
  return <div style={{position: 'relative', width: W, height: 830}}>
    <svg width={W} height={830} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}><MatDefs m="brick" /><MatDefs m="wood" />
      <defs><linearGradient id="wtr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#58b7f5" stopOpacity={0.5} /><stop offset="100%" stopColor="#1f6fd0" stopOpacity={0.62} /></linearGradient></defs>
      <rect x={40} y={150} width={1000} height={650} rx={30} fill="rgba(255,255,255,.55)" /><path d={wave(S - 12, 1.6)} fill="#9fd6fa" opacity={0.55} />
      {on && <rect x={bx - 14} y={by - u * DY - 14} width={5 * u + DX * u + 28} height={u * (1 + DY) + 28} rx={18} fill="none" stroke={PAL.yellow[1]} strokeWidth={12} />}
      <g transform={`rotate(${Math.sin(t * 1.7) * 1.6},${wx + 2.5 * u},${wy + 1.5 * u})`}><Solid m="wood" x={wx} y={wy} u={u} w={5} h={3} d={2} /></g>
      <path d={wave(S, 0)} fill="url(#wtr)" /><Solid m="brick" x={bx} y={by} u={u} w={5} />
      {by > S - u && <rect x={bx} y={Math.max(S, by - u * DY)} width={u * (5 + DX)} height={Math.max(0, by + u - Math.max(S, by - u * DY))} fill="#2f86dd" opacity={0.16} />}
      {tau > air && Array.from({length: 9}).map((_, i) => { const p = ((t * 0.55 + i * 0.23) % 1), x = bx + 40 + ((i * 97) % 330); return <circle key={i} cx={x + Math.sin(t * 4 + i) * 6} cy={by - 20 - p * Math.max(0, by - S - 20)} r={6 + (i % 3) * 4} fill="none" stroke="#fff" strokeWidth={3.5} opacity={0.85 * (1 - p) * (landed ? 0.7 : 1)} />; })}
      <rect x={40} y={150} width={1000} height={650} rx={30} fill="none" stroke="#a9c4de" strokeWidth={14} /><path d="M72,200 V740" stroke="#fff" strokeWidth={12} strokeLinecap="round" opacity={0.7} />
    </svg>
    {tag(0, bx + 2.7 * u, by - 125, on ? col('lime') : INK)}{tag(1, wx + 2.7 * u, wy - 150, INK)}{tag(2, wx + 2.4 * u, 465, col('cyan'))}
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
      <Card style={{width: three ? 280 : 380, height: three ? 260 : 320, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: rev && right ? `${SOFT}, 0 0 0 10px ${col('lime')}` : SOFT}}>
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
  return <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
    {e.recap && <Card style={{display: 'flex', alignItems: 'center', gap: 20, padding: '6px 36px 6px 20px', marginBottom: 26, whiteSpace: 'nowrap'}}><Icon name={e.recap.icon} size={96} style={{transform: `rotate(${Math.sin(t * 3) * 6}deg)`}} /><Txt size={50}>{e.recap.text}</Txt></Card>}
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', transform: `translateY(${bob}px)`}}>
    <Pill e={{...e, color: 'lime', size: e.size || 54, tilt: 0, text: e.text || 'COMMENT YOUR ANSWER'} as El} h={0} />
    <svg width={90} height={70}><path d="M10,10 L80,10 L45,60 Z" fill={col('lime')} /></svg></div></div>;
};

export const REGISTRY: Record<string, React.FC<P>> = {
  title: Title, text: Text, pill: Pill, equation: Equation, bignum: BigNum, rows: Rows, coins: Coins, dice: Dice, grid: Grid, bar: Bar, steps: Steps,
  triangle: Triangle, graph: Graph, numberline: NumberLine, ladder: Ladder, outline: Outline, pizza: Pizza, clock: Clock, chocolate: Chocolate, simplify: Simplify, taxi: Taxi, share: Share, savings: Savings, notes: Notes, growth: Growth, spinner: Spinner, bag: Jar,
  cubes: Cubes, scales: Scales, tank: Tank,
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
  if (e.type === 'cubes' && e.A.share_at !== undefined) add(e.A.share_at, 'whoosh', 0.35);
  if (e.type === 'cubes' && e.A.drop_at !== undefined) add(e.A.drop_at + 0.25, 'thud', 0.45);
  if (e.type === 'scales' && e.A.tip_at !== undefined) add(e.A.tip_at + 0.15, 'thud', 0.45);
  if (e.type === 'tank' && e.A.drop_at !== undefined) add(e.A.drop_at + 0.3, 'whoosh', 0.4);
  if (e.type === 'dice' && e.roll !== false) add(e.at + 0.6, 'thud', 0.45);
  if (e.type === 'taxi' && e.A.drive_at !== undefined) add(e.A.drive_at, 'whoosh', 0.35);
  return out;
};
