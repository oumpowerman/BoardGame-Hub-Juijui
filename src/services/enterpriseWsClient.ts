export interface EnterpriseWsEvent {
  type: string;
  channel?: string;
  roomId?: string;
  code?: string;
  payload?: unknown;
}

type ChannelListener = (event: EnterpriseWsEvent) => void;

class EnterpriseWsClient {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<ChannelListener>>();
  private lastEventByChannel = new Map<string, EnterpriseWsEvent>();
  private reconnectDelayMs = 1000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private isConnecting = false;

  private getWsUrl(): string {
    if (typeof window === 'undefined') return '';
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}`;
  }

  private ensureConnected(): void {
    if (typeof window === 'undefined') return;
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
        this.reconnectDelayMs = 1000;
        for (const channel of this.listeners.keys()) {
          this.sendRaw({ type: 'enterprise:subscribe', channel });
        }
      };

      socket.onmessage = (msg) => {
        try {
          const event = JSON.parse(String(msg.data)) as EnterpriseWsEvent;
          if (!event || !event.type || !event.type.startsWith('enterprise:')) {
            return;
          }
          const ch = event.channel;
          if (!ch) return;
          if (
            event.type === 'enterprise:room_snapshot' ||
            event.type === 'enterprise:commercial_config' ||
            event.type === 'enterprise:license_updated' ||
            event.type === 'enterprise:lobby_snapshot'
          ) {
            this.lastEventByChannel.set(ch, event);
          } else if (event.type === 'enterprise:room_deleted') {
            this.lastEventByChannel.delete(ch);
          }

          const subs = this.listeners.get(ch);
          if (subs) {
            subs.forEach((cb) => {
              try {
                cb(event);
              } catch {
                // Isolate listener exceptions
              }
            });
          }
        } catch {
          // Ignore non-JSON frames
        }
      };

      socket.onclose = () => {
        this.isConnecting = false;
        this.ws = null;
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
    if (this.listeners.size === 0 || this.reconnectTimer) return;
    const delay = this.reconnectDelayMs;
    this.reconnectDelayMs = Math.min(8000, this.reconnectDelayMs * 2);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.ensureConnected();
    }, delay);
  }

  private sendRaw(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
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

    this.ensureConnected();
    if (isNewChannel && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.sendRaw({ type: 'enterprise:subscribe', channel });
    }

    return () => {
      const current = this.listeners.get(channel);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) {
        this.listeners.delete(channel);
        this.lastEventByChannel.delete(channel);
        this.sendRaw({ type: 'enterprise:unsubscribe', channel });
      }
    };
  }
}

export const enterpriseWsClient = new EnterpriseWsClient();
