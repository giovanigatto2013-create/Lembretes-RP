import type { AlertSoundType } from '../types';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Reproduz um som claro e agradável para alertas em primeiro plano
 * usando Web Audio API (funciona offline, no navegador e no Electron).
 */
export function playAlertSound(type: AlertSoundType = 'chime', volume = 0.85): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const safeVol = Math.max(0.05, Math.min(1, volume)) * 0.22;
  const now = ctx.currentTime;

  const playTone = (freq: number, start: number, duration: number, wave: OscillatorType, gainPeak = safeVol) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now + start);
    gain.gain.setValueAtTime(0.0001, now + start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + start);
    osc.stop(now + start + duration + 0.03);
  };

  if (type === 'bell') {
    playTone(880, 0, 0.55, 'sine', safeVol);
    playTone(1760, 0, 0.35, 'triangle', safeVol * 0.35);
    playTone(880, 0.42, 0.7, 'sine', safeVol * 0.85);
    return;
  }

  if (type === 'pulse') {
    playTone(620, 0, 0.16, 'triangle', safeVol);
    playTone(620, 0.22, 0.16, 'triangle', safeVol);
    playTone(880, 0.44, 0.36, 'sine', safeVol);
    return;
  }

  // chime (padrão suave estilo Windows 11)
  playTone(587.33, 0, 0.28, 'sine', safeVol);
  playTone(783.99, 0.14, 0.32, 'sine', safeVol);
  playTone(1046.5, 0.28, 0.55, 'sine', safeVol * 0.9);
}
