import type { ReactNode } from 'react';
import type { Card } from '../../shared/cards.ts';
import { GAMES, type GameId } from '../../shared/games.ts';
import { messages } from '../i18n/language.ts';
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
  const { games, menu } = messages();
  return (
    <MenuFrame title={menu.chooseGame} backTo="/">
      <div className="menu-options">
        {(Object.keys(GAMES) as GameId[]).map((game) => (
          <MenuOption
            key={game}
            art={GAME_CARDS[game].map((card) => <PlayingCard key={card} card={card} />)}
            title={games[game].name}
            detail={games[game].tagline}
            note={menu.playerRange(GAMES[game].minPlayers, GAMES[game].capacity)}
            path={GAME_PATHS[game]}
          />
        ))}
      </div>
    </MenuFrame>
  );
}

export function OpponentSelect({ game }: { game: GameId }) {
  const { games, menu } = messages();
  return (
    <MenuFrame title={games[game].name} backTo="/main" game={game}>
      <div className="menu-options">
        <MenuOption
          art={<Icon name="people" />}
          title={menu.online}
          detail={menu.onlineDetail}
          path={`${GAME_PATHS[game]}/online`}
        />
        <MenuOption
          art={<Icon name="robot" />}
          title={menu.ai}
          detail={menu.aiDetail}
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
