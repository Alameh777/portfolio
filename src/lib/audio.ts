/**
 * Sound design (spec §10), synthesized with the Web Audio API: no audio files to download or
 * license. Silent until the first interaction (browsers block autoplay anyway), then the ambient
 * fades in. The mute choice is remembered (store → localStorage).
 *
 *   ambient     soft rain + low room tone
 *   keyClick    mechanical keyboard tick (loosely follows the typing animation)
 *   whoosh      camera flight
 *   crtOn       monitor power-on: thump, static, whine
 *   ui          blips for open / close / select
 *   chime       achievement unlocked
 */
type Ctx = AudioContext;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let ambient: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;

const now = () => ctx!.currentTime;

function noiseBuffer(c: Ctx, seconds = 2) {
  const b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    // a touch of brown in the white noise: softer, more "rain"
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;
    d[i] = white * 0.55 + last * 3.2;
  }
  return b;
}

function env(g: GainNode, peak: number, attack: number, decay: number, t = now()) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function noiseSource(loop = false) {
  const s = ctx!.createBufferSource();
  s.buffer = noise;
  s.loop = loop;
  if (!loop) s.playbackRate.value = 0.8 + Math.random() * 0.4;
  return s;
}

/** Create the context on a user gesture. Safe to call often. */
export function initAudio() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    noise = noiseBuffer(ctx);
    startAmbient();
  }
  if (ctx.state === "suspended") void ctx.resume();
}

export function setMuted(m: boolean) {
  muted = m;
  if (ctx && master) master.gain.setTargetAtTime(m ? 0 : 0.9, now(), 0.15);
}

function startAmbient() {
  const c = ctx!;
  ambient = c.createGain();
  ambient.gain.value = 0;
  ambient.connect(master!);
  ambient.gain.setTargetAtTime(1, now() + 0.3, 1.2); // fade in

  // rain bed
  const rain = noiseSource(true);
  const lp = c.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 1400;
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 300;
  const rg = c.createGain();
  rg.gain.value = 0.035;
  rain.connect(hp).connect(lp).connect(rg).connect(ambient);
  rain.start();

  // room tone: a low, slightly beating hum
  for (const f of [55, 55.7]) {
    const o = c.createOscillator();
    o.frequency.value = f;
    const g = c.createGain();
    g.gain.value = 0.006;
    o.connect(g).connect(ambient);
    o.start();
  }

  // occasional droplets on the window
  const drop = () => {
    if (!ctx) return;
    const s = noiseSource();
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2500 + Math.random() * 3000;
    bp.Q.value = 8;
    const g = c.createGain();
    s.connect(bp).connect(g).connect(ambient!);
    env(g, 0.05 + Math.random() * 0.05, 0.002, 0.05);
    s.start();
    s.stop(now() + 0.1);
    setTimeout(drop, 120 + Math.random() * 700);
  };
  drop();
}

/** Room sounds (keyboard) get quieter while you're "inside" the monitor. */
let roomLevel = 1;
export function setRoomLevel(level: number) {
  roomLevel = level;
}

export function keyClick() {
  if (!ctx || muted || ctx.state !== "running") return;
  const s = noiseSource();
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 2800 + Math.random() * 1600;
  bp.Q.value = 3;
  const g = ctx.createGain();
  s.connect(bp).connect(g).connect(master!);
  env(g, 0.07 * roomLevel * (0.6 + Math.random() * 0.4), 0.001, 0.035);
  s.start();
  s.stop(now() + 0.06);
}

export function whoosh(duration: number, reverse = false) {
  if (!ctx || muted) return;
  const s = noiseSource(true);
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.Q.value = 1.2;
  const [a, b] = reverse ? [1800, 250] : [250, 1800];
  const t = now();
  bp.frequency.setValueAtTime(a, t);
  bp.frequency.exponentialRampToValueAtTime(b, t + duration * 0.7);
  bp.frequency.exponentialRampToValueAtTime(a * 0.8, t + duration);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.16, t + duration * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  s.connect(bp).connect(g).connect(master!);
  s.start(t);
  s.stop(t + duration + 0.05);
}

export function crtOn() {
  if (!ctx || muted) return;
  const t = now();
  // thump
  const o = ctx.createOscillator();
  o.frequency.setValueAtTime(90, t);
  o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
  const og = ctx.createGain();
  o.connect(og).connect(master!);
  env(og, 0.25, 0.005, 0.3, t);
  o.start(t);
  o.stop(t + 0.4);
  // static
  const s = noiseSource();
  const sg = ctx.createGain();
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 1500;
  s.connect(hp).connect(sg).connect(master!);
  env(sg, 0.09, 0.01, 0.35, t);
  s.start(t);
  s.stop(t + 0.5);
  // the whine
  const w = ctx.createOscillator();
  w.frequency.value = 7800;
  const wg = ctx.createGain();
  w.connect(wg).connect(master!);
  env(wg, 0.012, 0.05, 1.2, t);
  w.start(t);
  w.stop(t + 1.4);
}

function blip(f0: number, f1: number, dur = 0.06, gain = 0.06, type: OscillatorType = "sine") {
  if (!ctx || muted) return;
  const t = now();
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain();
  o.connect(g).connect(master!);
  env(g, gain, 0.004, dur, t);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export const ui = {
  select: () => blip(1400, 1200, 0.03, 0.035),
  open: () => blip(520, 880, 0.08, 0.05, "triangle"),
  close: () => blip(760, 420, 0.08, 0.045, "triangle"),
};

export function chime() {
  if (!ctx || muted) return;
  [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
    const t = now() + i * 0.09;
    const o = ctx!.createOscillator();
    o.type = "triangle";
    o.frequency.value = f;
    const g = ctx!.createGain();
    o.connect(g).connect(master!);
    env(g, 0.07, 0.005, 0.5, t);
    o.start(t);
    o.stop(t + 0.6);
  });
}
