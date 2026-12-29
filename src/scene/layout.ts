import type { PlayerView, TableView } from '../../shared/protocol.ts';
import { MAX_PLAYERS } from '../../shared/table.ts';

export interface TableShape {
  radiusX: number;
  radiusZ: number;
}

const PORTRAIT: TableShape = { radiusX: 2.3, radiusZ: 3.5 };
const LANDSCAPE: TableShape = { radiusX: 3.15, radiusZ: 2.25 };

const YOUR_ANGLE = Math.PI / 2;
const DEALER_ANGLE = -Math.PI / 2;
const SIDE_ARC = (150 * Math.PI) / 180;

const PORTRAIT_ASPECT_LIMIT = 1.2;

export const isPortrait = (aspect: number) => aspect < PORTRAIT_ASPECT_LIMIT;
export const shapeFor = (aspect: number) => (isPortrait(aspect) ? PORTRAIT : LANDSCAPE);

export function clockwiseFromYou(view: TableView): PlayerView[] {
  const yourSeat = view.players.find((player) => player.id === view.youId)?.seat ?? 0;
  const distance = (player: PlayerView) => (player.seat - yourSeat + MAX_PLAYERS) % MAX_PLAYERS;
  return view.players.toSorted((a, b) => distance(a) - distance(b));
}

export function seatAngles(count: number): number[] {
  const left = Math.ceil((count - 1) / 2);
  const right = count - 1 - left;
  const leftStep = SIDE_ARC / (left + 0.5);
  const rightStep = SIDE_ARC / (right + 0.5);
  return [
    YOUR_ANGLE,
    ...Array.from({ length: left }, (_, index) => YOUR_ANGLE + (index + 1) * leftStep),
    ...Array.from({ length: right }, (_, index) => YOUR_ANGLE - (right - index) * rightStep),
  ];
}

export function pointAt(shape: TableShape, angle: number, offset: number): { x: number; z: number } {
  return {
    x: Math.cos(angle) * (shape.radiusX + offset),
    z: Math.sin(angle) * (shape.radiusZ + offset),
  };
}

export const dealerPoint = (shape: TableShape, offset: number) =>
  pointAt(shape, DEALER_ANGLE, offset);
