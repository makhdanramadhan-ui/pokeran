import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { ChatMessage, RoomAccess, RoomView } from '../../shared/protocol.ts';
import { DIFFICULTIES } from '../../shared/difficulty.ts';
import { rulesText } from '../format.ts';
import { messages } from '../i18n/language.ts';
import { GAME_PATHS, navigate } from '../navigation.ts';
import { championIds, playerNames } from '../players.ts';
import type { RoomConnection } from '../roomConnection.ts';
import type { SceneLayout } from '../scene/CasinoScene.ts';
import { ANSWER_MS, BANNER_MS } from '../timing.ts';
import { VoiceChat } from '../voiceChat.ts';
import { AiSeats } from './AiSeats.tsx';
import { CasinoStage } from './CasinoStage.tsx';
import { Chat } from './Chat.tsx';
import { DialogButton } from './DialogButton.tsx';
import { EffectBanner, SpeechBubbles } from './Effects.tsx';
import { Icon } from './Icon.tsx';
import { Leaderboard } from './Leaderboard.tsx';
import { LeaveButton } from './LeaveButton.tsx';
import { OrientationButton } from './OrientationButton.tsx';
import { SoundSettings } from './SoundSettings.tsx';
import { EmotePicker, VoiceControls } from './StageTools.tsx';
import { TableSettings } from './TableSettings.tsx';
import { TurnTimer } from './TurnTimer.tsx';
import { TutorialButton } from './Tutorial.tsx';

export interface RoomProps<View extends RoomView> {
  code: string;
  view: View;
  access: RoomAccess;
  revision: number;
  online: boolean;
  passkey: string | null;
  chat: ChatMessage[];
  connection: RoomConnection;
}

interface RoomShellProps extends RoomProps<RoomView> {
  subtitle?: string;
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
  access,
  revision,
  online,
  passkey,
  chat,
  connection,
  subtitle,
  dock,
  children,
}: RoomShellProps) {
  const t = messages().room;
  const [copied, setCopied] = useState(false);
  const [voice] = useState(() => new VoiceChat(connection));
  const { speaking } = useSyncExternalStore(voice.subscribe, voice.getSnapshot);
  const difficulty = access.isSolo ? view.players.find(({ bot }) => bot)?.bot : null;
  const isYourTurn = view.turnId === view.youId;
  const canConfigure =
    access.hostId === view.youId && !(view.game === 'holdem' && view.roundRunning);
  const aiSeats = access.hostId === view.youId && !access.isSolo && (
    <AiSeats view={view} connection={connection} />
  );
  const championDelayMs = championDelay(view);
  const leaderboard = <Leaderboard players={view.players} youId={view.youId} />;

  useEffect(() => {
    document.title = `${isYourTurn ? `${t.yourTurn}!` : t.documentTitle(code)} | Pokeran Yuk!`;
    return () => {
      document.title = 'Pokeran Yuk!';
    };
  }, [isYourTurn, code, t]);

  useEffect(() => {
    if (isYourTurn) navigator.vibrate?.(120);
  }, [isYourTurn]);

  useEffect(() => {
    voice.attach();
    return () => voice.detach();
  }, [voice]);

  useEffect(() => voice.sync(view, online), [voice, view, online]);

  async function invite() {
    const url = window.location.href;
    const inviteText = t.inviteText(code, passkey);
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
    connection.leave();
    navigate(GAME_PATHS[view.game]);
  }

  return (
    <main className={`room room-${view.game}`}>
      <header className="room-header">
        <LeaveButton warning={t.leaveWarnings[view.game]} onLeave={leave} />
        <div className="room-title">
          <h1>
            {difficulty ? (
              <strong>{t.versusAi(DIFFICULTIES[difficulty])}</strong>
            ) : (
              <>{t.table} <strong>{code}</strong></>
            )}
            {passkey && (
              <span className="room-passkey">
                <Icon name="lock" label={messages().setup.passkey} />
                {passkey}
              </span>
            )}
          </h1>
          {view.roundNumber > 0 && (
            <p>
              {t.round(view.roundNumber)}
              {subtitle && `, ${subtitle}`}
            </p>
          )}
        </div>
        {!access.isSolo && (
          <button type="button" className="button button-small invite" onClick={invite}>
            <Icon name="share" />
            <span>{copied ? t.copied : t.invite}</span>
          </button>
        )}
        <DialogButton
          className="icon-button leaderboard-button"
          label={t.leaderboard}
          title={t.leaderboard}
          trigger={<Icon name="trophy" />}
        >
          {leaderboard}
          {aiSeats}
        </DialogButton>
        <SoundSettings />
        <TutorialButton game={view.game} opensOnFirstVisit />
      </header>
      {!online && <p className="offline" role="status">{t.reconnecting}</p>}

      <CasinoStage view={view} connection={connection}>
        {(layout, is3D) => (
          <>
            {children(layout, is3D, speaking)}
            {view.phase === 'lobby' && (
              <p
                className="dealer-warning"
                style={{ left: `${layout.dealer.x}%`, top: `${layout.dealer.y}%` }}
              >
                {t.dealerWarning}
              </p>
            )}
            <SpeechBubbles connection={connection} view={view} layout={layout} />
          </>
        )}
      </CasinoStage>
      <OrientationButton />
      <EffectBanner connection={connection} />

      <aside className="leaderboard-panel">
        <h2>{t.leaderboard}</h2>
        {leaderboard}
        {view.phase !== 'lobby' && aiSeats}
      </aside>
      {view.phase === 'champion' && (
        <div className="champion" role="status" style={{ animationDelay: `${championDelayMs}ms` }}>
          <Icon name="trophy" />
          <h2>{t.champion(playerNames(view, championIds(view)), view.roundNumber)}</h2>
          <p>{t.championPoint}</p>
          {leaderboard}
        </div>
      )}

      <section
        className={`dock ${isYourTurn ? 'dock-turn' : ''} ${view.phase === 'lobby' ? 'dock-compact' : ''}`}
        aria-label={t.dock}
      >
        {isYourTurn && view.timer && <TurnTimer key={revision} timer={view.timer} />}
        <div className="dock-tools">
          <div className="stage-tool">
            <EmotePicker connection={connection} />
            {!access.isSolo && <Chat chat={chat} youId={view.youId} connection={connection} />}
          </div>
          {!access.isSolo && <VoiceControls voice={voice} />}
        </div>
        {view.phase === 'lobby' && (
          <div className="room-rules">
            <p>{rulesText(view)}</p>
            {aiSeats}
            {canConfigure && (
              <TableSettings
                key={JSON.stringify(view.settings)}
                view={view}
                connection={connection}
              />
            )}
          </div>
        )}
        {dock}
      </section>
    </main>
  );
}
