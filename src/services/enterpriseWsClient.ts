import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  getSupabaseBrowserClient,
  loadBrowserSupabaseConfig,
} from './supabaseBrowserClient';
import { RoomVersionGuard } from './roomVersionGuard';

export interface EnterpriseWsEvent {
  type: string;
  channel?: string;
  roomId?: string;
  code?: string;
  payload?: unknown;
}

export interface LocalRoomSnapshotPayload {
  id: string;
  version?: number;
  room: Record<string, unknown>;
  players: Record<string, Record<string, unknown>>;
}

type ChannelListener = (event: EnterpriseWsEvent) => void;

/**
 * Unified Realtime Client for TabletopNexus:
 *   1) Primary: Supabase Realtime Broadcast Channels (`tn:<channel>`) — works natively on Vercel Serverless!
 *   2) Fallback: Local Node WebSocket server (when running locally without Supabase keys).
 *   3) Graceful idle: Quietly stops if neither transport is available (zero console spam).
 */
export class EnterpriseWsClient {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<ChannelListener>>();
  private lastEventByChannel = new Map<string, EnterpriseWsEvent>();
  private roomVersionGuard = new RoomVersionGuard();
  private supabaseChannels = new Map<string, RealtimeChannel>();
  private supabaseChannelStates = new Map<
    string,
    'connecting' | 'connected' | 'degraded'
  >();
  private healthListeners = new Set<(channel?: string) => void>();
  private supabaseClient: SupabaseClient | null = null;

  private transportMode: 'unknown' | 'resolving' | 'supabase-realtime' | 'local-ws' | 'disabled' =
    'unknown';
  private reconnectDelayMs = 1000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private isConnecting = false;
  private everConnected = false;
  private consecutiveFailures = 0;

  private notifyHealthListeners(channel?: string): void {
    this.healthListeners.forEach((cb) => {
      try {
        cb(channel);
      } catch {
        // Isolate health listener exceptions
      }
    });
  }

  private getWsUrl(): string {
    if (typeof window === 'undefined') return '';
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}`;
  }

  private extractRoomId(channel: string, event: EnterpriseWsEvent): string | null {
    if (typeof event.roomId === 'string' && event.roomId.trim()) {
      return event.roomId.trim();
    }
    if (channel.startsWith('room:')) {
      const id = channel.slice('room:'.length).trim();
      return id || null;
    }
    return null;
  }

  private dispatchChannelEvent(channel: string, event: EnterpriseWsEvent): void {
    if (!event || !event.type || !event.type.startsWith('enterprise:')) {
      return;
    }
    const targetChannel = event.channel || channel;
    const subs = this.listeners.get(targetChannel);

    if (event.type === 'enterprise:room_snapshot') {
      if (!subs || subs.size === 0) return;
      const roomId = this.extractRoomId(targetChannel, event);
      if (event.payload === null) {
        if (roomId) this.roomVersionGuard.resetRoom(roomId);
        this.lastEventByChannel.delete(targetChannel);
      } else {
        const version = (event.payload as { version?: unknown } | undefined)?.version;
        if (roomId && !this.roomVersionGuard.shouldAcceptSnapshot(roomId, version)) {
          return;
        }
        this.lastEventByChannel.set(targetChannel, event);
      }
    } else if (event.type === 'enterprise:room_deleted') {
      const roomId = this.extractRoomId(targetChannel, event);
      if (roomId) this.roomVersionGuard.resetRoom(roomId);
      this.lastEventByChannel.delete(targetChannel);
      if (!subs || subs.size === 0) return;
    } else if (
      event.type === 'enterprise:commercial_config' ||
      event.type === 'enterprise:license_updated' ||
      event.type === 'enterprise:lobby_snapshot'
    ) {
      this.lastEventByChannel.set(targetChannel, event);
      if (!subs || subs.size === 0) return;
    } else if (!subs || subs.size === 0) {
      return;
    }

    subs.forEach((cb) => {
      try {
        cb(event);
      } catch {
        // Isolate listener exceptions
      }
    });
  }

  private async resolveTransport(): Promise<void> {
    if (this.transportMode !== 'unknown') return;
    this.transportMode = 'resolving';

    try {
      const cfg = await loadBrowserSupabaseConfig();
      if (cfg.realtimeMode === 'supabase-realtime' && cfg.realtimeEnabled) {
        const sb = await getSupabaseBrowserClient();
        if (sb) {
          this.supabaseClient = sb;
          this.transportMode = 'supabase-realtime';
          for (const channel of this.listeners.keys()) {
            this.attachSupabaseChannel(channel);
          }
          this.notifyHealthListeners();
          return;
        }
      }

      if (cfg.wsEnabled) {
        this.transportMode = 'local-ws';
        if (this.listeners.size > 0) {
          this.ensureLocalWsConnected();
        }
        this.notifyHealthListeners();
        return;
      }

      this.transportMode = 'disabled';
      this.notifyHealthListeners();
    } catch {
      this.transportMode = 'disabled';
      this.notifyHealthListeners();
    }
  }

  private attachSupabaseChannel(channel: string): void {
    if (!this.supabaseClient) return;
    if (this.supabaseChannels.has(channel)) return;

    this.supabaseChannelStates.set(channel, 'connecting');
    const topic = `tn:${channel}`;
    const rtChannel = this.supabaseClient
      .channel(topic, {
        config: {
          broadcast: { self: false },
        },
      })
      .on('broadcast', { event: 'enterprise' }, (msg) => {
        const payload = msg?.payload as EnterpriseWsEvent | undefined;
        if (payload) {
          this.dispatchChannelEvent(channel, payload);
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          this.supabaseChannelStates.set(channel, 'connected');
          this.notifyHealthListeners(channel);
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          this.supabaseChannelStates.set(channel, 'degraded');
          this.notifyHealthListeners(channel);
        }
      });

    this.supabaseChannels.set(channel, rtChannel);
  }

  private detachSupabaseChannel(channel: string): void {
    const existing = this.supabaseChannels.get(channel);
    this.supabaseChannelStates.delete(channel);
    if (!existing || !this.supabaseClient) return;
    this.supabaseChannels.delete(channel);
    void this.supabaseClient.removeChannel(existing).catch(() => undefined);
  }

  private ensureLocalWsConnected(): void {
    if (typeof window === 'undefined') return;
    if (this.transportMode !== 'local-ws') return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN ||
        this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }
    if (this.isConnecting) return;

    this.isConnecting = true;

    try {
      const url = this.getWsUrl();
      if (!url) {
        this.isConnecting = false;
        return;
      }
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        this.isConnecting = false;
        this.everConnected = true;
        this.consecutiveFailures = 0;
        this.reconnectDelayMs = 1000;
        for (const channel of this.listeners.keys()) {
          this.sendRaw({ type: 'enterprise:subscribe', channel });
        }
        this.notifyHealthListeners();
      };

      socket.onmessage = (msg) => {
        try {
          const event = JSON.parse(String(msg.data)) as EnterpriseWsEvent;
          if (!event || !event.channel) return;
          this.dispatchChannelEvent(event.channel, event);
        } catch {
          // Ignore non-JSON frames
        }
      };

      socket.onclose = () => {
        this.isConnecting = false;
        this.ws = null;
        if (!this.everConnected) {
          this.consecutiveFailures += 1;
          if (this.consecutiveFailures >= 3) {
            this.transportMode = 'disabled';
            this.notifyHealthListeners();
            return;
          }
        }
        this.notifyHealthListeners();
        this.scheduleReconnect();
      };

      socket.onerror = () => {
        this.isConnecting = false;
        this.notifyHealthListeners();
      };
    } catch {
      this.isConnecting = false;
      this.notifyHealthListeners();
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (
      this.transportMode !== 'local-ws' ||
      this.listeners.size === 0 ||
      this.reconnectTimer
    ) {
      return;
    }
    const delay = this.reconnectDelayMs;
    this.reconnectDelayMs = Math.min(8000, this.reconnectDelayMs * 2);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.ensureLocalWsConnected();
    }, delay);
  }

  private sendRaw(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  getActiveTransportMode(): string {
    return this.transportMode;
  }

  /**
   * Returns true only when the active realtime transport (Supabase Realtime channel or Local WS)
   * is currently healthy and connected for the given channel.
   */
  isChannelRealtimeHealthy(channel?: string): boolean {
    if (this.transportMode === 'local-ws') {
      return Boolean(this.ws && this.ws.readyState === WebSocket.OPEN);
    }
    if (this.transportMode === 'supabase-realtime') {
      if (channel) {
        return this.supabaseChannelStates.get(channel) === 'connected';
      }
      if (this.supabaseChannelStates.size === 0) return true;
      for (const state of this.supabaseChannelStates.values()) {
        if (state !== 'connected') return false;
      }
      return true;
    }
    return false;
  }

  onTransportHealthChange(listener: (channel?: string) => void): () => void {
    this.healthListeners.add(listener);
    return () => {
      this.healthListeners.delete(listener);
    };
  }

  /**
   * Immediately applies an authoritative room snapshot returned by the server's HTTP API
   * for the acting client without waiting for the realtime broadcast round-trip.
   */
  publishLocalRoomSnapshot(
    snapshot: LocalRoomSnapshotPayload | null,
    roomIdOverride?: string
  ): void {
    const roomId = (roomIdOverride || snapshot?.id || '').trim();
    if (!roomId) return;
    const channel = `room:${roomId}`;
    this.dispatchChannelEvent(channel, {
      type: 'enterprise:room_snapshot',
      channel,
      roomId,
      payload: snapshot,
    });
  }

  /**
   * Immediately clears local room and active lobby views on the acting client
   * when a room is deleted via HTTP.
   */
  publishLocalRoomDeleted(roomId: string): void {
    const cleanId = roomId.trim();
    if (!cleanId) return;
    const roomChannel = `room:${cleanId}`;
    this.dispatchChannelEvent(roomChannel, {
      type: 'enterprise:room_deleted',
      channel: roomChannel,
      roomId: cleanId,
    });
    for (const ch of Array.from(this.listeners.keys())) {
      if (ch === 'lobby:updates' || ch.startsWith('lobby:game:')) {
        this.dispatchChannelEvent(ch, {
          type: 'enterprise:lobby_removed',
          channel: ch,
          roomId: cleanId,
        });
      }
    }
  }

  subscribe(channel: string, listener: ChannelListener): () => void {
    let set = this.listeners.get(channel);
    const isNewChannel = !set;
    if (!set) {
      set = new Set();
      this.listeners.set(channel, set);
    }
    set.add(listener);

    const cached = this.lastEventByChannel.get(channel);
    if (cached) {
      queueMicrotask(() => listener(cached));
    }

    if (this.transportMode === 'unknown') {
      void this.resolveTransport();
    } else if (this.transportMode === 'supabase-realtime') {
      if (isNewChannel) {
        this.attachSupabaseChannel(channel);
      }
    } else if (this.transportMode === 'local-ws') {
      this.ensureLocalWsConnected();
      if (isNewChannel && this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.sendRaw({ type: 'enterprise:subscribe', channel });
      }
    }

    return () => {
      const current = this.listeners.get(channel);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.listeners.delete(channel);
        this.lastEventByChannel.delete(channel);
        if (channel.startsWith('room:')) {
          this.roomVersionGuard.resetRoom(channel.slice('room:'.length));
        }
        if (this.transportMode === 'supabase-realtime') {
          this.detachSupabaseChannel(channel);
        } else if (this.transportMode === 'local-ws') {
          this.sendRaw({ type: 'enterprise:unsubscribe', channel });
        }
      }
    };
  }
}

export const enterpriseWsClient = new EnterpriseWsClient();
