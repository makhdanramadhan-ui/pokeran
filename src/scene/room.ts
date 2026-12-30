import {
  BackSide,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  EllipseCurve,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
  type Curve,
  CatmullRomCurve3,
} from 'three';
import type { TableShape } from './layout.ts';
import { createProp } from './models.ts';

export const TABLE_HEIGHT = 1;

function canvasTexture(
  width: number,
  height: number,
  draw: (context: CanvasRenderingContext2D) => void,
): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D is unavailable');
  draw(context);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function feltTexture(shape: TableShape): CanvasTexture {
  const height = 1024;
  const width = Math.round((height * shape.radiusX) / shape.radiusZ);
  return canvasTexture(width, height, (context) => {
    const glow = context.createRadialGradient(
      width / 2, height / 2, 0,
      width / 2, height / 2, Math.max(width, height) / 2,
    );
    glow.addColorStop(0, '#1c9163');
    glow.addColorStop(0.65, '#0f6f49');
    glow.addColorStop(1, '#0a4c33');
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
    for (let index = 0; index < 26_000; index++) {
      context.fillStyle = index % 2 ? 'rgb(255 255 255 / 0.035)' : 'rgb(0 0 0 / 0.06)';
      context.fillRect(Math.random() * width, Math.random() * height, 2, 2);
    }
    context.strokeStyle = 'rgb(255 214 120 / 0.75)';
    context.lineWidth = 6;
    context.beginPath();
    context.ellipse(width / 2, height / 2, width * 0.335, height * 0.315, 0, 0, Math.PI * 2);
    context.stroke();
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(width / 2, height / 2, width * 0.35, height * 0.33, 0, 0, Math.PI * 2);
    context.stroke();
    const hasRoomForLogo = shape.radiusZ > shape.radiusX;
    if (!hasRoomForLogo) return;
    context.fillStyle = 'rgb(255 214 120 / 0.5)';
    context.textAlign = 'center';
    context.font = `800 ${Math.min(62, width * 0.072)}px 'Bricolage Grotesque Variable', sans-serif`;
    context.fillText('Pokeran Yuk!', width / 2, height * 0.165);
  });
}

function ellipseLoop(radiusX: number, radiusZ: number, y: number): Curve<Vector3> {
  const points = new EllipseCurve(0, 0, radiusX, radiusZ)
    .getPoints(64)
    .slice(0, -1)
    .map(({ x, y: z }) => new Vector3(x, y, z));
  return new CatmullRomCurve3(points, true);
}

export function buildTable(shape: TableShape): Group {
  const { radiusX, radiusZ } = shape;
  const table = new Group();

  const felt = new Mesh(
    new CircleGeometry(1, 72),
    new MeshStandardMaterial({ map: feltTexture(shape), roughness: 0.95 }),
  );
  felt.rotation.x = -Math.PI / 2;
  felt.scale.set(radiusX, radiusZ, 1);
  felt.position.y = TABLE_HEIGHT;
  felt.receiveShadow = true;

  const leather = new Mesh(
    new TubeGeometry(ellipseLoop(radiusX + 0.08, radiusZ + 0.08, TABLE_HEIGHT + 0.02), 128, 0.2, 14, true),
    new MeshStandardMaterial({ color: '#4a1a12', roughness: 0.38 }),
  );
  leather.castShadow = true;
  leather.receiveShadow = true;

  const gold = new MeshStandardMaterial({ color: '#e5ad45', metalness: 0.75, roughness: 0.28 });
  const innerTrim = new Mesh(
    new TubeGeometry(ellipseLoop(radiusX - 0.13, radiusZ - 0.13, TABLE_HEIGHT + 0.03), 128, 0.028, 8, true),
    gold,
  );
  const outerTrim = new Mesh(
    new TubeGeometry(ellipseLoop(radiusX + 0.25, radiusZ + 0.25, TABLE_HEIGHT - 0.1), 128, 0.05, 8, true),
    gold,
  );

  const wood = new MeshStandardMaterial({ color: '#6d3418', roughness: 0.5 });
  const skirt = new Mesh(new CylinderGeometry(1, 0.86, 0.34, 72, 1, true), wood);
  skirt.scale.set(radiusX + 0.24, 1, radiusZ + 0.24);
  skirt.position.y = TABLE_HEIGHT - 0.27;
  const pedestal = new Mesh(new CylinderGeometry(0.42, 0.62, 0.75, 40), wood);
  pedestal.scale.set(radiusX, 1, radiusZ);
  pedestal.position.y = 0.37;
  pedestal.castShadow = true;

  table.add(felt, leather, innerTrim, outerTrim, skirt, pedestal);
  return table;
}

function wallTexture(): CanvasTexture {
  const texture = canvasTexture(256, 512, (context) => {
    context.fillStyle = '#3d0f1d';
    context.fillRect(0, 0, 256, 512);
    context.fillStyle = '#4d1626';
    for (let stripe = 0; stripe < 4; stripe++) context.fillRect(stripe * 64, 0, 30, 512);
    context.fillStyle = '#5a2b17';
    context.fillRect(0, 350, 256, 162);
    context.fillStyle = '#e0a540';
    context.fillRect(0, 340, 256, 10);
    context.strokeStyle = '#7b4124';
    context.lineWidth = 8;
    context.strokeRect(24, 376, 208, 110);
  });
  texture.wrapS = RepeatWrapping;
  texture.repeat.set(12, 1);
  return texture;
}

interface PropPlacement {
  model: string;
  x: number;
  z: number;
  scale: number;
  turn?: number;
}

const PROPS: PropPlacement[] = [
  ...[-5.4, -4.1, -2.8, 2.8, 4.1, 5.4].map((x) => ({
    model: 'gambling-machine', x, z: -6.1, scale: 2.5, turn: -Math.PI / 2,
  })),
  { model: 'prize-wheel', x: 0, z: -6.2, scale: 2.9 },
  { model: 'column', x: -1.6, z: -6.6, scale: 3.1 },
  { model: 'column', x: 1.6, z: -6.6, scale: 3.1 },
  { model: 'column', x: -7.2, z: -6.4, scale: 3.1 },
  { model: 'column', x: 7.2, z: -6.4, scale: 3.1 },
  ...[-3.4, -1.9, -0.4].flatMap((z) => [
    { model: 'gambling-machine', x: -7.4, z, scale: 2.5, turn: 0 },
    { model: 'gambling-machine', x: 7.4, z, scale: 2.5, turn: Math.PI },
  ]),
  { model: 'claw-machine', x: -7.2, z: 1.6, scale: 2.4, turn: Math.PI / 2 },
  { model: 'vending-machine', x: 7.3, z: 1.6, scale: 2.3, turn: -Math.PI / 2 },
];

export function buildRoom(): Group {
  const room = new Group();
  const floor = new Mesh(
    new PlaneGeometry(40, 40),
    new MeshStandardMaterial({ color: '#8f1426', roughness: 1 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;

  const wall = new Mesh(
    new PlaneGeometry(40, 5),
    new MeshStandardMaterial({ map: wallTexture(), roughness: 0.85 }),
  );
  wall.position.set(0, 2.5, -7.3);
  room.add(floor, wall);

  const bulbMaterial = new MeshBasicMaterial({ color: new Color('#ffd98a') });
  const bulb = new SphereGeometry(0.07, 10, 8);
  for (let index = -14; index <= 14; index++) {
    const light = new Mesh(bulb, bulbMaterial);
    light.position.set(index * 0.62, 3.35, -7.2);
    room.add(light);
  }

  for (const { model, x, z, scale, turn = 0 } of PROPS) {
    void createProp(model).then((prop) => {
      prop.position.set(x, 0, z);
      prop.scale.setScalar(scale);
      prop.rotation.y = turn;
      room.add(prop);
    });
  }
  return room;
}

export function buildStool(): Group {
  const stool = new Group();
  const leather = new MeshStandardMaterial({ color: '#8c1c2c', roughness: 0.45 });
  const metal = new MeshStandardMaterial({ color: '#caa05a', metalness: 0.7, roughness: 0.35 });
  const seat = new Mesh(new CylinderGeometry(0.36, 0.33, 0.14, 24), leather);
  seat.castShadow = true;
  const leg = new Mesh(new CylinderGeometry(0.06, 0.06, 1, 10), metal);
  leg.position.y = -0.5;
  const foot = new Mesh(new CylinderGeometry(0.3, 0.34, 0.05, 24), metal);
  foot.position.y = -0.62;
  stool.add(seat, leg, foot);
  return stool;
}

export function buildTurnBeam(): Mesh {
  const texture = canvasTexture(4, 256, (context) => {
    const gradient = context.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, 'rgb(255 214 120 / 0)');
    gradient.addColorStop(1, 'rgb(255 214 120 / 0.55)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 4, 256);
  });
  return new Mesh(
    new CylinderGeometry(0.28, 0.72, 2.6, 32, 1, true),
    new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, side: BackSide }),
  );
}
