import { Track } from '../types';

class VinylAudioEngine {
  private ctx: AudioContext | null = null;
  private crackleGain: GainNode | null = null;
  private crackleSource: AudioBufferSourceNode | null = null;
  private htmlAudio: HTMLAudioElement | null = null;

  private isPlaying = false;
  private currentTrack: Track | null = null;
  private volume = 0.75;
  private crackleEnabled = true;

  private ensureCrackle(): void {
    if (!this.crackleEnabled) return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (!this.crackleGain) {
        this.crackleGain = this.ctx.createGain();
        this.crackleGain.gain.value = 0;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 3200;
        filter.Q.value = 0.7;
        this.crackleGain.connect(filter);
        filter.connect(this.ctx.destination);
      }
      if (!this.crackleSource) {
        const length = this.ctx.sampleRate * 3;
        const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          let sample = (Math.random() * 2 - 1) * 0.05;
          const r = Math.random();
          if (r > 0.9989) sample += (Math.random() * 2 - 1) * 0.75;
          data[i] = sample;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        src.connect(this.crackleGain);
        src.start();
        this.crackleSource = src;
      }
      const now = this.ctx.currentTime;
      this.crackleGain.gain.cancelScheduledValues(now);
      this.crackleGain.gain.setTargetAtTime(
        this.isPlaying && this.crackleEnabled ? 0.04 * this.volume : 0,
        now,
        0.15
      );
    } catch {
      // Ignore if AudioContext unavailable
    }
  }

  setVolume(val: number): void {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.htmlAudio) {
      this.htmlAudio.volume = this.volume;
    }
    if (this.crackleGain && this.ctx) {
      this.crackleGain.gain.setTargetAtTime(
        this.isPlaying && this.crackleEnabled ? 0.04 * this.volume : 0,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  setCrackle(enabled: boolean): void {
    this.crackleEnabled = enabled;
    if (this.crackleGain && this.ctx) {
      this.crackleGain.gain.setTargetAtTime(
        enabled && this.isPlaying ? 0.04 * this.volume : 0,
        this.ctx.currentTime,
        0.1
      );
    }
  }

  getCurrentTime(): number | null {
    if (this.currentTrack?.source === 'local' && this.htmlAudio) {
      return this.htmlAudio.currentTime;
    }
    return null;
  }

  getDuration(): number | null {
    if (
      this.currentTrack?.source === 'local' &&
      this.htmlAudio &&
      Number.isFinite(this.htmlAudio.duration)
    ) {
      return this.htmlAudio.duration;
    }
    return null;
  }

  seek(seconds: number): void {
    if (this.currentTrack?.source === 'local' && this.htmlAudio) {
      const dur = Number.isFinite(this.htmlAudio.duration) ? this.htmlAudio.duration : seconds;
      this.htmlAudio.currentTime = Math.max(0, Math.min(seconds, dur));
    }
  }

  play(track: Track, startTime = 0, onEnded?: () => void): void {
    this.stop();
    this.currentTrack = track;
    this.isPlaying = true;

    if (track.source !== 'local' || !track.audioUrl) {
      // External Spotify / YouTube Music tracks play via their official embed players
      return;
    }

    const audio = new Audio(track.audioUrl);
    audio.volume = this.volume;
    audio.currentTime = Math.max(0, startTime);
    audio.onended = () => {
      if (onEnded) onEnded();
    };
    void audio.play().catch(() => {
      // Autoplay blocked until user interaction
    });
    this.htmlAudio = audio;
    this.ensureCrackle();
  }

  pause(): void {
    this.isPlaying = false;
    if (this.htmlAudio) {
      this.htmlAudio.pause();
    }
    if (this.crackleGain && this.ctx) {
      this.crackleGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    }
  }

  stop(): void {
    this.pause();
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.src = '';
      this.htmlAudio = null;
    }
    this.currentTrack = null;
  }
}

export const vinylAudioEngine = new VinylAudioEngine();
