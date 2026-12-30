import { DurableObject } from 'cloudflare:workers';
import { GAMES } from '../shared/games.ts';
import type { RoomSummary } from '../shared/protocol.ts';
import type { Env } from './room.ts';

const MAX_LISTED_ROOMS = 100;
const RECHECK_AFTER_MS = 60_000;

export class Lobby extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS rooms (id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, summary TEXT NOT NULL, checked_at INTEGER NOT NULL)',
    );
  }

  publish(summary: RoomSummary): void {
    this.ctx.storage.sql.exec(
      'INSERT INTO rooms (code, summary, checked_at) VALUES (?, ?, ?) ON CONFLICT (code) DO UPDATE SET summary = excluded.summary, checked_at = excluded.checked_at',
      summary.code,
      JSON.stringify(summary),
      Date.now(),
    );
  }

  remove(code: string): void {
    this.ctx.storage.sql.exec('DELETE FROM rooms WHERE code = ?', code);
  }

  list(): RoomSummary[] {
    this.recheckStaleRooms();
    return this.ctx.storage.sql
      .exec<{ summary: string }>(
        'SELECT summary FROM rooms ORDER BY id DESC LIMIT ?',
        MAX_LISTED_ROOMS,
      )
      .toArray()
      .map(({ summary }) => JSON.parse(summary) as RoomSummary)
      .map((summary) => ({ ...summary, capacity: summary.capacity ?? GAMES[summary.game].capacity }));
  }

  private recheckStaleRooms(): void {
    const now = Date.now();
    const stale = this.ctx.storage.sql
      .exec<{ code: string }>(
        'UPDATE rooms SET checked_at = ? WHERE checked_at < ? RETURNING code',
        now,
        now - RECHECK_AFTER_MS,
      )
      .toArray();
    for (const { code } of stale) {
      this.ctx.waitUntil(
        this.env.ROOMS.getByName(code)
          .refreshListing(code)
          .catch((error: unknown) => console.error('Failed to recheck a room', { code, error })),
      );
    }
  }
}
