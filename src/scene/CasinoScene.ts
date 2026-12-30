import {
  ACESFilmicToneMapping,
  Color,
  Euler,
  Fog,
  Group,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Quaternion,
  Scene,
  SpotLight,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three';
import type { Card } from '../../shared/cards.ts';
import type { EmoteId } from '../../shared/emotes.ts';
import type { GameEvent } from '../../shared/gameEvents.ts';
import type {
  BantingPlayerView,
  BantingView,
  HonestyView,
  HoldemPlayerView,
  HonestyPlayerView,
  HoldemView,
  RoomView,
  SeatView,
} from '../../shared/protocol.ts';
import { highlightedCards } from '../highlights.ts';
import { DEAL_INTERVAL_MS } from '../timing.ts';
import { Actor, type Gesture } from './actor.ts';
import { Animator } from './animator.ts';
import { CARD_RATIO, CardMesh } from './cards.ts';
import { createChipStack } from './chips.ts';
import { Confetti } from './confetti.ts';
import { dressAsDevil } from './devil.ts';
import { FloorShow } from './floorShow.ts';
import {
  clockwiseFromYou,
  dealerPoint,
  isPortrait,
  pointAt,
  seatAngles,
  shapeFor,
  type TableShape,
} from './layout.ts';
import { DEALER_MODEL, PLAYER_MODELS } from './models.ts';
import { buildRoom, buildTable, buildTurnBeam, TABLE_HEIGHT } from './room.ts';

export interface Anchor {
  x: number;
  y: number;
}

export interface SceneLayout {
  seats: Anchor[];
  pot: Anchor;
  status: Anchor;
  question: Anchor;
  dealer: Anchor;
}

const BOARD_CARD_WIDTH = 0.76;
const BOARD_GAP = 0.07;
const BOARD_Z = 0.12;
const BOARD_LIFT = 0.16;
const HAND_CARD_WIDTH = 0.42;
const FAN_STEP = 0.07;
const MAX_FAN_WIDTH = 0.91;
const DECK_CARD_WIDTH = 0.7;
const CARDS_PER_DECK_LAYER = 4;
const FAN_DEAL_INTERVAL_MS = 32;
const PILE_REST_MS = 700;
const SURFACE = TABLE_HEIGHT + 0.012;
const SEAT_OFFSET = 0.72;
const HEAD_HEIGHT = 2.35;
const LABEL_HALF_WIDTH_PX = 38;
const LABEL_DROP_PX = 36;
const HEADER_HEIGHT_PX = 46;
const FRAME_INTERVAL_MS = 1000 / 45;
const SLOW_FRAME_MS = 50;
const SLOW_FRAMES_BEFORE_DOWNGRADE = 40;

const EMOTE_GESTURES: Record<EmoteId, { gesture: Gesture; repetitions: number; bounceMs?: number }> = {
  laugh: { gesture: 'cheer', repetitions: 6, bounceMs: 2_000 },
  weak: { gesture: 'emote-no', repetitions: 3 },
  scared: { gesture: 'cheer', repetitions: 4 },
  cry: { gesture: 'slump', repetitions: 1 },
  angry: { gesture: 'emote-no', repetitions: 3, bounceMs: 1_800 },
  bluff: { gesture: 'interact-right', repetitions: 2 },
  cool: { gesture: 'emote-yes', repetitions: 3 },
  hurry: { gesture: 'interact-left', repetitions: 3 },
  bored: { gesture: 'slump', repetitions: 1 },
  luck: { gesture: 'interact-right', repetitions: 2 },
  rich: { gesture: 'cheer', repetitions: 4, bounceMs: 1_000 },
  respect: { gesture: 'emote-yes', repetitions: 3 },
};

const FACE_DOWN = new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0));
const FACE_UP = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0));
const BOARD_POSE = new Quaternion().setFromEuler(new Euler(-Math.PI / 2 + 0.3, 0, 0));

export class CasinoScene {
  private readonly container: HTMLElement;
  private readonly onLayout: (layout: SceneLayout) => void;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.1, 60);
  private readonly fog = new Fog('#240a12', 13, 26);
  private readonly animator = new Animator();
  private readonly confetti = new Confetti();
  private readonly floorShow = new FloorShow();
  private readonly actors = new Map<string, Actor>();
  private readonly dealer = new Actor(DEALER_MODEL, false, dressAsDevil);
  private readonly lamp = new SpotLight('#ffe0ae', 135, 22, 0.72, 0.55, 1.7);
  private readonly beam = buildTurnBeam();
  private readonly boardCards: CardMesh[] = [];
  private readonly deckCards: CardMesh[] = [];
  private readonly resizeObserver: ResizeObserver;
  private table: Group | null = null;
  private shape: TableShape = shapeFor(1);
  private potStack: Object3D | null = null;
  private potAmount = 0;
  private view: RoomView | null = null;
  private frame = 0;
  private lastFrameAt = performance.now();
  private slowFrames = 0;
  private shakeUntil = 0;
  private readonly cameraHome = new Vector3();

  constructor(container: HTMLElement, onLayout: (layout: SceneLayout) => void) {
    this.container = container;
    this.onLayout = onLayout;
    this.renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    container.append(this.renderer.domElement);

    this.scene.background = new Color('#240a12');
    this.scene.fog = this.fog;
    this.addLights();
    this.beam.visible = false;
    this.scene.add(
      buildRoom(),
      this.floorShow.root,
      this.dealer.root,
      this.confetti.mesh,
      this.beam,
    );

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
    this.frame = requestAnimationFrame(this.render);
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.renderer.domElement.remove();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  update(view: RoomView): void {
    const previous = this.view;
    this.view = view;
    const orderBefore = previous && clockwiseFromYou<SeatView>(previous).map(({ id }) => id).join();
    const players = clockwiseFromYou<SeatView>(view);
    this.syncActors(players);
    if (orderBefore !== players.map(({ id }) => id).join()) this.arrange();

    switch (view.game) {
      case 'holdem':
        this.updateHoldem(view, previous?.game === 'holdem' ? previous : null);
        break;
      case 'banting':
        this.updateBanting(view, previous?.game === 'banting' ? previous : null);
        break;
      case 'honesty':
        this.updateHonesty(view, previous?.game === 'honesty' ? previous : null);
        break;
    }
    this.syncTurn(view, players);
  }

  private updateHoldem(view: HoldemView, previous: HoldemView | null): void {
    const players = clockwiseFromYou(view);
    const isTableEmpty = view.phase === 'lobby' || view.phase === 'waiting';
    if (previous?.handNumber !== view.handNumber || isTableEmpty) this.clearTable();
    players.forEach((player, index) => this.syncHand(player, index, players.length, view));
    players.forEach((player) => this.syncBet(player, view.phase === 'betting' ? player.bet : 0));
    this.syncBoard(view);
    this.syncPot(view);
    this.syncHighlights(view);
  }

  private updateBanting(view: BantingView, previous: BantingView | null): void {
    const isNewRound = previous?.roundNumber !== view.roundNumber;
    if (isNewRound || view.phase === 'lobby') this.clearTable();
    this.syncPile(view, isNewRound);
    const isRevealed = view.phase === 'champion';
    clockwiseFromYou(view).forEach((player, index) => this.syncFan(player, index, isRevealed));
  }

  private updateHonesty(view: HonestyView, previous: HonestyView | null): void {
    if (previous?.roundNumber !== view.roundNumber || view.phase === 'lobby') this.clearTable();
    this.syncDeck(view.phase === 'playing' ? view.deckCount : 0);
    clockwiseFromYou(view).forEach((player, index) => this.syncFan(player, index, false));
  }

  private syncDeck(count: number): void {
    const layers = Math.ceil(count / CARDS_PER_DECK_LAYER);
    for (const card of this.deckCards.splice(layers)) card.removeFromParent();
    while (this.deckCards.length < layers) {
      const card = this.spawnCard(DECK_CARD_WIDTH);
      card.position.copy(this.deckPosition).setY(SURFACE + this.deckCards.length * 0.016);
      card.visible = true;
      this.deckCards.push(card);
    }
  }

  private get deckPosition(): Vector3 {
    return new Vector3(0, SURFACE, BOARD_Z);
  }

  private passCard(event: Extract<GameEvent, { type: 'answer' }>): void {
    const { playerId, targetId, isCorrect } = event;
    const card = this.spawnCard(HAND_CARD_WIDTH * 1.9);
    if (isCorrect) {
      card.showFace(event.card);
      card.quaternion.copy(BOARD_POSE);
    }
    card.position.copy(
      isCorrect ? this.handCardPosition(this.angleOf(targetId), 0, 1) : this.deckPosition,
    );
    card.position.y += 0.35;
    this.animator.move(card, {
      position: this.handCardPosition(this.angleOf(playerId), 0, 1).setY(SURFACE + 0.3),
      lift: 1,
      duration: 900,
      delay: 250,
      onDone: () => card.removeFromParent(),
    });
  }

  react(event: GameEvent): void {
    switch (event.type) {
      case 'deal':
        this.dealer.perform('interact-right', Math.max(2, Math.ceil(event.cards / 5)));
        break;
      case 'board':
        this.dealer.perform('interact-left', 2);
        break;
      case 'move':
        this.reactToMove(event.playerId, event.move);
        break;
      case 'play':
        this.actors.get(event.playerId)?.perform('interact-right');
        break;
      case 'pass':
        this.actors.get(event.playerId)?.perform('emote-no', 2);
        break;
      case 'bomb':
        this.celebrate(event.playerId, 7, 2_000);
        this.floorShow.start('bomb');
        this.shakeUntil = performance.now() + 1_100;
        if (event.victimId) this.actors.get(event.victimId)?.perform('slump', 3);
        break;
      case 'win':
        for (const id of event.playerIds) this.celebrate(id, 3, 0);
        break;
      case 'allInWin':
        for (const id of event.playerIds) this.celebrate(id, 9, 2_800);
        this.floorShow.start('win');
        this.shakeUntil = performance.now() + 500;
        break;
      case 'question':
        this.actors.get(event.playerId)?.perform('interact-right');
        break;
      case 'answer':
        this.passCard(event);
        this.actors.get(event.playerId)?.perform(event.isCorrect ? 'cheer' : 'slump', event.isCorrect ? 4 : 1);
        this.actors.get(event.targetId)?.perform(event.isCorrect ? 'interact-right' : 'emote-no', 2);
        break;
      case 'set':
        this.celebrate(event.playerId, 9, 2_600);
        this.floorShow.start('win');
        break;
      case 'champion':
        for (const id of event.playerIds) this.celebrate(id, 16, 6_000);
        break;
      case 'allInLose':
        this.floorShow.start('lose');
        for (const id of event.playerIds) this.actors.get(id)?.perform('slump', 3);
        break;
      case 'bankrupt':
        for (const id of event.playerIds) this.actors.get(id)?.perform('slump', 3);
        break;
      case 'yourTurn':
        break;
    }
  }

  taunt(playerId: string, emote: EmoteId): void {
    const actor = this.actors.get(playerId);
    if (!actor) return;
    const { gesture, repetitions, bounceMs = 0 } = EMOTE_GESTURES[emote];
    actor.perform(gesture, repetitions);
    actor.bounce(bounceMs);
  }

  private addLights(): void {
    const { lamp } = this;
    lamp.position.set(0, 9, 2.2);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.bias = -0.0006;
    lamp.shadow.normalBias = 0.03;
    const front = new SpotLight('#ffd9c2', 42, 24, 0.7, 0.9, 1.6);
    front.position.set(0, 5, 9);
    const left = new PointLight('#ff7a3c', 26, 9, 1.8);
    left.position.set(-5, 2.6, -4.6);
    const right = new PointLight('#ff4d7d', 26, 9, 1.8);
    right.position.set(5, 2.6, -4.6);
    this.scene.add(new HemisphereLight('#ffe9d2', '#4a1522', 0.95), lamp, front, left, right);
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (width === 0 || height === 0) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;

    const shape = shapeFor(this.camera.aspect);
    if (shape !== this.shape || !this.table) {
      this.shape = shape;
      this.table?.traverse((node) => (node as Mesh).geometry?.dispose());
      this.table?.removeFromParent();
      this.table = buildTable(shape);
      this.scene.add(this.table);
    }
    this.arrange();
  }

  private arrange(): void {
    const { x, z } = dealerPoint(this.shape, 0.62);
    this.dealer.root.position.set(x, 0.42, z);

    const players = this.view ? clockwiseFromYou<SeatView>(this.view) : [];
    const angles = seatAngles(Math.max(1, players.length));
    players.forEach(({ id }, index) => {
      const actor = this.actors.get(id);
      const point = pointAt(this.shape, angles[index] as number, SEAT_OFFSET);
      actor?.root.position.set(point.x, 0, point.z);
      if (actor) actor.root.rotation.y = Math.atan2(-point.x, -point.z);
    });

    this.fitCamera(angles);
    this.publishLayout(angles);
    if (this.view && players.length > 0) this.snapTable(players, angles);
  }

  private snapTable(players: SeatView[], angles: number[]): void {
    players.forEach(({ id }, index) => {
      const actor = this.actors.get(id);
      actor?.cards.forEach((card, slot) => {
        this.animator.cancel(card);
        card.visible = true;
        card.position.copy(
          this.handCardPosition(angles[index] as number, slot, actor.cards.length),
        );
      });
      actor?.chips?.position.copy(this.betPosition(angles[index] as number));
    });
  }

  private fitCamera(angles: number[]): void {
    const pitch = isPortrait(this.camera.aspect) ? 1 : 0.8;
    const direction = new Vector3(0, Math.sin(pitch), Math.cos(pitch));
    const target = new Vector3(0, TABLE_HEIGHT, 0);
    const points = [
      ...angles.flatMap((angle, index) => {
        const { x, z } = pointAt(this.shape, angle, SEAT_OFFSET);
        const top = index === 0 ? 1.7 : HEAD_HEIGHT;
        return [new Vector3(x, top, z), new Vector3(x, 0.72, z)];
      }),
      new Vector3(0, 2.25, dealerPoint(this.shape, 0.62).z),
      new Vector3(-this.shape.radiusX - 0.3, TABLE_HEIGHT, 0),
      new Vector3(this.shape.radiusX + 0.3, TABLE_HEIGHT, 0),
    ];
    const limitX = 1 - (2 * LABEL_HALF_WIDTH_PX) / this.container.clientWidth;
    const limitTop = 1 - (2 * HEADER_HEIGHT_PX) / this.container.clientHeight;
    const limitBottom = 1 - (2 * LABEL_DROP_PX) / this.container.clientHeight;

    let distance = 12;
    for (let step = 0; step < 24; step++) {
      this.camera.position.copy(target).addScaledVector(direction, distance);
      this.camera.lookAt(target);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld();
      const projected = points.map((point) => point.clone().project(this.camera));
      const top = Math.max(...projected.map(({ y }) => y));
      const bottom = Math.min(...projected.map(({ y }) => y));
      const side = Math.max(...projected.map(({ x }) => Math.abs(x)));
      const middle = (limitTop - limitBottom) / 2;
      target.z -= ((top + bottom) / 2 - middle) * distance * 0.22;
      distance *= Math.max(side / limitX, (top - bottom) / (limitTop + limitBottom)) ** 0.8;
    }
    this.fog.near = distance + 3;
    this.fog.far = distance + 15;
    this.cameraHome.copy(this.camera.position);
  }

  private publishLayout(angles: number[]): void {
    const project = (x: number, y: number, z: number): Anchor => {
      const point = new Vector3(x, y, z).project(this.camera);
      return { x: (point.x + 1) * 50, y: (1 - point.y) * 50 };
    };
    const boardEdge = (side: 1 | -1): Anchor => {
      const { y, z } = new Vector3(0, (side * BOARD_CARD_WIDTH * CARD_RATIO) / 2, 0)
        .applyQuaternion(BOARD_POSE)
        .add(new Vector3(0, SURFACE + BOARD_LIFT, BOARD_Z));
      return project(0, y, z);
    };
    this.onLayout({
      seats: angles.map((angle) => {
        const { x, z } = pointAt(this.shape, angle, SEAT_OFFSET);
        return project(x, 1.2, z);
      }),
      pot: boardEdge(1),
      status: boardEdge(-1),
      question: project(0, TABLE_HEIGHT, BOARD_Z - 1.02),
      dealer: project(0, 2.3, dealerPoint(this.shape, 0.62).z),
    });
  }

  private syncActors(players: SeatView[]): void {
    const present = new Set(players.map(({ id }) => id));
    for (const [id, actor] of this.actors) {
      if (present.has(id)) continue;
      for (const card of actor.cards) card.removeFromParent();
      actor.chips?.removeFromParent();
      actor.root.removeFromParent();
      this.actors.delete(id);
    }
    for (const { id, seat } of players) {
      if (this.actors.has(id)) continue;
      const actor = new Actor(PLAYER_MODELS[seat % PLAYER_MODELS.length] as string, true);
      this.actors.set(id, actor);
      this.scene.add(actor.root);
    }
  }

  private angleOf(playerId: string): number {
    const players = this.view ? clockwiseFromYou<SeatView>(this.view) : [];
    const index = players.findIndex(({ id }) => id === playerId);
    return seatAngles(players.length)[index] ?? 0;
  }

  private get dealerHand(): Vector3 {
    const { x, z } = dealerPoint(this.shape, -0.1);
    return new Vector3(x - 0.2, TABLE_HEIGHT + 0.5, z);
  }

  private handCardPosition(angle: number, slot: number, count: number): Vector3 {
    const { x, z } = pointAt(this.shape, angle, -0.46);
    const isFan = this.view?.game !== 'holdem';
    const step = isFan ? Math.min(FAN_STEP, MAX_FAN_WIDTH / count) : 0.3;
    const rise = isFan ? 0.004 : 0.012;
    return new Vector3(x + (slot - (count - 1) / 2) * step, SURFACE + slot * rise, z);
  }

  private betPosition(angle: number): Vector3 {
    const side = Math.cos(angle) > 0.2 ? 0.2 : -0.2;
    const { x, z } = pointAt(this.shape, angle + side / 1.6, -0.62);
    return new Vector3(x, SURFACE, z);
  }

  private clearTable(): void {
    for (const card of this.boardCards.splice(0)) this.discard(card, 0);
    for (const actor of this.actors.values()) {
      for (const card of actor.cards.splice(0)) this.discard(card, 0);
    }
  }

  private discard(card: CardMesh, delay: number): void {
    card.setHighlighted(false);
    this.animator.move(card, {
      position: this.dealerHand.setY(TABLE_HEIGHT + 0.1),
      rotation: FACE_DOWN,
      scale: 0.05,
      lift: 0.3,
      duration: 420,
      delay,
      onDone: () => card.removeFromParent(),
    });
  }

  private spawnCard(width: number): CardMesh {
    const card = new CardMesh(width);
    card.position.copy(this.dealerHand);
    card.quaternion.copy(FACE_DOWN);
    card.visible = false;
    this.scene.add(card);
    return card;
  }

  private syncHand(player: HoldemPlayerView, index: number, count: number, view: HoldemView): void {
    const actor = this.actors.get(player.id);
    if (!actor) return;
    const isInHand = player.status === 'active' || player.status === 'allin';
    if (!isInHand) {
      actor.cards.splice(0).forEach((card, slot) => this.discard(card, slot * 60));
      return;
    }

    const angle = this.angleOf(player.id);
    if (actor.cards.length === 0) {
      for (const slot of [0, 1]) {
        const card = this.spawnCard(HAND_CARD_WIDTH);
        actor.cards.push(card);
        this.animator.move(card, {
          position: this.handCardPosition(angle, slot, 2),
          lift: 0.5,
          duration: 380,
          delay: (index + slot * count) * DEAL_INTERVAL_MS,
        });
      }
    }

    const isRevealed = view.phase === 'runout' || view.phase === 'result';
    if (!isRevealed || !player.cards) return;
    actor.cards.forEach((card, slot) => {
      const face = player.cards?.[slot];
      if (!face || card.face) return;
      card.showFace(face);
      this.animator.move(card, {
        position: this.handCardPosition(angle, slot, 2),
        rotation: FACE_UP,
        scale: HAND_CARD_WIDTH * 1.2,
        lift: 0.45,
        duration: 450,
        delay: slot * 90,
      });
    });
  }

  private syncFan(
    player: BantingPlayerView | HonestyPlayerView,
    index: number,
    isShown: boolean,
  ): void {
    const actor = this.actors.get(player.id);
    if (!actor) return;
    const angle = this.angleOf(player.id);
    const isDealing = actor.cards.length === 0;
    const isFlipped = !isShown || !player.cards || actor.cards.every(({ face }) => face);
    if (!isDealing && actor.cards.length === player.cardCount && isFlipped) return;

    actor.cards
      .splice(player.cardCount)
      .forEach((card, slot) => this.discard(card, slot * 30));
    while (actor.cards.length < player.cardCount) actor.cards.push(this.spawnCard(HAND_CARD_WIDTH));

    actor.cards.forEach((card, slot) => {
      const face = isShown ? player.cards?.[slot] : undefined;
      if (face) card.showFace(face);
      this.animator.move(card, {
        position: this.handCardPosition(angle, slot, player.cardCount),
        ...(face && { rotation: FACE_UP }),
        lift: isDealing || face ? 0.4 : 0,
        duration: 320,
        delay: isDealing ? (slot * this.actors.size + index) * FAN_DEAL_INTERVAL_MS : 0,
      });
    });
  }

  private syncPile(view: BantingView, isNewRound: boolean): void {
    const { pile, lastEvent } = view;
    if (!pile) {
      for (const card of this.boardCards.splice(0)) this.discard(card, PILE_REST_MS);
      return;
    }
    const isSamePlay =
      this.boardCards.length === pile.play.cards.length &&
      this.boardCards.every((card, slot) => card.face === pile.play.cards[slot]);
    if (isSamePlay) return;

    for (const card of this.boardCards.splice(0)) this.discard(card, 0);
    const played = lastEvent?.kind === 'play' || lastEvent?.kind === 'bomb';
    const fan = played && !isNewRound ? this.actors.get(pile.playerId)?.cards : undefined;
    const { cards } = pile.play;
    cards.forEach((face, slot) => {
      const card = fan?.pop() ?? this.spawnCard(BOARD_CARD_WIDTH);
      card.showFace(face);
      this.boardCards.push(card);
      this.animator.move(card, {
        position: new Vector3(
          (slot - (cards.length - 1) / 2) * (BOARD_CARD_WIDTH + BOARD_GAP),
          SURFACE + BOARD_LIFT,
          BOARD_Z,
        ),
        rotation: BOARD_POSE,
        scale: BOARD_CARD_WIDTH,
        lift: 0.6,
        duration: 420,
        delay: slot * 70,
      });
    });
  }

  private syncBet(player: HoldemPlayerView, bet: number): void {
    const actor = this.actors.get(player.id);
    if (!actor || actor.bet === bet) return;
    const { chips } = actor;
    if (bet === 0) {
      if (chips) this.sendChips(chips, this.potPosition);
      actor.chips = null;
    } else {
      chips?.removeFromParent();
      const stack = createChipStack(bet);
      stack.position.copy(actor.root.position).setY(TABLE_HEIGHT + 0.5);
      this.scene.add(stack);
      this.animator.move(stack, {
        position: this.betPosition(this.angleOf(player.id)),
        lift: 0.4,
        duration: 380,
      });
      actor.chips = stack;
    }
    actor.bet = bet;
  }

  private get potPosition(): Vector3 {
    return new Vector3(1.4, SURFACE, BOARD_Z - 0.98);
  }

  private sendChips(chips: Object3D, destination: Vector3, delay = 0): void {
    this.animator.move(chips, {
      position: destination,
      lift: 0.35,
      duration: 480,
      delay,
      onDone: () => chips.removeFromParent(),
    });
  }

  private syncPot(view: HoldemView): void {
    const isPaidOut = view.phase !== 'betting' && view.phase !== 'runout';
    const loose = view.phase === 'betting' ? view.players.reduce((sum, { bet }) => sum + bet, 0) : 0;
    const amount = isPaidOut ? 0 : view.pot - loose;
    if (amount === this.potAmount) return;

    if (view.phase === 'result') {
      view.winners.forEach(({ playerId, amount: won }, index) => {
        const actor = this.actors.get(playerId);
        if (!actor) return;
        const stack = createChipStack(won);
        stack.position.copy(this.potPosition);
        this.scene.add(stack);
        this.sendChips(stack, actor.root.position.clone().setY(TABLE_HEIGHT + 0.3), 500 + index * 200);
      });
    }
    this.potStack?.removeFromParent();
    this.potStack = null;
    if (amount > 0) {
      this.potStack = createChipStack(amount);
      this.potStack.position.copy(this.potPosition);
      this.scene.add(this.potStack);
    }
    this.potAmount = amount;
  }

  private syncBoard(view: HoldemView): void {
    const start = this.boardCards.length;
    view.board.slice(start).forEach((face, offset) => {
      const slot = start + offset;
      const card = this.spawnCard(BOARD_CARD_WIDTH);
      card.showFace(face);
      this.boardCards.push(card);
      this.animator.move(card, {
        position: new Vector3((slot - 2) * (BOARD_CARD_WIDTH + BOARD_GAP), SURFACE + BOARD_LIFT, BOARD_Z),
        rotation: BOARD_POSE,
        lift: 0.7,
        duration: 560,
        delay: offset * 200,
      });
    });
  }

  private syncHighlights(view: HoldemView): void {
    const highlighted = new Set<Card>(highlightedCards(view));
    const cards = [...this.boardCards, ...[...this.actors.values()].flatMap((actor) => actor.cards)];
    for (const card of cards) card.setHighlighted(card.face !== null && highlighted.has(card.face));
  }

  private syncTurn(view: RoomView, players: SeatView[]): void {
    const index = players.findIndex(({ id }) => id === view.turnId);
    this.beam.visible = index >= 0;
    if (index < 0) return;
    const { x, z } = pointAt(this.shape, seatAngles(players.length)[index] as number, SEAT_OFFSET);
    this.beam.position.set(x, 1.75, z);
  }

  private reactToMove(playerId: string, move: Extract<GameEvent, { type: 'move' }>['move']): void {
    const actor = this.actors.get(playerId);
    if (!actor) return;
    switch (move) {
      case 'fold':
        actor.perform('emote-no', 2);
        break;
      case 'check':
        actor.perform('emote-yes');
        break;
      case 'allin':
        actor.perform('cheer', 6);
        actor.bounce(1_800);
        this.floorShow.start('allIn');
        this.shakeUntil = performance.now() + 900;
        break;
      case 'blind':
      case 'leave':
        break;
      case 'call':
      case 'bet':
      case 'raise':
        actor.perform('interact-right');
        break;
    }
  }

  private celebrate(playerId: string, cheers: number, bounceMs: number): void {
    const actor = this.actors.get(playerId);
    if (!actor) return;
    actor.perform('cheer', cheers);
    actor.bounce(bounceMs);
    if (bounceMs > 0) this.confetti.burst(actor.root.position.clone().setY(1.8));
  }

  private watchPerformance(elapsed: number): void {
    if (this.slowFrames >= SLOW_FRAMES_BEFORE_DOWNGRADE) return;
    this.slowFrames = Math.max(0, this.slowFrames + (elapsed > SLOW_FRAME_MS ? 1 : -1));
    if (this.slowFrames < SLOW_FRAMES_BEFORE_DOWNGRADE) return;
    this.renderer.setPixelRatio(1);
    this.lamp.castShadow = false;
  }

  private readonly render = (now: number): void => {
    this.frame = requestAnimationFrame(this.render);
    const elapsed = now - this.lastFrameAt;
    if (elapsed < FRAME_INTERVAL_MS - 4) return;
    this.lastFrameAt = now;
    this.watchPerformance(elapsed);

    const deltaSeconds = Math.min(0.1, elapsed / 1000);
    this.animator.tick(now);
    this.confetti.tick(now);
    this.floorShow.tick(now);
    this.dealer.tick(now, deltaSeconds);
    for (const actor of this.actors.values()) actor.tick(now, deltaSeconds);
    this.beam.rotation.y = now / 1800;

    this.camera.position.copy(this.cameraHome);
    if (now < this.shakeUntil) {
      this.camera.position.x += Math.sin(now / 17) * 0.06;
      this.camera.position.y += Math.cos(now / 13) * 0.05;
    }
    this.renderer.render(this.scene, this.camera);
  };
}
