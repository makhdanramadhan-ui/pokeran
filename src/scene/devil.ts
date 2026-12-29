import {
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';

const SKIN_TINT = new Color('#ff4a3a');
const HORN = new MeshStandardMaterial({ color: '#ffe2b0', roughness: 0.45 });
const WING = new MeshStandardMaterial({ color: '#b3122a', roughness: 0.7, side: DoubleSide });
const TAIL = new MeshStandardMaterial({ color: '#d81e34', roughness: 0.6 });

const wingGeometry = new ShapeGeometry(
  new Shape()
    .moveTo(0, 0)
    .quadraticCurveTo(0.12, 0.3, 0.46, 0.34)
    .quadraticCurveTo(0.36, 0.2, 0.42, 0.06)
    .quadraticCurveTo(0.3, 0.12, 0.26, -0.04)
    .quadraticCurveTo(0.16, 0.05, 0, -0.1),
);
const hornGeometry = new ConeGeometry(0.045, 0.2, 10);
const tailGeometry = new TubeGeometry(
  new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(0.12, -0.06, -0.12),
    new Vector3(0.3, 0.02, -0.14),
    new Vector3(0.36, 0.22, -0.1),
  ]),
  16,
  0.018,
  6,
);
const tailTipGeometry = new ConeGeometry(0.055, 0.12, 4);

function part(geometry: BufferGeometry, material: Material, position: Vector3): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.copy(position);
  mesh.castShadow = true;
  return mesh;
}

export function dressAsDevil(character: Object3D): void {
  character.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const material = (mesh.material as MeshStandardMaterial).clone();
    material.color.copy(SKIN_TINT);
    mesh.material = material;
  });

  const head = character.getObjectByName('head');
  const torso = character.getObjectByName('torso');
  for (const side of [-1, 1]) {
    const horn = part(hornGeometry, HORN, new Vector3(side * 0.11, 0.33, 0.02));
    horn.rotation.z = side * -0.38;
    head?.add(horn);

    const wing = part(wingGeometry, WING, new Vector3(side * 0.05, 0.12, -0.12));
    wing.scale.x = side;
    wing.rotation.y = side * 0.25;
    torso?.add(wing);
  }
  const tail = new Group();
  tail.add(
    part(tailGeometry, TAIL, new Vector3()),
    part(tailTipGeometry, TAIL, new Vector3(0.36, 0.27, -0.1)),
  );
  tail.position.set(0, 0, -0.1);
  torso?.add(tail);
}
