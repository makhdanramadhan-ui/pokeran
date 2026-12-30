import { useSyncExternalStore } from 'react';
import type { EmoteId } from '../../shared/emotes.ts';

const SOUNDS = {
  deal: ['deal-1', 'deal-2', 'deal-3', 'deal-4'],
  place: ['place-1', 'place-2', 'place-3'],
  call: ['call-1', 'call-2', 'call-3'],
  raise: ['raise-1', 'raise-2'],
  fold: ['fold-1', 'fold-2'],
  blind: ['blind'],
  check: ['check'],
  shuffle: ['shuffle'],
  pot: ['pot'],
  turn: ['turn'],
  tick: ['tick'],
  allIn: ['allin'],
  bomb: ['bomb'],
  wrong: ['wrong'],
  allInLose: ['allin-lose'],
  allInWin: ['allin-win'],
  bankrupt: ['bust'],
  win: ['win'],
  champion: ['champion'],
  uiTap: ['ui-tap'],
  uiBack: ['ui-back'],
  uiChoose: ['ui-choose'],
  uiPlay: ['ui-play'],
  uiPopup: ['ui-popup'],
  uiToggle: ['ui-toggle'],
  uiError: ['ui-error'],
  uiWhoosh: ['ui-whoosh'],
} as const;

export type SoundName = keyof typeof SOUNDS;

export interface AudioSettings {
  music: boolean;
  effects: boolean;
}

const SETTINGS_KEY = 'pokeran:audio';
const TRACKS = ['music-1', 'music-2', 'music-3'];
const VOLUMES = {
  off: { music: 0.32, effects: 0.8 },
  connected: { music: 0.1, effects: 0.4 },
  speaking: { music: 0.03, effects: 0.06 },
} as const;
const MUSIC_VOLUME_DURING_EFFECT = 0.08;
const DUCK_SECONDS = 4;
const LOWER_SECONDS = 0.04;
const RESTORE_SECONDS = 0.35;

export type VoiceActivity = keyof typeof VOLUMES;

function loadSettings(): AudioSettings {
  const saved = localStorage.getItem(SETTINGS_KEY);
  return saved ? (JSON.parse(saved) as AudioSettings) : { music: true, effects: true };
}

class GameAudio {
  private settings = loadSettings();
  private readonly listeners = new Set<() => void>();
  private readonly buffers = new Map<string, Promise<AudioBuffer>>();
  private readonly music = new Audio();
  private context: AudioContext | null = null;
  private effectsGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private trackIndex = Math.floor(Math.random() * TRACKS.length);
  private voiceActivity: VoiceActivity = 'off';

  constructor() {
    this.music.preload = 'none';
    this.music.addEventListener('ended', () => this.nextTrack());
    for (const gesture of ['pointerdown', 'keydown']) {
      window.addEventListener(gesture, () => this.unlock());
    }
    document.addEventListener('visibilitychange', () => this.syncMusic());
  }

  readonly getSettings = (): AudioSettings => this.settings;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  update(change: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...change };
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    this.syncMusic();
    if (!this.settings.effects) window.speechSynthesis?.cancel();
    for (const listener of this.listeners) listener();
  }

  setVoiceActivity(activity: VoiceActivity): void {
    if (activity === this.voiceActivity) return;
    this.voiceActivity = activity;
    const isSpeaking = activity === 'speaking';
    if (isSpeaking) window.speechSynthesis?.cancel();
    const fadeSeconds = isSpeaking ? LOWER_SECONDS : RESTORE_SECONDS;
    this.fadeMusicTo(this.volumes.music, 0, fadeSeconds);
    if (this.context && this.effectsGain) {
      const { currentTime } = this.context;
      this.effectsGain.gain.setTargetAtTime(this.volumes.effects, currentTime, fadeSeconds);
    }
  }

  get volumes(): (typeof VOLUMES)[VoiceActivity] {
    return VOLUMES[this.voiceActivity];
  }

  getContext(): AudioContext {
    if (!this.context) {
      this.context = new AudioContext();
      this.effectsGain = this.context.createGain();
      this.effectsGain.gain.value = this.volumes.effects;
      this.effectsGain.connect(this.context.destination);
    }
    return this.context;
  }

  play(name: SoundName, { delayMs = 0, volume = 1 } = {}): void {
    if (document.hidden && name !== 'turn') return;
    const files = SOUNDS[name];
    this.playFile(files[Math.floor(Math.random() * files.length)] as string, delayMs, volume);
  }

  playOnGesture(name: SoundName): void {
    void this.getContext()
      .resume()
      .then(() => this.play(name));
  }

  playEmote(emote: EmoteId): void {
    if (!document.hidden) this.playFile(`emote-${emote}`, 0, 1);
  }

  private playFile(file: string, delayMs: number, volume: number): void {
    const { context, effectsGain } = this;
    if (!context || !effectsGain || context.state !== 'running' || !this.settings.effects) return;
    const startsAt = context.currentTime + delayMs / 1000;
    void this.load(file).then((buffer) => {
      const source = context.createBufferSource();
      const gain = context.createGain();
      gain.gain.value = volume;
      source.buffer = buffer;
      source.connect(gain).connect(effectsGain);
      source.start(Math.max(startsAt, context.currentTime));
    });
  }

  duckMusic(): void {
    this.fadeMusicTo(Math.min(MUSIC_VOLUME_DURING_EFFECT, this.volumes.music), 0);
    this.fadeMusicTo(this.volumes.music, DUCK_SECONDS);
  }

  private fadeMusicTo(volume: number, afterSeconds: number, fadeSeconds = 0.25): void {
    if (!this.context || !this.musicGain) return;
    const startsAt = this.context.currentTime + afterSeconds;
    if (afterSeconds === 0) this.musicGain.gain.cancelScheduledValues(startsAt);
    this.musicGain.gain.setTargetAtTime(volume, startsAt, fadeSeconds);
  }

  private unlock(): void {
    const isFirstUnlock = !this.musicGain;
    const context = this.getContext();
    if (context.state !== 'running') void context.resume();
    if (!isFirstUnlock) return;

    this.musicGain = context.createGain();
    this.musicGain.gain.value = this.volumes.music;
    context.createMediaElementSource(this.music).connect(this.musicGain).connect(context.destination);
    this.music.src = `/audio/${TRACKS[this.trackIndex]}.mp3`;
    this.syncMusic();
    for (const file of Object.values(SOUNDS).flat()) void this.load(file);
  }

  private load(file: string): Promise<AudioBuffer> {
    let buffer = this.buffers.get(file);
    if (!buffer) {
      buffer = fetch(`/audio/${file}.mp3`)
        .then((response) => response.arrayBuffer())
        .then((data) => this.getContext().decodeAudioData(data));
      buffer.catch(() => this.buffers.delete(file));
      this.buffers.set(file, buffer);
    }
    return buffer;
  }

  private nextTrack(): void {
    this.trackIndex = (this.trackIndex + 1) % TRACKS.length;
    this.music.src = `/audio/${TRACKS[this.trackIndex]}.mp3`;
    this.syncMusic();
  }

  private syncMusic(): void {
    if (!this.musicGain) return;
    if (this.settings.music && !document.hidden) void this.music.play().catch(() => undefined);
    else this.music.pause();
  }
}

export const gameAudio = new GameAudio();

export const useAudioSettings = () =>
  useSyncExternalStore(gameAudio.subscribe, gameAudio.getSettings);
