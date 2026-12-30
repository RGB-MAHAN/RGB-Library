/**
 * Client-side Web Audio API synthesizer producing warm, calm, speaker-distinct studio
 * soundscapes so RGB Library plays real audio offline with zero copyrighted files.
 *
 * Purely manages audio output gain, speaker timbre, and gentle fade-outs.
 * Playback clock & resume persistence live inside the single-source-of-truth player hook.
 */

const SPEAKER_BASE_HZ: Record<string, number[]> = {
  'per-001': [196.0, 246.94, 293.66], // G3 - warm amber triad
  'per-002': [220.0, 261.63, 329.63], // A3 - calm mint minor
  'per-003': [174.61, 220.0, 261.63], // F3 - mellow crimson-warm
  'per-004': [246.94, 293.66, 369.99], // B3 - crisp azure open fifth
  'per-005': [164.81, 207.65, 246.94], // E3 - grounded studio drone
  'per-006': [233.08, 293.66, 349.23], // Bb3 - airy hall resonance
  'per-007': [207.65, 261.63, 311.13], // Ab3 - nocturnal folio
  'per-008': [261.63, 311.13, 392.0], // C4 - gentle glass pad
  'per-009': [185.0, 220.0, 277.18], // F#3 - quiet radio bed
  'per-010': [220.0, 277.18, 329.63], // A3 major - bright horizon
};

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeOscs: OscillatorNode[] = [];
  private activeGains: GainNode[] = [];
  private pulseTimer: number | null = null;
  private currentSpeakerId: string | null = null;
  private volume = 0.7;
  private fadeMultiplier = 1;
  private playing = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Autoplay restriction handled gracefully
      });
    }
    return this.ctx;
  }

  private clearVoices() {
    this.activeOscs.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // Ignore already stopped oscillators
      }
    });
    this.activeGains.forEach((g) => {
      try {
        g.disconnect();
      } catch {
        // Ignore
      }
    });
    this.activeOscs = [];
    this.activeGains = [];
  }

  private startChordForSpeaker(speakerId: string, speed: number) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    this.clearVoices();
    const notes = SPEAKER_BASE_HZ[speakerId] ?? SPEAKER_BASE_HZ['per-001'];
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const voiceGain = ctx.createGain();

      osc.type = idx === 0 ? 'sine' : 'triangle';
      const pitchNudge = Math.max(0.85, Math.min(1.2, 0.94 + speed * 0.06));
      osc.frequency.setValueAtTime(freq * pitchNudge, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(idx === 0 ? 480 : 900, now);

      voiceGain.gain.setValueAtTime(0.001, now);
      const targetVoice = idx === 0 ? 0.09 : idx === 1 ? 0.045 : 0.025;
      voiceGain.gain.exponentialRampToValueAtTime(targetVoice, now + 0.45);

      osc.connect(filter);
      filter.connect(voiceGain);
      voiceGain.connect(this.masterGain!);
      osc.start(now);

      this.activeOscs.push(osc);
      this.activeGains.push(voiceGain);
    });

    this.currentSpeakerId = speakerId;
  }

  private triggerSoftCadencePulse(speakerId: string, speed: number) {
    if (!this.ctx || !this.masterGain || !this.playing) return;
    const now = this.ctx.currentTime;
    const notes = SPEAKER_BASE_HZ[speakerId] ?? SPEAKER_BASE_HZ['per-002'];
    const noteFreq = notes[Math.floor(Math.random() * notes.length)] * 2;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(noteFreq * Math.max(0.9, Math.min(1.15, 0.96 + speed * 0.04)), now);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.035, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.25);
  }

  private updateMasterGain() {
    if (!this.ctx || !this.masterGain) return;
    const target = this.playing ? Math.max(0, Math.min(1, this.volume * this.fadeMultiplier)) * 0.75 : 0;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  play(speakerId: string, speed = 1) {
    this.playing = true;
    this.fadeMultiplier = 1;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.currentSpeakerId !== speakerId || this.activeOscs.length === 0) {
      this.startChordForSpeaker(speakerId, speed);
    }
    this.updateMasterGain();

    if (this.pulseTimer === null) {
      this.pulseTimer = window.setInterval(() => {
        if (this.playing && this.currentSpeakerId) {
          this.triggerSoftCadencePulse(this.currentSpeakerId, speed);
        }
      }, 2400);
    }
  }

  updateSpeaker(speakerId: string, speed = 1) {
    if (!this.playing) {
      this.currentSpeakerId = speakerId;
      return;
    }
    if (this.currentSpeakerId !== speakerId) {
      this.startChordForSpeaker(speakerId, speed);
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    this.updateMasterGain();
  }

  setFadeMultiplier(mult: number) {
    this.fadeMultiplier = Math.max(0, Math.min(1, mult));
    this.updateMasterGain();
  }

  pause() {
    this.playing = false;
    this.updateMasterGain();
    if (this.pulseTimer !== null) {
      window.clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
  }

  dispose() {
    this.pause();
    this.clearVoices();
    if (this.ctx) {
      this.ctx.close().catch(() => {
        // Ignore
      });
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const studioAudioEngine = new StudioAudioEngine();
