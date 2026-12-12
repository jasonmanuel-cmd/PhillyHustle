import { SoundTriggerEvent } from '../engine/types';
import { DEFAULT_SETTINGS, GameSettings } from '../engine/SaveManager';

/**
 * Procedural Web Audio synthesizer for Phil's Cheesesteaks & More.
 * Zero external audio assets required; cleanly handles headless/SSR environments.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private musicInterval: number | null = null;
  private musicStep = 0;

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    if (!this.settings.musicEnabled) {
      this.stopMusic();
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  public unlockAndStartMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.settings.musicEnabled && this.musicInterval === null) {
      this.startMusic();
    }
  }

  public startMusic(): void {
    if (typeof window === 'undefined' || !this.settings.musicEnabled) return;
    if (this.musicInterval !== null) return;

    // Warm diner lo-fi chord groove (C - Am - F - G progression)
    const bassNotes = [130.81, 130.81, 110.0, 110.0, 87.31, 87.31, 98.0, 123.47];
    const leadNotes = [261.63, 329.63, 293.66, 392.0, 349.23, 329.63, 293.66, 246.94];

    this.musicInterval = window.setInterval(() => {
      if (!this.settings.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const vol = this.settings.musicVolume * 0.08;
      if (vol <= 0.001) return;

      const idx = this.musicStep % bassNotes.length;
      this.playTone(bassNotes[idx], 0.34, 'triangle', vol);
      if (this.musicStep % 2 === 0) {
        this.playTone(leadNotes[idx], 0.22, 'sine', vol * 0.65);
      }
      this.musicStep++;
    }, 420);
  }

  public stopMusic(): void {
    if (this.musicInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  public play(type: SoundTriggerEvent['type']): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const v = this.settings.sfxVolume * 0.18;
    if (v <= 0.001) return;

    switch (type) {
      case 'customer_arrive':
        // Classic diner door chime
        this.playTone(880, 0.12, 'sine', v * 0.7);
        this.playTone(1174.66, 0.22, 'sine', v * 0.6, 0.08);
        break;
      case 'ticket_print':
        // Crisp thermal printer zip
        this.playNoise(0.09, v * 0.45, 2400);
        this.playTone(620, 0.06, 'square', v * 0.25, 0.03);
        break;
      case 'grill_drop':
        // Sizzle burst
        this.playNoise(0.28, v * 0.7, 3600);
        break;
      case 'fryer_drop':
        // Bubbling oil burst
        this.playNoise(0.24, v * 0.6, 1600);
        this.playTone(220, 0.1, 'sine', v * 0.3, 0.04);
        break;
      case 'food_ready':
        // Warm kitchen service bell
        this.playTone(1046.5, 0.15, 'sine', v * 0.85);
        this.playTone(1567.98, 0.24, 'triangle', v * 0.55, 0.06);
        break;
      case 'food_burn':
      case 'error':
        this.playTone(185, 0.16, 'sawtooth', v * 0.6);
        this.playTone(145, 0.22, 'sawtooth', v * 0.55, 0.09);
        break;
      case 'serve_success':
        this.playTone(523.25, 0.1, 'triangle', v * 0.75);
        this.playTone(659.25, 0.12, 'triangle', v * 0.75, 0.07);
        this.playTone(783.99, 0.18, 'triangle', v * 0.8, 0.14);
        break;
      case 'cash_register':
        // Cha-ching!
        this.playTone(1318.5, 0.08, 'square', v * 0.45);
        this.playTone(2093.0, 0.26, 'sine', v * 0.85, 0.06);
        break;
      case 'table_clean':
        this.playNoise(0.1, v * 0.35, 3000);
        this.playTone(698.46, 0.1, 'sine', v * 0.4, 0.04);
        break;
      case 'upgrade':
      case 'achievement':
        this.playTone(523.25, 0.12, 'triangle', v * 0.8);
        this.playTone(659.25, 0.12, 'triangle', v * 0.8, 0.09);
        this.playTone(783.99, 0.12, 'triangle', v * 0.8, 0.18);
        this.playTone(1046.5, 0.3, 'triangle', v * 0.9, 0.27);
        break;
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume), now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoise(durationSec: number, volume: number, filterHz: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const length = Math.max(1, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterHz;
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }
}

export const soundManager = new SoundManager();
