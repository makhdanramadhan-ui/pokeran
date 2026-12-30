import type { GameId } from '../../shared/games.ts';
import { HANDS_PER_BLIND_LEVEL } from '../../shared/table.ts';
import {
  CardRow,
  CombinationList,
  holdemHands,
  IconList,
  type Combination,
  type TutorialStep,
} from './parts.tsx';

const TOOLS_STEP: TutorialStep = {
  title: 'Liven up the table',
  content: (
    <IconList
      items={[
        ['smile', 'Tease your opponents with emotes.'],
        ['mic', 'Turn on your mic and talk live.'],
        ['headphones', 'Listen in, or mute everyone at once.'],
        ['chat', "Can't talk? Type in the table chat."],
        ['share', 'Invite friends with the table link.'],
        ['sound', 'Adjust music, sound effects, and language.'],
        ['help', 'Reopen this tutorial at any time.'],
      ]}
    />
  ),
};

const HANDS = holdemHands({
  'Royal Flush': '10 to A in one suit',
  'Straight Flush': 'in sequence, same suit',
  'Four of a Kind': 'four of the same rank',
  'Full House': 'three of a kind + a pair',
  Flush: 'five cards of one suit',
  Straight: 'five ranks in sequence',
  'Three of a Kind': 'three of the same rank',
  'Two Pair': 'two different pairs',
  'One Pair': 'two of the same rank',
  'High Card': 'no pair, your highest card',
});

const HOLDEM_STEPS: TutorialStep[] = [
  {
    title: 'The goal is simple',
    content: (
      <>
        <CardRow cards={['As', 'Ah', 'Kd']} />
        <p>
          Win every chip at the table. Each round, everyone starts with{' '}
          <strong>the same number of free chips</strong>, set by the table owner. The last player
          with chips earns <strong>1 point</strong> on the leaderboard, then a new round begins.
        </p>
        <p>
          The chips are play money. The dealer is a devil on purpose, as a reminder to{' '}
          <strong>never gamble for real</strong>.
        </p>
      </>
    ),
  },
  {
    title: 'Your cards and the shared cards',
    content: (
      <>
        <div className="tutorial-example">
          <span>Your cards (secret)</span>
          <CardRow cards={['Kh', '7s']} highlighted={['Kh']} />
          <span>Shared cards (for everyone)</span>
          <CardRow cards={['Kc', '4d', '9s', '2h', 'Jc']} highlighted={['Kc']} />
        </div>
        <p>
          You get 2 secret cards and the dealer reveals 5 shared cards. Your best five out of those
          seven count. Here you have <strong>One Pair K</strong>.
        </p>
      </>
    ),
  },
  {
    title: 'How a hand plays out',
    content: (
      <>
        <ol className="tutorial-list">
          <li><strong>Deal.</strong> Everyone gets 2 cards, then the first bets are made.</li>
          <li><strong>Flop.</strong> The dealer reveals 3 cards, then more betting.</li>
          <li><strong>Turn.</strong> The 4th card is revealed, then more betting.</li>
          <li><strong>River.</strong> The 5th card is revealed, then the final bets.</li>
          <li><strong>Showdown.</strong> Remaining players show their cards. The best hand wins.</li>
        </ol>
        <p>If everyone else folds, you win. Your cards are still shown for 5 seconds, so a bluff will be exposed.</p>
      </>
    ),
  },
  {
    title: 'Your choices on each turn',
    content: (
      <>
        <dl className="tutorial-moves">
          <div><dt className="badge badge-check">Check</dt><dd>stay in without adding chips</dd></div>
          <div><dt className="badge badge-call">Call</dt><dd>match the current bet</dd></div>
          <div><dt className="badge badge-raise">Raise</dt><dd>increase the bet</dd></div>
          <div><dt className="badge badge-allin">All-in</dt><dd>bet every chip you have</dd></div>
          <div><dt className="badge badge-fold">Fold</dt><dd>give up and wait for the next hand</dd></div>
        </dl>
        <p>
          <strong>The table owner sets the time per turn.</strong> When it runs out, you check or
          fold automatically. After two timeouts you are marked away until you press "I'm back".
        </p>
      </>
    ),
  },
  { title: 'Hands, from strongest to weakest', content: <CombinationList combinations={HANDS} /> },
  {
    title: 'Whose pair is it?',
    content: (
      <>
        <div className="tutorial-example">
          <span>Your cards</span>
          <CardRow cards={['8s', 'Jh']} highlighted={['Jh']} />
          <span>Shared cards</span>
          <CardRow cards={['2d', '5s', 'Kd', '5h', '3c']} />
        </div>
        <p>
          Those two 5s <strong>belong to the board</strong> and count for everyone, so they are not
          your pair. You still have <strong>High Card J</strong>. You only get One Pair if an 8 or a
          J is revealed.
        </p>
        <p>
          Equal hands? The <strong>kicker</strong>, the next highest card, decides. If all five cards are
          equal, the pot is split.
        </p>
        <p>The cards that make your hand always have a gold outline.</p>
      </>
    ),
  },
  {
    title: 'Forced bets (blinds)',
    content: (
      <>
        <p>
          On every deal, the two players after the <abbr className="dealer-button">D</abbr> marker
          must bet first. The marker moves around the table.
        </p>
        <p>
          Blinds start at 10 and 20 and go up every {HANDS_PER_BLIND_LEVEL} deals, so don't wait too
          long for the perfect cards.
        </p>
      </>
    ),
  },
  TOOLS_STEP,
];

const FIVE_CARD_PLAYS: Combination[] = [
  ['Straight Flush', ['5h', '6h', '7h', '8h', '9h'], 'in sequence, same suit'],
  ['Bomb', ['8d', '8c', '8h', '8s'], 'four of a rank, plus 1 optional card'],
  ['Full House', ['7d', '7c', '7h', 'Kc', 'Ks'], 'three of a kind + a pair'],
  ['Flush', ['3d', '6d', '8d', 'Jd', 'Ad'], 'five cards of one suit'],
  ['Straight', ['6s', '7h', '8c', '9d', 'Ts'], 'five ranks in sequence, without a 2'],
];

const BANTING_STEPS: TutorialStep[] = [
  {
    title: 'Be the first to run out',
    content: (
      <>
        <CardRow cards={['2s', 'Ah', 'Kd']} />
        <p>
          The game needs <strong>exactly 4 players</strong>. Everyone gets <strong>13 cards</strong>,
          unless the table owner chooses 7 or 10. The first to empty their hand wins the round and
          earns <strong>1 point</strong>, then a new round begins.
        </p>
        <p>
          There are no chips and no bets. The dealer is a devil on purpose, as a reminder to{' '}
          <strong>never gamble for real</strong>.
        </p>
      </>
    ),
  },
  {
    title: 'The 2 is the highest card',
    content: (
      <>
        <div className="tutorial-example">
          <span>Ranks from lowest: 3, 4, 5 up to K, A, then 2</span>
          <CardRow cards={['3d', '9c', 'Kh', 'As', '2s']} highlighted={['2s']} />
          <span>Same rank? Compare suits, from lowest:</span>
          <CardRow cards={['8d', '8h', '8c', '8s']} highlighted={['8s']} />
        </div>
        <p>
          The lowest card is the <strong>3 of diamonds</strong> and the highest is the{' '}
          <strong>2 of spades</strong>.
        </p>
      </>
    ),
  },
  {
    title: 'What you can play',
    content: (
      <>
        <div className="tutorial-example">
          <span>A single card</span>
          <CardRow cards={['Qh']} />
          <span>A pair of the same rank</span>
          <CardRow cards={['9d', '9s']} />
          <span>A triple of the same rank</span>
          <CardRow cards={['5d', '5c', '5h']} />
        </div>
        <p>There are also five-card combinations, shown on the next page.</p>
      </>
    ),
  },
  {
    title: 'Five-card plays, from the strongest',
    content: <CombinationList combinations={FIVE_CARD_PLAYS} />,
  },
  {
    title: 'How a round plays out',
    content: (
      <ol className="tutorial-list">
        <li>
          Whoever holds the <strong>lowest card</strong> starts and must include it. The table owner
          can also let the last winner start.
        </li>
        <li>
          Each player must beat it with <strong>the same type, but higher</strong>. A pair beats a
          pair, five cards beat five cards.
        </li>
        <li>
          Saving your cards? <strong>Pass</strong> and wait for a fresh start. If nothing you hold
          beats it, you pass automatically.
        </li>
        <li>If everyone passes, the last player to play starts again with anything.</li>
        <li>
          <strong>The table owner sets the time per turn.</strong> When it runs out, you pass or play
          your lowest card automatically.
        </li>
      </ol>
    ),
  },
  {
    title: 'Watch out for bombs!',
    content: (
      <>
        <div className="tutorial-example">
          <span>An opponent plays a 2</span>
          <CardRow cards={['2s']} />
          <span>You hold four of a rank</span>
          <CardRow cards={['6d', '6c', '6h', '6s']} highlighted={['6d', '6c', '6h', '6s']} />
        </div>
        <p>
          <strong>Bomb it!</strong> Whoever played the 2 is knocked out of the round. It also works
          on a pair or triple of 2s.
        </p>
      </>
    ),
  },
  {
    title: 'Choosing your cards',
    content: (
      <>
        <IconList
          items={[
            ['cards', 'Tap a card to select it, and tap again to undo.'],
            ['help', <><strong>Hint</strong> picks the cheapest valid play.</>],
            ['trophy', <><strong>Play</strong> lights up when your selection is valid.</>],
          ]}
        />
        <p>If you lose your connection, the AI plays your cards. Return within 20 seconds or you are removed.</p>
      </>
    ),
  },
  TOOLS_STEP,
];

const HONESTY_STEPS: TutorialStep[] = [
  {
    title: 'Collect four of a kind',
    content: (
      <>
        <CardRow cards={['Js', 'Jh', 'Jd', 'Jc']} />
        <p>
          3 to 10 players share a 52-card deck without jokers. All four cards of one rank make{' '}
          <strong>1 set</strong>.
        </p>
        <p>
          The most sets wins the round and earns <strong>1 point</strong>, then a new round begins.
        </p>
      </>
    ),
  },
  {
    title: 'Pick a player, ask for a card',
    content: (
      <>
        <div className="tutorial-example">
          <span>Your cards</span>
          <CardRow cards={['Jh', 'Kc', 'Ad']} highlighted={['Jh']} />
          <span>With the J of hearts, you can ask for</span>
          <CardRow cards={['Js', 'Jd', 'Jc']} />
        </div>
        <p>
          You can only ask for a <strong>rank you hold</strong>, in a suit you don't have yet. Wrong
          tap? Press Cancel.
        </p>
      </>
    ),
  },
  {
    title: 'Nobody can lie',
    content: (
      <dl className="tutorial-moves">
        <div>
          <dt className="badge badge-call">Yes</dt>
          <dd>the card moves to you, and you ask again</dd>
        </div>
        <div>
          <dt className="badge badge-fold">Nope</dt>
          <dd>you draw 1 card from the deck and your turn ends</dd>
        </div>
      </dl>
    ),
  },
  {
    title: 'Listen to every question',
    content: (
      <>
        <p>
          Every question stays on the table for 3 seconds before it is answered. If Budi asks for
          the J of spades, <strong>Budi must be holding a J</strong>. On your turn, go and take it!
        </p>
        <p>
          <strong>The table owner sets the time per turn.</strong> When it runs out, a random
          question is asked for you.
        </p>
        <p>Out of cards while the deck still has some? You draw 1 card automatically.</p>
      </>
    ),
  },
  TOOLS_STEP,
];

export const EN_TUTORIALS: Record<GameId, TutorialStep[]> = {
  holdem: HOLDEM_STEPS,
  banting: BANTING_STEPS,
  honesty: HONESTY_STEPS,
};
