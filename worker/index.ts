import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../shared/protocol.ts';
import { isGameId } from '../shared/games.ts';
import { LOBBY_NAME, type Env } from './room.ts';

export { Lobby } from './lobby.ts';
export { Room } from './room.ts';

const SOCKET_PATH = /^\/api\/rooms\/([A-Z0-9]+)\/socket$/;
const ICE_PATH = /^\/api\/rooms\/([A-Z0-9]+)\/ice$/;
const CREATE_ATTEMPTS = 5;

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH));
  return Array.from(bytes, (byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join('');
}

const STUN_SERVERS = [{ urls: 'stun:stun.cloudflare.com:3478' }];
const TURN_TTL_SECONDS = 4 * 60 * 60;

async function iceServers(env: Env): Promise<unknown[]> {
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return STUN_SERVERS;
  const response = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ttl: TURN_TTL_SECONDS }),
    },
  );
  if (!response.ok) {
    console.error('TURN credentials were refused', response.status);
    return STUN_SERVERS;
  }
  return (await response.json<{ iceServers: unknown[] }>()).iceServers;
}

async function iceServersForPlayer(request: Request, env: Env, code: string): Promise<Response> {
  const token = request.headers.get('Authorization')?.replace('Bearer ', '');
  if (!token || !(await env.ROOMS.getByName(code).hasConnectedPlayer(token))) {
    return new Response('Forbidden', { status: 403 });
  }
  return Response.json(await iceServers(env), { headers: { 'Cache-Control': 'no-store' } });
}

async function createRoom(request: Request, env: Env): Promise<Response> {
  const body = await request.json<{ listed?: unknown; game?: unknown } | null>().catch(() => null);
  const listed = body?.listed === true;
  const game = isGameId(body?.game) ? body.game : 'holdem';
  for (let attempt = 0; attempt < CREATE_ATTEMPTS; attempt++) {
    const code = randomCode();
    if (await env.ROOMS.getByName(code).create(code, listed, game)) {
      return Response.json({ code }, { status: 201 });
    }
  }
  return Response.json({ error: 'no_code_available' }, { status: 503 });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/rooms') {
      if (request.method === 'POST') return createRoom(request, env);
      const rooms = await env.LOBBY.getByName(LOBBY_NAME).list();
      return Response.json(rooms, { headers: { 'Cache-Control': 'no-store' } });
    }

    const iceCode = ICE_PATH.exec(pathname)?.[1];
    if (iceCode) return iceServersForPlayer(request, env, iceCode);

    const code = SOCKET_PATH.exec(pathname)?.[1];
    if (!code) return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') {
      return new Response('Expected a WebSocket upgrade', { status: 426 });
    }
    return env.ROOMS.getByName(code).fetch(request);
  },
} satisfies ExportedHandler<Env>;
