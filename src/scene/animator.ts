import { MathUtils, Quaternion, Vector3, type Object3D } from 'three';

interface Move {
  position?: Vector3;
  rotation?: Quaternion;
  scale?: number;
  lift?: number;
  duration: number;
  delay?: number;
  onDone?: () => void;
}

interface ActiveMove extends Move {
  startsAt: number;
  from: { position: Vector3; rotation: Quaternion; scale: number } | null;
}

export class Animator {
  private readonly moves = new Map<Object3D, ActiveMove>();
  private now = performance.now();

  move(object: Object3D, move: Move): void {
    this.moves.set(object, { ...move, startsAt: this.now + (move.delay ?? 0), from: null });
  }

  cancel(object: Object3D): void {
    this.moves.delete(object);
  }

  tick(now: number): void {
    this.now = now;
    for (const [object, move] of this.moves) {
      if (now < move.startsAt) continue;
      move.from ??= {
        position: object.position.clone(),
        rotation: object.quaternion.clone(),
        scale: object.scale.x,
      };
      object.visible = true;
      const progress = Math.min(1, (now - move.startsAt) / move.duration);
      const eased = 1 - (1 - progress) ** 3;
      if (move.position) {
        object.position.lerpVectors(move.from.position, move.position, eased);
        object.position.y += Math.sin(progress * Math.PI) * (move.lift ?? 0);
      }
      if (move.rotation) object.quaternion.slerpQuaternions(move.from.rotation, move.rotation, eased);
      if (move.scale !== undefined) {
        object.scale.setScalar(MathUtils.lerp(move.from.scale, move.scale, eased));
      }
      if (progress === 1) {
        this.moves.delete(object);
        move.onDone?.();
      }
    }
  }
}
