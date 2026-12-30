import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { rankOf, rankText, suitOf, type Card } from '../../shared/cards.ts';
import { SUIT_PATHS } from '../suits.ts';

const WIDTH = 256;
const HEIGHT = 358;
export const CARD_RATIO = HEIGHT / WIDTH;

const plane = new PlaneGeometry(1, CARD_RATIO);
const glowPlane = new PlaneGeometry(1.14, CARD_RATIO + 0.14);
const faces = new Map<Card, MeshBasicMaterial>();
let backMaterial: MeshStandardMaterial | undefined;
let glowMaterial: MeshBasicMaterial | undefined;

function paint(draw: (context: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  context.beginPath();
  context.roundRect(0, 0, WIDTH, HEIGHT, 26);
  context.clip();
  draw(context);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const cardMaterial = (texture: CanvasTexture) =>
  new MeshStandardMaterial({ map: texture, alphaTest: 0.5, roughness: 0.55 });

function faceMaterial(card: Card): MeshBasicMaterial {
  const cached = faces.get(card);
  if (cached) return cached;
  const suit = suitOf(card);
  const material = new MeshBasicMaterial({
    alphaTest: 0.5,
    toneMapped: false,
    map: paint((context) => {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = suit === 'h' || suit === 'd' ? '#cf2233' : '#1a1420';
      context.font = "800 150px 'Bricolage Grotesque Variable', sans-serif";
      context.textBaseline = 'top';
      context.letterSpacing = '-8px';
      context.fillText(rankText(rankOf(card)), 20, 14);
      context.translate(84, 176);
      context.scale(6.8, 6.8);
      context.fill(new Path2D(SUIT_PATHS[suit]));
    }),
  });
  faces.set(card, material);
  return material;
}

function getBackMaterial(): MeshStandardMaterial {
  backMaterial ??= cardMaterial(
    paint((context) => {
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, WIDTH, HEIGHT);
      context.fillStyle = '#a3172a';
      context.beginPath();
      context.roundRect(16, 16, WIDTH - 32, HEIGHT - 32, 16);
      context.fill();
      context.fillStyle = '#e9b44a';
      for (let row = 0; row < 7; row++) {
        for (let column = 0; column < 5; column++) {
          context.save();
          context.translate(48 + column * 40, 59 + row * 40);
          context.rotate(Math.PI / 4);
          context.fillRect(-7, -7, 14, 14);
          context.restore();
        }
      }
    }),
  );
  return backMaterial;
}

export class CardMesh extends Group {
  private readonly front: Mesh;
  private readonly glow: Mesh;
  face: Card | null = null;

  constructor(width: number) {
    super();
    const back = new Mesh(plane, getBackMaterial());
    back.rotation.y = Math.PI;
    back.position.z = -0.004;
    this.front = new Mesh(plane, getBackMaterial());
    this.front.castShadow = true;
    back.castShadow = true;
    glowMaterial ??= new MeshBasicMaterial({ color: '#ffc53a' });
    this.glow = new Mesh(glowPlane, glowMaterial);
    this.glow.position.z = -0.012;
    this.glow.visible = false;
    this.add(back, this.front, this.glow);
    this.scale.setScalar(width);
  }

  showFace(card: Card): void {
    this.face = card;
    this.front.material = faceMaterial(card);
  }

  setHighlighted(highlighted: boolean): void {
    this.glow.visible = highlighted;
  }
}
