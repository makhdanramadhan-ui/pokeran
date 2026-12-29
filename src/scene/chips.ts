import {
  CanvasTexture,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three';

const DENOMINATIONS = [
  { value: 500, color: '#6b2fa0' },
  { value: 100, color: '#22202a' },
  { value: 50, color: '#1d5fc4' },
  { value: 20, color: '#13804f' },
  { value: 10, color: '#c92a3a' },
  { value: 1, color: '#e8862c' },
];
const CHIP_HEIGHT = 0.045;
const CHIP_RADIUS = 0.135;
const CHIPS_PER_COLUMN = 6;
const MAX_CHIPS = 24;

const geometry = new CylinderGeometry(CHIP_RADIUS, CHIP_RADIUS, CHIP_HEIGHT, 20);
const materials = new Map<string, MeshStandardMaterial[]>();

function chipTexture(color: string, isEdge: boolean): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = isEdge ? 256 : 128;
  canvas.height = isEdge ? 16 : 128;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  context.fillStyle = color;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#fff6e6';
  if (isEdge) {
    for (let index = 0; index < 8; index++) context.fillRect(index * 32, 0, 14, 16);
  } else {
    context.translate(64, 64);
    for (let index = 0; index < 8; index++) {
      context.rotate(Math.PI / 4);
      context.fillRect(-9, 44, 18, 20);
    }
    context.lineWidth = 4;
    context.strokeStyle = '#fff6e6';
    context.beginPath();
    context.arc(0, 0, 32, 0, Math.PI * 2);
    context.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function materialsFor(color: string): MeshStandardMaterial[] {
  const cached = materials.get(color);
  if (cached) return cached;
  const edge = new MeshStandardMaterial({ map: chipTexture(color, true), roughness: 0.4 });
  const face = new MeshStandardMaterial({ map: chipTexture(color, false), roughness: 0.4 });
  const created = [edge, face, face];
  materials.set(color, created);
  return created;
}

export function createChipStack(amount: number): Group {
  const colors: string[] = [];
  let remaining = amount;
  for (const { value, color } of DENOMINATIONS) {
    while (remaining >= value && colors.length < MAX_CHIPS) {
      colors.push(color);
      remaining -= value;
    }
  }
  const columns = Math.ceil(colors.length / CHIPS_PER_COLUMN);
  const stack = new Group();
  colors.forEach((color, index) => {
    const column = Math.floor(index / CHIPS_PER_COLUMN);
    const chip = new Mesh(geometry, materialsFor(color));
    chip.position.set(
      (column - (columns - 1) / 2) * CHIP_RADIUS * 2.1,
      ((index % CHIPS_PER_COLUMN) + 0.5) * CHIP_HEIGHT,
      (column % 2) * 0.08,
    );
    chip.rotation.y = index * 1.7;
    chip.castShadow = true;
    stack.add(chip);
  });
  return stack;
}
