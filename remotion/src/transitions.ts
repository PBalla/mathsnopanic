// Scene transitions. Each theme mixes its own styles (`transitions` in themes.json, used in that order, wrapping round), so
// two cuts in a row never look the same and only some of them are swipes. A scene can name its own with `transition`.
import type {CSSProperties} from 'react';
import {Easing} from 'remotion';
import THEMES from './themes.json';
import {clamp} from './kit';

export const T_IN = 0.36, T_OUT = 0.22; // seconds: the new scene arrives, the old one leaves
type Fn = (k: number, dir: 1 | -1) => CSSProperties; // k = 1 in place, 0 away; dir 1 = arriving, -1 = leaving
const P = 'perspective(2200px) ';
const STYLES: Record<string, Fn> = {
  swipe: (k, d) => ({transform: `translateX(${d * (1 - k) * 1080}px)`, filter: k < 0.98 ? `blur(${(1 - k) * 26}px)` : undefined}),
  lift: (k, d) => ({transform: `translateY(${d * (1 - k) * 1500}px)`}),                                                    // up and away, the next one follows from below
  fade: (k, d) => ({opacity: k, transform: `scale(${1 - d * (1 - k) * 0.04})`}),                                           // soft dissolve
  zoom: (k, d) => ({opacity: clamp(k * 1.6), transform: `scale(${d > 0 ? 0.45 + 0.55 * k : 1 + (1 - k) * 0.9})`}),         // fly through the old scene into the new one
  wipe: (k, d) => ({clipPath: d > 0 ? `inset(0 ${(1 - k) * 100}% 0 0)` : `inset(0 0 0 ${(1 - k) * 100}%)`}),               // rubbed out left to right, then written in
  iris: (k) => ({clipPath: `circle(${k * k * 1120}px at 50% 42%)`}),                                                           // circle closes, circle opens
  page: (k, d) => ({transform: P + `rotateY(${d > 0 ? (1 - k) * 80 : (1 - k) * -95}deg)`, transformOrigin: '0% 50%', opacity: clamp(k * 3)}), // turns on the left edge
  flip: (k, d) => ({transform: P + `rotateY(${d * (1 - k) * 90}deg)`, opacity: clamp(k * 4)}),                             // like a flash card
  spin: (k, d) => ({transform: `rotate(${d * (1 - k) * -28}deg) scale(${0.3 + 0.7 * k})`, opacity: clamp(k * 2)}),
  blinds: (k) => ({WebkitMaskImage: `repeating-linear-gradient(180deg, #000 0 ${k * 160}px, transparent ${k * 160}px 160px)`, opacity: k > 0 ? 1 : 0}), // strips
};
export const styleFor = (theme: string | undefined, i: number, named?: string): string => { // style of the cut INTO scene i (i >= 1)
  if (named && STYLES[named]) return named;
  const l: string[] = ((THEMES as any)[theme || 'paper'] || (THEMES as any).paper).transitions; return l[(i - 1) % l.length];
};
// sound of a cut: movement gets the soft whoosh, the quiet styles get nothing
export const loud = (s: string) => !['fade', 'wipe', 'iris', 'blinds'].includes(s);
export const sceneStyle = (t: number, start: number, end: number, into?: string, out?: string): CSSProperties => {
  if (into && t < start + T_IN) return STYLES[into](Easing.out(Easing.cubic)(clamp((t - start) / T_IN)), 1);
  if (out && t > end - T_OUT) return STYLES[out](1 - Easing.in(Easing.cubic)(clamp((t - (end - T_OUT)) / T_OUT)), -1);
  return {};
};
