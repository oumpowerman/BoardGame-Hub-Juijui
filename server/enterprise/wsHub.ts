import { WebSocket, WebSocketServer } from 'ws';
import type {
  AuditLogEntry,
  EnterpriseCommercialConfig,
  EnterpriseLicensePackage,
  LobbyRoomHeader,
  RoomFullDocument,
} from './types.ts';
import {
  getCommercialConfig,
  getLicenseByCode,
} from './commercialRepository.ts';
import {
  getRoomFull,
  listLobbyRoomsPaginated,
} from './roomRepository.ts';
import { publishSupabaseRealtimeBroadcast } from './supabaseClient.ts';

export class EnterpriseWsHub {
  private channels = new Map<string, Set<WebSocket>>();
  private socketChannels = new Map<WebSocket, Set<string>>();

  attach(wss: WebSocketServer): void {
    wss.on('connection', (ws) => {
      this.socketChannels.set(ws, new Set());

      ws.on('message', async (raw) => {
        try {
          const parsed = JSON.parse(String(raw)) as {
            type?: string;
            channel?: string;
          };
          if (!parsed || typeof parsed.channel !== 'string') return;
          const channel = parsed.channel.trim();
          if (!channel || channel.length > 120) return;

          if (parsed.type === 'enterprise:subscribe') {
            this.subscribe(ws, channel);
            await this.sendInitialChannelSnapshot(ws, channel);
          } else if (parsed.type === 'enterprise:unsubscribe') {
            this.unsubscribe(ws, channel);
          } else if (parsed.type === 'enterprise:ping') {
            this.sendSafe(ws, { type: 'enterprise:pong', ts: Date.now() });
          }
        } catch {
          // Ignore malformed non-JSON messages
        }
      });

      ws.on('close', () => {
        this.cleanupSocket(ws);
      });

      ws.on('error', () => {
        this.cleanupSocket(ws);
      });
    });
  }

  private subscribe(ws: WebSocket, channel: string): void {
    let subs = this.channels.get(channel);
    if (!subs) {
      subs = new Set();
      this.channels.set(channel, subs);
    }
    subs.add(ws);
    this.socketChannels.get(ws)?.add(channel);
  }

  private unsubscribe(ws: WebSocket, channel: string): void {
    const subs = this.channels.get(channel);
    if (subs) {
      subs.delete(ws);
      if (subs.size === 0) this.channels.delete(channel);
    }
    this.socketChannels.get(ws)?.delete(channel);
  }

  private cleanupSocket(ws: WebSocket): void {
    const joined = this.socketChannels.get(ws);
    if (joined) {
      for (const ch of joined) {
        const subs = this.channels.get(ch);
        if (subs) {
          subs.delete(ws);
          if (subs.size === 0) this.channels.delete(ch);
        }
      }
      this.socketChannels.delete(ws);
    }
  }

  private sendSafe(ws: WebSocket, payload: unknown): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  private publish(channel: string, payload: unknown): void {
    // 1. Push to Supabase Realtime managed WebSocket (works on Vercel Serverless & multi-instance!)
    publishSupabaseRealtimeBroadcast(`tn:${channel}`, 'enterprise', payload);

    // 2. Push to local Node WebSocket subscribers (local dev / single-node Cloud Run)
    const subs = this.channels.get(channel);
    if (!subs || subs.size === 0) return;
    const serialized = JSON.stringify(payload);
    for (const ws of subs) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(serialized);
      }
    }
  }

  private async sendInitialChannelSnapshot(
    ws: WebSocket,
    channel: string
  ): Promise<void> {
    if (channel === 'lobby:updates') {
      const res = await listLobbyRoomsPaginated({ page: 1, pageSize: 50 });
      this.sendSafe(ws, {
        type: 'enterprise:lobby_snapshot',
        channel,
        payload: res.items,
      });
    } else if (channel.startsWith('lobby:game:')) {
      const gameId = channel.slice('lobby:game:'.length).trim();
      const res = await listLobbyRoomsPaginated({
        gameId: gameId || undefined,
        page: 1,
        pageSize: 50,
      });
      this.sendSafe(ws, {
        type: 'enterprise:lobby_snapshot',
        channel,
        payload: res.items,
      });
    } else if (channel.startsWith('room:')) {
      const roomId = channel.slice('room:'.length);
      const full = await getRoomFull(roomId);
      this.sendSafe(ws, {
        type: 'enterprise:room_snapshot',
        channel,
        roomId,
        payload: full,
      });
    } else if (channel === 'commercial:config') {
      const cfg = await getCommercialConfig();
      this.sendSafe(ws, {
        type: 'enterprise:commercial_config',
        channel,
        payload: cfg,
      });
    } else if (channel.startsWith('license:')) {
      const code = channel.slice('license:'.length);
      const lic = await getLicenseByCode(code);
      this.sendSafe(ws, {
        type: 'enterprise:license_updated',
        channel,
        code,
        payload: lic,
      });
    }
  }

  broadcastLobbyUpsert(header: LobbyRoomHeader): void {
    const cleanGameId = String(header.gameId || '').trim().toLowerCase();
    if (cleanGameId) {
      const gameChannel = `lobby:game:${cleanGameId}`;
      this.publish(gameChannel, {
        type: 'enterprise:lobby_upsert',
        channel: gameChannel,
        payload: header,
      });
    }
    this.publish('lobby:updates', {
      type: 'enterprise:lobby_upsert',
      channel: 'lobby:updates',
      payload: header,
    });
  }

  broadcastLobbyRemoved(roomId: string, gameId?: string): void {
    const cleanGameId = String(gameId || '').trim().toLowerCase();
    if (cleanGameId) {
      const gameChannel = `lobby:game:${cleanGameId}`;
      this.publish(gameChannel, {
        type: 'enterprise:lobby_removed',
        channel: gameChannel,
        roomId,
      });
    }
    this.publish('lobby:updates', {
      type: 'enterprise:lobby_removed',
      channel: 'lobby:updates',
      roomId,
    });
  }

  broadcastRoomUpdate(full: RoomFullDocument): void {
    const channel = `room:${full.id}`;
    this.publish(channel, {
      type: 'enterprise:room_snapshot',
      channel,
      roomId: full.id,
      payload: full,
    });
  }

  broadcastRoomDeleted(roomId: string): void {
    const channel = `room:${roomId}`;
    this.publish(channel, {
      type: 'enterprise:room_deleted',
      channel,
      roomId,
    });
  }

  broadcastCommercialConfig(config: EnterpriseCommercialConfig): void {
    this.publish('commercial:config', {
      type: 'enterprise:commercial_config',
      channel: 'commercial:config',
      payload: config,
    });
  }

  broadcastLicenseUpdate(code: string, license: EnterpriseLicensePackage | null): void {
    const channel = `license:${code}`;
    this.publish(channel, {
      type: 'enterprise:license_updated',
      channel,
      code,
      payload: license,
    });
  }

  broadcastAuditEntry(entry: AuditLogEntry): void {
    this.publish('admin:audit', {
      type: 'enterprise:audit_created',
      channel: 'admin:audit',
      payload: entry,
    });
  }

  broadcastSocialUpdated(uids: string[]): void {
    const unique = Array.from(new Set(uids.filter(Boolean)));
    for (const uid of unique) {
      const channel = `user:${uid}`;
      this.publish(channel, {
        type: 'enterprise:social_updated',
        channel,
        payload: { uid, ts: Date.now() },
      });
    }
  }

  broadcastLeaderboardUpdated(): void {
    this.publish('leaderboard:updates', {
      type: 'enterprise:leaderboard_updated',
      channel: 'leaderboard:updates',
      payload: { ts: Date.now() },
    });
  }
}

export const enterpriseWsHub = new EnterpriseWsHub();
