import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import {
  getSupabaseBrowserClient,
  loadBrowserSupabaseConfig,
} from './supabaseBrowserClient';

export interface EnterpriseWsEvent {
  type: string;
  channel?: string;
  roomId?: string;
  code?: string;
  payload?: unknown;
}

type ChannelListener = (event: EnterpriseWsEvent) => void;

/**
 * Unified Realtime Client for TabletopNexus:
 *   1) Primary: Supabase Realtime Broadcast Channels (`tn:<channel>`) — works natively on Vercel Serverless!
 *   2) Fallback: Local Node WebSocket server (when running locally without Supabase keys).
 *   3) Graceful idle: Quietly stops if neither transport is available (zero console spam).
 */
class EnterpriseWsClient {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<ChannelListener>>();
  private lastEventByChannel = new Map<string, EnterpriseWsEvent>();
  private supabaseChannels = new Map<string, RealtimeChannel>();
  private supabaseClient: SupabaseClient | null = null;

  private transportMode: 'unknown' | 'resolving' | 'supabase-realtime' | 'local-ws' | 'disabled' =
    'unknown';
  private reconnectDelayMs = 1000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private isConnecting = false;
  private everConnected = false;
  private consecutiveFailures = 0;

  private getWsUrl(): string {
    if (typeof window === 'undefined') return '';
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}`;
  }

  private dispatchChannelEvent(channel: string, event: EnterpriseWsEvent): void {
    if (!event || !event.type || !event.type.startsWith('enterprise:')) {
      return;
    }
    const targetChannel = event.channel || channel;
    if (
      event.type === 'enterprise:room_snapshot' ||
      event.type === 'enterprise:commercial_config' ||
      event.type === 'enterprise:license_updated' ||
      event.type === 'enterprise:lobby_snapshot'
    ) {
      this.lastEventByChannel.set(targetChannel, event);
    } else if (event.type === 'enterprise:room_deleted') {
      this.lastEventByChannel.delete(targetChannel);
    }

    const subs = this.listeners.get(targetChannel);
    if (!subs) return;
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
          return;
        }
      }

      if (cfg.wsEnabled) {
        this.transportMode = 'local-ws';
        if (this.listeners.size > 0) {
          this.ensureLocalWsConnected();
        }
        return;
      }

      this.transportMode = 'disabled';
    } catch {
      this.transportMode = 'local-ws';
      if (this.listeners.size > 0) {
        this.ensureLocalWsConnected();
      }
    }
  }

  private attachSupabaseChannel(channel: string): void {
    if (!this.supabaseClient) return;
    if (this.supabaseChannels.has(channel)) return;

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
      .subscribe();

    this.supabaseChannels.set(channel, rtChannel);
  }

  private detachSupabaseChannel(channel: string): void {
    const existing = this.supabaseChannels.get(channel);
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
            return;
          }
        }
        this.scheduleReconnect();
      };

      socket.onerror = () => {
        this.isConnecting = false;
      };
    } catch {
      this.isConnecting = false;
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
