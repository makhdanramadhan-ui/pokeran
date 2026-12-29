import { rankText } from '../../shared/cards.ts';
import type { EmoteId } from '../../shared/emotes.ts';
import { EMOTES } from '../../shared/emotes.ts';
import type { GameEvent } from '../../shared/gameEvents.ts';
import type { RoomView } from '../../shared/protocol.ts';
import { DEAL_INTERVAL_MS } from '../timing.ts';
import { playerName, playerNames } from '../players.ts';
import { gameAudio } from './gameAudio.ts';

const EMOTE_VOICE_DELAY_MS = 700;

const LOSER_LINES = [
  'Yah, {name} kalah! Kasihan deh!',
  'Waduh, {name}! Udah all in, kalah pula!',
  'Dadah {name}! Chipnya buat kita ya!',
];
const WINNER_LINES = ['Gila! {name} menang all in!', 'Gokil! {name} sikat semuanya!'];
const BANKRUPT_LINES = ['{name} bangkrut!', 'Yah, chip {name} ludes!'];
const BOMB_LINES = ['Bom! {name} dibantai!', 'Duar! Dadah {name}!'];
const CHAMPION_LINES = ['{name} juaranya!'];

function speak(text: string, { delayMs = 0, pitch = 1.1, rate = 1.1 } = {}): void {
  if (!gameAudio.getSettings().effects || document.hidden || !('speechSynthesis' in window)) return;
  const voice = speechSynthesis.getVoices().find(({ lang }) => /^(id|in)\b/i.test(lang));
  if (!voice) return;
  const line = new SpeechSynthesisUtterance(text);
  line.voice = voice;
  line.lang = voice.lang;
  line.pitch = pitch;
  line.rate = rate;
  window.setTimeout(() => speechSynthesis.speak(line), delayMs);
}

const pick = (lines: string[], name: string) =>
  (lines[Math.floor(Math.random() * lines.length)] as string).replace('{name}', name);

function playMove(event: Extract<GameEvent, { type: 'move' }>, name: string): void {
  switch (event.move) {
    case 'allin':
      gameAudio.play('allIn');
      gameAudio.duckMusic();
      speak(`${name} all in!`, { delayMs: 1_900, pitch: 1.3, rate: 1.2 });
      break;
    case 'bet':
    case 'raise':
      gameAudio.play('raise');
      break;
    case 'fold':
    case 'leave':
      gameAudio.play('fold');
      break;
    case 'blind':
    case 'check':
    case 'call':
      gameAudio.play(event.move);
      break;
  }
}

export function announce(event: GameEvent, view: RoomView, delayMs: number): void {
  let name = '';
  if ('playerId' in event) name = playerName(view, event.playerId);
  if ('playerIds' in event) name = playerNames(view, event.playerIds);

  switch (event.type) {
    case 'deal':
      gameAudio.play('shuffle', { volume: 0.7 });
      for (let card = 0; card < event.cards; card++) {
        gameAudio.play('deal', { delayMs: card * DEAL_INTERVAL_MS });
      }
      break;
    case 'board':
      for (let card = 0; card < event.cards; card++) {
        gameAudio.play('place', { delayMs: 250 + card * 200 });
      }
      break;
    case 'move':
      playMove(event, name);
      break;
    case 'play':
      for (let card = 0; card < event.cards; card++) {
        gameAudio.play('place', { delayMs: card * 70 });
      }
      break;
    case 'pass':
      gameAudio.play('check');
      break;
    case 'bomb':
      gameAudio.play('bomb');
      gameAudio.duckMusic();
      if (event.victimId) {
        speak(pick(BOMB_LINES, playerName(view, event.victimId)), { delayMs: 900, pitch: 1.3 });
      }
      break;
    case 'answer': {
      const target = playerName(view, event.targetId);
      gameAudio.play(event.isCorrect ? 'win' : 'wrong');
      speak(event.isCorrect ? `Kena! ${target} punya!` : 'Gaada!', {
        delayMs: 150,
        pitch: event.isCorrect ? 1.3 : 0.8,
      });
      break;
    }
    case 'set':
      gameAudio.play('allInWin', { delayMs });
      gameAudio.duckMusic();
      speak(`Jadi! ${name} kumpulin empat ${rankText(event.rank)}!`, {
        delayMs: delayMs + 900,
        pitch: 1.3,
      });
      break;
    case 'yourTurn':
      gameAudio.play('turn');
      break;
    case 'win':
      gameAudio.play('win', { delayMs });
      break;
    case 'allInWin':
      gameAudio.play('allInWin', { delayMs });
      gameAudio.duckMusic();
      speak(pick(WINNER_LINES, name), { delayMs: delayMs + 1_300, pitch: 1.25 });
      break;
    case 'allInLose':
      gameAudio.play('allInLose', { delayMs });
      gameAudio.duckMusic();
      speak(pick(LOSER_LINES, name), { delayMs: delayMs + 1_200, pitch: 1.3 });
      break;
    case 'bankrupt':
      gameAudio.play('bankrupt', { delayMs });
      speak(pick(BANKRUPT_LINES, name), { delayMs: delayMs + 1_100, pitch: 0.8 });
      break;
    case 'champion':
      gameAudio.play('champion', { delayMs });
      gameAudio.duckMusic();
      speak(pick(CHAMPION_LINES, name), { delayMs: delayMs + 1_600, pitch: 1.2 });
      break;
  }
}

export function announceEmote(emote: EmoteId): void {
  gameAudio.playEmote(emote);
  speak(EMOTES[emote].text, {
    delayMs: EMOTE_VOICE_DELAY_MS,
    pitch: 0.9 + Math.random() * 0.6,
    rate: 1.15,
  });
}
