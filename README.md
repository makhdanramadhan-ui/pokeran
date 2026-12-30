# Pokeran Yuk!

A multiplayer card game for the browser, played around a 3D casino table. It runs on phones and desktops and needs no account: pick a game, open a table, share the link, and play.

**Play it at https://pokeran.lynx-akhdan.workers.dev**

| Game | Players | Summary |
| --- | --- | --- |
| Texas Hold'em | 2 to 10 | Classic no-limit Hold'em with free chips |
| Poker (Big Two, known in Indonesia as *capsa banting*) | Exactly 4 | Shed all your cards first, no betting |
| Honesty Cards | 3 to 10 | Ask for cards and collect four of a kind |

Every game can be played online or against AI opponents at Easy, Medium, or Hard. The interface is available in Indonesian and English, and each player chooses their own language.

Chips are free and have no monetary value. There are no purchases, deposits, or withdrawals. The dealer is a devil on purpose, as a reminder never to gamble for real.

## Features

- 3D casino table with an animated dealer and players, built with three.js
- Public and private tables. Private tables are listed too, but require a 4-character pass key
- AI players that the table owner can add or remove at any time, marked with a robot icon. Friends who join replace one of them
- Table chat with message bubbles above each player
- Peer-to-peer voice chat over WebRTC, with mute, deafen, and listen-only modes. Music and sound effects are lowered while a friend is speaking
- Emotes, music, and sound effects
- Interactive tutorial for each game
- Automatic reconnection to the same seat within 20 seconds
- Installable as an app (PWA)

## Tables

- The person who creates a table owns it. Only the owner can start the game and manage AI players. If the owner disconnects, another connected player takes over until they return.
- The owner chooses the time per turn, from 1 to 20 seconds, and the number of players, up to the limit of the game. The settings can be changed until the game starts.
- Rounds continue without a limit. The winner of each round earns 1 point on the table leaderboard.
- When a person joins a table that has AI players, they watch first and then replace one of them. In Hold'em this happens on the next hand, in Poker when the current trick ends, and in Honesty Cards after the turn has gone around once.
- In Poker and Honesty Cards the newcomer continues with the cards of the AI player. In Hold'em they take over its chips, but never more than the starting chips of the table.
- Players who are offline for more than 20 seconds are removed from online tables. They can join again if a seat is open. Tables against the AI pause instead.
- After five wrong pass keys, further attempts are blocked for one minute.
- Empty tables are deleted after about six hours.

## Rules

### Texas Hold'em

- Every round starts with the same number of chips, from 500 to 10,000 as chosen by the owner.
- Each player receives two cards, and the dealer reveals five shared cards. The best five-card hand wins, equal hands are decided by the next highest card (the kicker), and identical hands split the pot.
- A player without chips is out until the next round. The last player with chips wins the round.
- Hands are shown for at least 5 seconds after a showdown. A player who wins because everyone else folded also shows their cards for 5 seconds.
- Blinds start at 10/20 and increase every 8 hands.
- When time runs out, the player checks or folds. After two timeouts in a row they are marked as away.
- Players who are offline or away are skipped and lose 100 chips per hand. They rejoin on the next hand after returning.
- The hand shown next to your cards only counts combinations that use at least one of your own cards. A pair that lies entirely on the board belongs to everyone, so it is not shown as yours.

### Poker (Big Two)

- Each player receives 13 cards, or 7 or 10 if the owner prefers shorter rounds. The first player without cards wins.
- Ranks from low to high: 3, 4, 5, 6, 7, 8, 9, 10, J, Q, K, A, 2.
- Suits from low to high: diamonds, hearts, clubs, spades.
- The holder of the lowest card starts and must include it. The owner can also let the previous winner start.
- Valid plays are a single card, a pair, a triple, or a five-card hand: straight, flush, full house, bomb, or straight flush. A straight cannot contain a 2.
- An answer must be of the same type and higher. Players who cannot answer pass automatically. When everyone else has passed, the last player to play leads with anything.
- A bomb is four cards of one rank, with one optional extra card. It beats a single, pair, or triple of 2s, and knocks the player who played them out of the round.

### Honesty Cards

- The game uses a standard 52-card deck without jokers.
- With 3 to 6 players, the owner can deal 3, 4, or 5 cards each. By default players receive 5, or 4 at a table of six. With 7 or more players, everyone receives 3.
- On your turn, choose an opponent and ask for one card. You must hold its rank, and you must not hold that exact card.
- The question is shown to everyone for three seconds before the server answers, so nobody can lie.
- If the opponent has the card, you take it and ask again. Otherwise you draw one card and the turn passes.
- Four cards of one rank form a set. When all 13 sets are complete, the player with the most sets wins. Tied players each earn a point.

### Disconnections in Poker and Honesty Cards

The AI plays for a disconnected player until they return or are removed. A returning player continues with the cards that remain. If a player leaves a Poker game for good, an AI player keeps the seat so that the table still has four players.

## AI opponents

AI players run on the server and only use their own cards and information that is visible at the table. They take 5 seconds per turn, or less if the table's time limit is shorter.

| Game | Easy | Medium | Hard |
| --- | --- | --- | --- |
| Texas Hold'em | Often misjudges its odds and rarely bluffs | Estimates its odds by simulation and bluffs at times | Weighs the price of each bet and bluffs often |
| Poker | Plays any legal combination | Plays the lowest legal combination | Plans the rest of its hand |
| Honesty Cards | Mostly guesses | Remembers the last 10 questions | Remembers every question |

## Architecture

| Path | Contents |
| --- | --- |
| `shared/` | Game rules, hand evaluation, AI, and the message protocol |
| `worker/` | Cloudflare Worker with one Durable Object per table and one for the table list |
| `src/` | React interface and the three.js scene |

The server is authoritative. It shuffles with `crypto.getRandomValues`, validates every move, and sends each browser only the cards its player is allowed to see. Voice audio travels directly between players and does not pass through the game server.

## Development

Requires Node.js 24 or later.

```sh
npm install
npm run dev
```

Run the checks before committing:

```sh
npm run typecheck
npm run lint
npm test
```

## Deployment

```sh
npx wrangler login
npm run deploy
```

Voice chat connects players directly and falls back to a TURN relay on networks that block direct connections. The relay is [ExpressTURN](https://www.expressturn.com). Create a free account and store its credentials as secrets:

```sh
npx wrangler secret put TURN_USERNAME
npx wrangler secret put TURN_PASSWORD
```

Without these secrets, voice chat still works on networks that allow direct connections. The server only shares the relay credentials with players who are seated at a table.

## Credits

| Asset | Author | License |
| --- | --- | --- |
| Characters and casino machines (Mini Characters, Mini Arcade), card and chip sounds (Casino Audio), button sounds (Interface Sounds) | [Kenney](https://kenney.nl) | CC0 |
| Music: "Chill (Loopable)" and "Jazz improvisation looped" | [Alex McCulloch / Pro Sensory](https://opengameart.org/users/pro-sensory) | CC0 |
| Music: "Coffee House Bump" | [oatcog](https://opengameart.org/content/coffee-house-bump) | CC0 |
| Emote recordings: laugh, cry, chicken, anger, alarm, applause, yawn | [Joseph Sardin, BigSoundBank](https://bigsoundbank.com) | CC0 |
| "Cheers" | [AuraVoice](https://opengameart.org/content/cheers-0) | CC0 |
| "Maniacal Laughter Pack 1" | [Nocturnal_Vanguard](https://opengameart.org/content/maniacal-laughter-pack-1) | CC0 |
| "OoOoOoOoOoOoOo" | [OpenGameArt](https://opengameart.org/content/oooooooooooooo) | CC0 |
| Free Crowd Cheering Sounds, trimmed and mixed | [Gregor Quendel](https://gregorquendel.com) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Bomb, wrong guess, and screen transition sounds | Synthesized for this project | CC0 |
| "All in!" shout, synthesized with [Piper](https://github.com/OHF-Voice/piper1-gpl) from a LibriTTS-R voice | [LibriTTS-R](http://www.openslr.org/141/) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
