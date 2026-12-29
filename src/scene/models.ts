import {
  AnimationClip,
  MeshStandardMaterial,
  QuaternionKeyframeTrack,
  SRGBColorSpace,
  TextureLoader,
  type Mesh,
  type Object3D,
} from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const DEALER_MODEL = 'male-d';
export const PLAYER_MODELS = [
  'female-b',
  'male-a',
  'robot',
  'female-f',
  'male-g',
  'alien',
  'female-c',
  'male-e',
  'knight',
  'female-e',
];

export type ClipName =
  | 'idle'
  | 'sit'
  | 'die'
  | 'pick-up'
  | 'emote-yes'
  | 'emote-no'
  | 'interact-right'
  | 'interact-left';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const textures = new TextureLoader();
const models = new Map<string, Promise<Object3D>>();
let clips: Promise<Map<string, AnimationClip>> | undefined;

function paletteMaterial(file: string): MeshStandardMaterial {
  const map = textures.load(`/models/${file}`);
  map.flipY = false;
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map, roughness: 0.7 });
}

let characterMaterial: MeshStandardMaterial | undefined;
let propMaterial: MeshStandardMaterial | undefined;

async function load(file: string, material: MeshStandardMaterial): Promise<Object3D> {
  const { scene } = await loader.loadAsync(`/models/${file}.glb`);
  scene.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = material;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
  });
  return scene;
}

function cachedModel(file: string, material: MeshStandardMaterial): Promise<Object3D> {
  let model = models.get(file);
  if (!model) {
    model = load(file, material);
    models.set(file, model);
  }
  return model;
}

export async function createCharacter(name: string): Promise<Object3D> {
  characterMaterial ??= paletteMaterial('characters.png');
  return clone(await cachedModel(`character-${name}`, characterMaterial));
}

export async function createProp(name: string): Promise<Object3D> {
  propMaterial ??= paletteMaterial('arcade.png');
  return (await cachedModel(name, propMaterial)).clone();
}

export function loadClips(): Promise<Map<string, AnimationClip>> {
  clips ??= loader
    .loadAsync('/models/animations.glb')
    .then(({ animations }) => new Map(animations.map((clip) => [clip.name, clip])));
  return clips;
}

const turn = (axis: 'x' | 'z', degrees: number): number[] => {
  const half = (degrees * Math.PI) / 360;
  const amount = Math.sin(half);
  return [axis === 'x' ? amount : 0, 0, axis === 'z' ? amount : 0, Math.cos(half)];
};

const track = (node: string, times: number[], rotations: number[][]) =>
  new QuaternionKeyframeTrack(`${node}.quaternion`, times, rotations.flat());

export const CHEER_CLIP = new AnimationClip('cheer', -1, [
  track('arm-left', [0, 0.18, 0.36], [turn('z', 50), turn('z', 80), turn('z', 50)]),
  track('arm-right', [0, 0.18, 0.36], [turn('z', -50), turn('z', -80), turn('z', -50)]),
  track('torso', [0, 0.18, 0.36], [turn('x', -4), turn('x', -10), turn('x', -4)]),
  track('head', [0, 0.18, 0.36], [turn('x', -6), turn('x', -14), turn('x', -6)]),
]);

export const SLUMP_CLIP = new AnimationClip('slump', -1, [
  track('torso', [0, 0.9, 1.8], [turn('x', 24), turn('x', 30), turn('x', 24)]),
  track('head', [0, 0.9, 1.8], [turn('x', 26), turn('x', 34), turn('x', 26)]),
  track('arm-left', [0, 0.9, 1.8], [turn('z', -72), turn('z', -76), turn('z', -72)]),
  track('arm-right', [0, 0.9, 1.8], [turn('z', 72), turn('z', 76), turn('z', 72)]),
]);
