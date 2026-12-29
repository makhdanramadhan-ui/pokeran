import type { ReactNode } from 'react';
import type { Card } from '../../shared/cards.ts';
import { GAMES, type GameId } from '../../shared/games.ts';
import { GAME_PATHS, navigate } from '../navigation.ts';
import { Icon } from './Icon.tsx';
import { MenuFrame } from './MenuFrame.tsx';
import { PlayingCard } from './PlayingCard.tsx';

const GAME_CARDS: Record<GameId, Card[]> = {
  holdem: ['As', 'Ah'],
  banting: ['2s', '2h'],
  honesty: ['Js', 'Jh', 'Jd', 'Jc'],
};

export function GameSelect() {
  return (
    <MenuFrame title="Mau main apa?" backTo="/">
      <div className="menu-options">
        {(Object.keys(GAMES) as GameId[]).map((game) => (
          <MenuOption
            key={game}
            art={GAME_CARDS[game].map((card) => <PlayingCard key={card} card={card} />)}
            title={GAMES[game].name}
            detail={GAMES[game].tagline}
            note={`${GAMES[game].minPlayers} sampai ${GAMES[game].capacity} orang`}
            path={GAME_PATHS[game]}
          />
        ))}
      </div>
    </MenuFrame>
  );
}

export function OpponentSelect({ game }: { game: GameId }) {
  return (
    <MenuFrame title={GAMES[game].name} backTo="/main" game={game}>
      <div className="menu-options">
        <MenuOption
          art={<Icon name="people" />}
          title="Online"
          detail="Main bareng teman atau siapa aja yang lagi buka meja."
          path={`${GAME_PATHS[game]}/online`}
        />
        <MenuOption
          art={<Icon name="robot" />}
          title="Lawan AI"
          detail="Main sendiri lawan bot. Ada Easy, Medium, dan Hard."
          path={`${GAME_PATHS[game]}/ai`}
        />
      </div>
    </MenuFrame>
  );
}

interface MenuOptionProps {
  art: ReactNode;
  title: string;
  detail: string;
  note?: string;
  path: string;
}

function MenuOption({ art, title, detail, note, path }: MenuOptionProps) {
  return (
    <button type="button" className="menu-option" onClick={() => navigate(path)}>
      <span className="menu-option-art" aria-hidden="true">{art}</span>
      <strong>{title}</strong>
      <span>{detail}</span>
      {note && <small>{note}</small>}
    </button>
  );
}
