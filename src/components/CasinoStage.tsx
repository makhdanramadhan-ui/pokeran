import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { RoomView } from '../../shared/protocol.ts';
import { scheduleEvents } from '../eventSchedule.ts';
import { messages } from '../i18n/language.ts';
import type { RoomConnection } from '../roomConnection.ts';
import type { CasinoScene, SceneLayout } from '../scene/CasinoScene.ts';
import { seatAngles } from '../scene/layout.ts';

interface CasinoStageProps {
  view: RoomView;
  connection: RoomConnection;
  children: (layout: SceneLayout, is3D: boolean) => ReactNode;
}

function flatLayout(count: number): SceneLayout {
  return {
    seats: seatAngles(count).map((angle) => ({
      x: 50 + 41 * Math.cos(angle),
      y: 46 + 36 * Math.sin(angle),
    })),
    pot: { x: 50, y: 40 },
    status: { x: 50, y: 60 },
    question: { x: 50, y: 34 },
    dealer: { x: 50, y: 6 },
  };
}

export function CasinoStage({ view, connection, children }: CasinoStageProps) {
  const container = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<CasinoScene | null>(null);
  const [layout, setLayout] = useState<SceneLayout | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let created: CasinoScene | null = null;
    let isCancelled = false;

    async function start() {
      const [{ CasinoScene }] = await Promise.all([
        import('../scene/CasinoScene.ts'),
        document.fonts.load("800 20px 'Bricolage Grotesque Variable'"),
      ]);
      if (isCancelled || !container.current) return;
      created = new CasinoScene(container.current, setLayout);
      setScene(created);
    }

    start().catch((error: unknown) => {
      console.error('The 3D table could not start', error);
      setFailed(true);
    });
    return () => {
      isCancelled = true;
      created?.dispose();
    };
  }, []);

  useEffect(() => {
    scene?.update(view);
  }, [scene, view]);

  useEffect(() => {
    if (!scene) return undefined;
    const timers = new Set<number>();
    const unsubscribe = connection.onEvent((message) => {
      if (message.type === 'emote') scene.taunt(message.playerId, message.emote);
      if (message.type !== 'game') return;
      for (const { event, delayMs } of scheduleEvents(message.events)) {
        timers.add(window.setTimeout(() => scene.react(event), delayMs));
      }
    });
    return () => {
      unsubscribe();
      for (const timer of timers) window.clearTimeout(timer);
    };
  }, [scene, connection]);

  const count = view.players.length;
  const isSceneReady = scene !== null && layout?.seats.length === count;
  return (
    <section className={`stage ${failed ? 'stage-flat' : ''}`} aria-label={messages().room.stage}>
      <div ref={container} className="stage-canvas" aria-hidden="true" />
      {!isSceneReady && !failed && <p className="stage-loading">{messages().room.loading}</p>}
      {(isSceneReady || failed) && (
        <div className="stage-overlay">
          {children(isSceneReady ? layout : flatLayout(count), !failed)}
        </div>
      )}
    </section>
  );
}
