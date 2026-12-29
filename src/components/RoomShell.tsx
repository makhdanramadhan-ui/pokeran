import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { RoomView } from '../../shared/protocol.ts';
import { DIFFICULTIES } from '../../shared/difficulty.ts';
import { GAME_PATHS, navigate } from '../navigation.ts';
import { aiDifficulty, championIds, playerNames } from '../players.ts';
import type { RoomConnection } from '../roomConnection.ts';
import type { SceneLayout } from '../scene/CasinoScene.ts';
import { ANSWER_MS, BANNER_MS } from '../timing.ts';
import { VoiceChat } from '../voiceChat.ts';
import { CasinoStage } from './CasinoStage.tsx';
import { DialogButton } from './DialogButton.tsx';
import { EffectBanner, EmoteBubbles } from './Effects.tsx';
import { Icon } from './Icon.tsx';
import { Leaderboard } from './Leaderboard.tsx';
import { SoundSettings } from './SoundSettings.tsx';
import { EmotePicker, VoiceControls } from './StageTools.tsx';
import { TurnTimer } from './TurnTimer.tsx';
import { TutorialButton } from './Tutorial.tsx';

export interface RoomProps<View extends RoomView> {
  code: string;
  view: View;
  revision: number;
  online: boolean;
  passkey: string | null;
  connection: RoomConnection;
}

interface RoomShellProps extends RoomProps<RoomView> {
  subtitle?: string;
  leaveWarning: string;
  dock: ReactNode;
  children: (layout: SceneLayout, is3D: boolean, speaking: ReadonlySet<string>) => ReactNode;
}

function championDelay(view: RoomView): number {
  switch (view.game) {
    case 'holdem':
      return 0;
    case 'banting':
      return view.lastEvent?.kind === 'bomb' ? BANNER_MS : 0;
    case 'honesty':
      return ANSWER_MS + BANNER_MS;
  }
}

export function RoomShell({
  code,
  view,
  revision,
  online,
  passkey,
  connection,
  subtitle,
  leaveWarning,
  dock,
  children,
}: RoomShellProps) {
  const [copied, setCopied] = useState(false);
  const [voice] = useState(() => new VoiceChat(connection));
  const { speaking } = useSyncExternalStore(voice.subscribe, voice.getSnapshot);
  const difficulty = aiDifficulty(view);
  const isYourTurn = view.turnId === view.youId;
  const championDelayMs = championDelay(view);
  const leaderboard = <Leaderboard players={view.players} youId={view.youId} />;

  useEffect(() => {
    document.title = isYourTurn ? 'Giliran kamu! | Pokeran Yuk!' : `Meja ${code} | Pokeran Yuk!`;
    if (isYourTurn) navigator.vibrate?.(120);
    return () => {
      document.title = 'Pokeran Yuk!';
    };
  }, [isYourTurn, code]);

  useEffect(() => {
    voice.attach();
    return () => voice.detach();
  }, [voice]);

  useEffect(() => voice.sync(view, online), [voice, view, online]);

  async function invite() {
    const url = window.location.href;
    const inviteText = `Gabung ke meja ${code}${passkey ? `, pass key: ${passkey}` : ''}`;
    if (navigator.share) {
      await navigator
        .share({ title: 'Pokeran Yuk!', text: inviteText, url })
        .catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(passkey ? `${inviteText}\n${url}` : url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  function leave() {
    if (!window.confirm(leaveWarning)) return;
    connection.leave();
    navigate(GAME_PATHS[view.game]);
  }

  return (
    <main className={`room room-${view.game}`}>
      <header className="room-header">
        <button type="button" className="icon-button" aria-label="Keluar" title="Keluar" onClick={leave}>
          <Icon name="leave" />
        </button>
        <div className="room-title">
          <h1>
            {difficulty ? (
              <strong>Lawan AI {DIFFICULTIES[difficulty].name}</strong>
            ) : (
              <>Meja <strong>{code}</strong></>
            )}
            {passkey && (
              <span className="room-passkey" title="Pass key">
                <Icon name="lock" label="Pass key" />
                {passkey}
              </span>
            )}
          </h1>
          {view.roundNumber > 0 && (
            <p>
              Ronde {view.roundNumber}
              {subtitle && `, ${subtitle}`}
            </p>
          )}
        </div>
        {!difficulty && (
          <button type="button" className="button button-small invite" onClick={invite}>
            <Icon name="share" />
            <span>{copied ? 'Disalin' : 'Ajak'}</span>
          </button>
        )}
        <DialogButton
          className="icon-button leaderboard-button"
          label="Leaderboard"
          title="Leaderboard"
          trigger={<Icon name="trophy" />}
        >
          {leaderboard}
        </DialogButton>
        <SoundSettings />
        <TutorialButton game={view.game} opensOnFirstVisit />
      </header>
      {!online && <p className="offline" role="status">Koneksi putus. Menyambung lagi…</p>}

      <CasinoStage view={view} connection={connection}>
        {(layout, is3D) => (
          <>
            {children(layout, is3D, speaking)}
            {view.phase === 'lobby' && (
              <p
                className="dealer-warning"
                style={{ left: `${layout.dealer.x}%`, top: `${layout.dealer.y}%` }}
              >
                Judi beneran itu haram!
              </p>
            )}
            <EmoteBubbles connection={connection} view={view} layout={layout} />
          </>
        )}
      </CasinoStage>
      <EffectBanner connection={connection} />

      <aside className="leaderboard-panel">
        <h2>Leaderboard</h2>
        {leaderboard}
      </aside>
      {view.phase === 'champion' && (
        <div className="champion" role="status" style={{ animationDelay: `${championDelayMs}ms` }}>
          <Icon name="trophy" />
          <h2>{playerNames(view, championIds(view))} menang ronde {view.roundNumber}!</h2>
          <p>Dapat 1 poin</p>
          {leaderboard}
        </div>
      )}

      <section
        className={`dock ${isYourTurn ? 'dock-turn' : ''} ${view.phase === 'lobby' ? 'dock-compact' : ''}`}
        aria-label="Kartu dan pilihan kamu"
      >
        {isYourTurn && view.timer && <TurnTimer key={revision} timer={view.timer} />}
        <div className="dock-tools">
          <EmotePicker connection={connection} />
          {!difficulty && <VoiceControls voice={voice} />}
        </div>
        {dock}
      </section>
    </main>
  );
}
