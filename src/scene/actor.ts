import { AnimationMixer, Group, LoopOnce, LoopRepeat, type AnimationAction, type Object3D } from 'three';
import type { CardMesh } from './cards.ts';
import { CHEER_CLIP, createCharacter, loadClips, SLUMP_CLIP, type ClipName } from './models.ts';
import { buildStool } from './room.ts';

const CHARACTER_SCALE = 2.35;
const SEAT_HEIGHT = 0.68;
const SIT_DROP = 0.15 * CHARACTER_SCALE;
const FADE_SECONDS = 0.18;
const LOWER_BODY = /^(root|leg-)/;

export type Gesture = Exclude<ClipName, 'idle' | 'sit'> | 'cheer' | 'slump';

export class Actor {
  readonly root = new Group();
  readonly cards: CardMesh[] = [];
  chips: Object3D | null = null;
  bet = 0;
  private readonly body = new Group();
  private readonly gestures = new Map<Gesture, AnimationAction>();
  private mixer: AnimationMixer | null = null;
  private idle: AnimationAction | null = null;
  private current: AnimationAction | null = null;
  private bounceUntil = 0;

  constructor(model: string, isSeated: boolean, dress?: (character: Object3D) => void) {
    this.root.add(this.body);
    if (isSeated) {
      const stool = buildStool();
      stool.position.y = SEAT_HEIGHT;
      this.root.add(stool);
    }
    void this.load(model, isSeated, dress);
  }

  private async load(
    model: string,
    isSeated: boolean,
    dress?: (character: Object3D) => void,
  ): Promise<void> {
    const [character, clips] = await Promise.all([createCharacter(model), loadClips()]);
    dress?.(character);
    character.scale.setScalar(CHARACTER_SCALE);
    if (isSeated) character.position.y = SEAT_HEIGHT + SIT_DROP - 0.33;
    this.body.add(character);

    const mixer = new AnimationMixer(character);
    this.mixer = mixer;
    const sit = clips.get('sit')?.clone();
    if (sit && isSeated) {
      sit.tracks = sit.tracks.filter(({ name }) => LOWER_BODY.test(name));
      mixer.clipAction(sit).play();
    }
    const idle = clips.get('idle');
    if (idle) {
      this.idle = mixer.clipAction(idle).play();
      this.idle.time = Math.random() * idle.duration;
    }
    const upperBody = ['die', 'pick-up', 'emote-yes', 'emote-no', 'interact-right', 'interact-left'] as const;
    for (const name of upperBody) {
      const clip = clips.get(name)?.clone();
      if (!clip) continue;
      clip.tracks = clip.tracks.filter((track) => !LOWER_BODY.test(track.name));
      this.gestures.set(name, mixer.clipAction(clip));
    }
    this.gestures.set('cheer', mixer.clipAction(CHEER_CLIP));
    this.gestures.set('slump', mixer.clipAction(SLUMP_CLIP));
    mixer.addEventListener('finished', () => this.rest());
  }

  perform(gesture: Gesture, repetitions = 1): void {
    const action = this.gestures.get(gesture);
    if (!action) return;
    this.current?.fadeOut(FADE_SECONDS);
    this.idle?.fadeOut(FADE_SECONDS);
    action.reset().setLoop(repetitions > 1 ? LoopRepeat : LoopOnce, repetitions);
    action.clampWhenFinished = true;
    action.fadeIn(FADE_SECONDS).play();
    this.current = action;
  }

  bounce(durationMs: number): void {
    this.bounceUntil = performance.now() + durationMs;
  }

  tick(now: number, deltaSeconds: number): void {
    this.mixer?.update(deltaSeconds);
    const isBouncing = now < this.bounceUntil;
    this.body.position.y = isBouncing ? Math.abs(Math.sin(now / 95)) * 0.28 : 0;
  }

  private rest(): void {
    this.current?.fadeOut(FADE_SECONDS * 2);
    this.current = null;
    this.idle?.reset().fadeIn(FADE_SECONDS * 2).play();
  }
}
