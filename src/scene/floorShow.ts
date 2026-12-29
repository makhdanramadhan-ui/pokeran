import {
  CanvasTexture,
  CircleGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  SRGBColorSpace,
} from 'three';

const RAYS = 14;
const FADE_MS = 350;

const SHOWS = {
  allIn: { colors: ['#8b2be2', '#ffc53a'], durationMs: 3_200, spin: 1.5, pulse: 90 },
  win: { colors: ['#ffc53a', '#1fae68'], durationMs: 3_600, spin: 1, pulse: 160 },
  bomb: { colors: ['#ff5a1f', '#ffc53a'], durationMs: 2_800, spin: 2.2, pulse: 60 },
  lose: { colors: ['#18244f', '#e01e37'], durationMs: 3_600, spin: -0.45, pulse: 240 },
} as const;

export type ShowName = keyof typeof SHOWS;

function rayTexture([first, second]: readonly [string, string]): CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  context.translate(size / 2, size / 2);
  for (let ray = 0; ray < RAYS * 2; ray++) {
    context.fillStyle = ray % 2 ? first : second;
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, size / 2, (ray * Math.PI) / RAYS, ((ray + 1) * Math.PI) / RAYS);
    context.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export class FloorShow {
  readonly root = new Group();
  private readonly rays = new Mesh(
    new CircleGeometry(11, 64),
    new MeshBasicMaterial({ transparent: true, depthWrite: false }),
  );
  private readonly glow = new PointLight('#ffffff', 0, 16, 1.4);
  private readonly textures = new Map<ShowName, CanvasTexture>();
  private active: { name: ShowName; startedAt: number } | null = null;

  constructor() {
    this.rays.rotation.x = -Math.PI / 2;
    this.rays.position.y = 0.012;
    this.rays.visible = false;
    this.glow.position.set(0, 4.5, 0);
    this.root.add(this.rays, this.glow);
  }

  start(name: ShowName): void {
    let texture = this.textures.get(name);
    if (!texture) {
      texture = rayTexture(SHOWS[name].colors);
      this.textures.set(name, texture);
    }
    this.rays.material.map = texture;
    this.rays.material.needsUpdate = true;
    this.rays.visible = true;
    this.glow.color.set(SHOWS[name].colors[0]);
    this.active = { name, startedAt: performance.now() };
  }

  tick(now: number): void {
    if (!this.active) return;
    const { durationMs, spin, pulse } = SHOWS[this.active.name];
    const elapsed = now - this.active.startedAt;
    if (elapsed >= durationMs) {
      this.active = null;
      this.rays.visible = false;
      this.glow.intensity = 0;
      return;
    }
    const fade = Math.min(1, elapsed / FADE_MS, (durationMs - elapsed) / FADE_MS);
    const beat = 0.75 + 0.25 * Math.sin(elapsed / pulse);
    this.rays.material.opacity = Math.max(0, fade * beat);
    this.rays.rotation.z = (elapsed / 1000) * spin;
    this.glow.intensity = fade * beat * 60;
  }
}
