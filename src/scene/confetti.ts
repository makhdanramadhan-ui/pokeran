import { Color, InstancedMesh, MeshBasicMaterial, DoubleSide, Object3D, PlaneGeometry, Vector3 } from 'three';

const PIECES = 160;
const LIFETIME_MS = 3_200;
const COLORS = ['#ffc53a', '#e23b4e', '#2fb574', '#4a8cff', '#ffffff', '#ff8f3d'];

export class Confetti {
  readonly mesh = new InstancedMesh(
    new PlaneGeometry(0.09, 0.14),
    new MeshBasicMaterial({ side: DoubleSide }),
    PIECES,
  );
  private readonly velocities = Array.from({ length: PIECES }, () => new Vector3());
  private readonly origin = new Vector3();
  private readonly dummy = new Object3D();
  private startedAt: number | null = null;

  constructor() {
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    for (let index = 0; index < PIECES; index++) {
      this.mesh.setColorAt(index, new Color(COLORS[index % COLORS.length]));
    }
  }

  burst(origin: Vector3): void {
    this.origin.copy(origin);
    for (const velocity of this.velocities) {
      const angle = Math.random() * Math.PI * 2;
      const spread = Math.random() * 1.7;
      velocity.set(Math.cos(angle) * spread, 3.2 + Math.random() * 2.6, Math.sin(angle) * spread);
    }
    this.startedAt = performance.now();
    this.mesh.visible = true;
  }

  tick(now: number): void {
    if (this.startedAt === null) return;
    const elapsed = now - this.startedAt;
    if (elapsed > LIFETIME_MS) {
      this.startedAt = null;
      this.mesh.visible = false;
      return;
    }
    const seconds = elapsed / 1000;
    const fade = Math.min(1, (LIFETIME_MS - elapsed) / 600);
    this.velocities.forEach((velocity, index) => {
      this.dummy.position.set(
        this.origin.x + velocity.x * seconds,
        Math.max(0.05, this.origin.y + velocity.y * seconds - 2.7 * seconds ** 2),
        this.origin.z + velocity.z * seconds,
      );
      this.dummy.rotation.set(seconds * 5 + index, seconds * 3 + index * 2, index);
      this.dummy.scale.setScalar(fade);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(index, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
