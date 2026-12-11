import { enterpriseFetch } from './enterpriseAuthSession';
import { enterpriseWsClient } from './enterpriseWsClient';
import {
  computeJitterMs,
  shouldTriggerWakeResync,
} from '../utils/sharedWifiThrottle';

export interface PolledRoomPayload {
  id: string;
  version: number;
  room: Record<string, unknown>;
  players: Record<string, Record<string, unknown>>;
}

interface RoomPollerEntry {
  refCount: number;
  timer: number | null;
  unsubHealth: () => void;
  wasHealthy: boolean;
  onErrors: Set<(err: Error) => void>;
}

const roomPollers = new Map<string, RoomPollerEntry>();

/**
 * Shared per-room adaptive fallback poller.
 * Automatically activates when Realtime (`supabase-realtime` or `local-ws`) is disabled,
 * degraded, or disconnected, and yields immediately when Realtime becomes healthy.
 */
export function acquireRoomAdaptivePoller(
  roomId: string,
  fetchRoom: (roomId: string) => Promise<PolledRoomPayload | null>,
  onError?: (err: Error) => void
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  let entry = roomPollers.get(roomId);
  if (!entry) {
    const channel = `room:${roomId}`;
    const newEntry: RoomPollerEntry = {
      refCount: 0,
      timer: null,
      unsubHealth: () => {},
      wasHealthy: enterpriseWsClient.isChannelRealtimeHealthy(channel),
      onErrors: new Set(),
    };

    const clearTimer = () => {
      if (newEntry.timer !== null) {
        window.clearTimeout(newEntry.timer);
        newEntry.timer = null;
      }
    };

    const runPoll = async () => {
      if (!roomPollers.has(roomId) || newEntry.refCount <= 0) return;
      if (
        typeof document !== 'undefined' &&
        document.visibilityState !== 'visible'
      ) {
        scheduleNext();
        return;
      }
      if (enterpriseWsClient.isChannelRealtimeHealthy(channel)) {
        newEntry.wasHealthy = true;
        clearTimer();
        return;
      }
      try {
        const full = await fetchRoom(roomId);
        if (roomPollers.has(roomId) && newEntry.refCount > 0) {
          enterpriseWsClient.publishLocalRoomSnapshot(full, roomId);
        }
      } catch (err) {
        const errorObj = err instanceof Error ? err : new Error(String(err));
        newEntry.onErrors.forEach((cb) => cb(errorObj));
      } finally {
        scheduleNext();
      }
    };

    const scheduleNext = (initialGrace = false) => {
      clearTimer();
      if (!roomPollers.has(roomId) || newEntry.refCount <= 0) return;
      if (enterpriseWsClient.isChannelRealtimeHealthy(channel)) {
        newEntry.wasHealthy = true;
        return;
      }
      const mode = enterpriseWsClient.getActiveTransportMode();
      const baseDelay =
        initialGrace && (mode === 'unknown' || mode === 'resolving')
          ? 1_200
          : 1_550;
      const delayMs = baseDelay + computeJitterMs(0, 350);
      newEntry.timer = window.setTimeout(() => {
        newEntry.timer = null;
        void runPoll();
      }, delayMs);
    };

    newEntry.unsubHealth = enterpriseWsClient.onTransportHealthChange(
      (changedChannel) => {
        if (changedChannel && changedChannel !== channel) return;
        const healthy = enterpriseWsClient.isChannelRealtimeHealthy(channel);
        if (healthy) {
          const recovered = !newEntry.wasHealthy;
          newEntry.wasHealthy = true;
          clearTimer();
          if (recovered) {
            void fetchRoom(roomId)
              .then((full) => {
                if (roomPollers.has(roomId) && newEntry.refCount > 0) {
                  enterpriseWsClient.publishLocalRoomSnapshot(full, roomId);
                }
              })
              .catch(() => undefined);
          }
        } else {
          newEntry.wasHealthy = false;
          if (newEntry.timer === null) {
            scheduleNext(false);
          }
        }
      }
    );

    scheduleNext(true);
    roomPollers.set(roomId, newEntry);
    entry = newEntry;
  }

  entry.refCount += 1;
  if (onError) {
    entry.onErrors.add(onError);
  }

  return () => {
    const cur = roomPollers.get(roomId);
    if (!cur) return;
    if (onError) {
      cur.onErrors.delete(onError);
    }
    cur.refCount = Math.max(0, cur.refCount - 1);
    if (cur.refCount === 0) {
      if (cur.timer !== null) {
        window.clearTimeout(cur.timer);
        cur.timer = null;
      }
      cur.unsubHealth();
      roomPollers.delete(roomId);
    }
  };
}

/**
 * Gentle fallback poller for lobby lists when Realtime transport is unavailable or degraded.
 */
export function attachLobbyAdaptivePoller(
  lobbyChannel: string,
  onRefresh: () => void
): () => void {
  if (typeof window === 'undefined') {
    return () => {};
  }

  let active = true;
  let timer: number | null = null;

  const clearPoll = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };

  const schedulePoll = (delay = 5_000) => {
    clearPoll();
    if (!active) return;
    if (enterpriseWsClient.isChannelRealtimeHealthy(lobbyChannel)) return;
    timer = window.setTimeout(() => {
      timer = null;
      if (!active) return;
      if (
        typeof document === 'undefined' ||
        document.visibilityState === 'visible'
      ) {
        if (!enterpriseWsClient.isChannelRealtimeHealthy(lobbyChannel)) {
          onRefresh();
        }
      }
      schedulePoll(5_000 + computeJitterMs(0, 1_000));
    }, delay);
  };

  const unsubHealth = enterpriseWsClient.onTransportHealthChange((ch) => {
    if (!active || (ch && ch !== lobbyChannel)) return;
    if (enterpriseWsClient.isChannelRealtimeHealthy(lobbyChannel)) {
      clearPoll();
    } else if (timer === null) {
      schedulePoll(4_500);
    }
  });

  schedulePoll(4_500);

  return () => {
    active = false;
    unsubHealth();
    clearPoll();
  };
}

export async function fetchRoomFullDirect(
  roomId: string
): Promise<PolledRoomPayload | null> {
  try {
    return await enterpriseFetch<PolledRoomPayload>(
      `/api/enterprise/rooms/${encodeURIComponent(roomId)}`
    );
  } catch (err) {
    const e = err as { status?: number };
    if (e.status === 404) return null;
    throw err;
  }
}

export function attachJitteredWakeListener(
  onWake: () => void,
  options: { minHiddenMs?: number; cooldownMs?: number } = {}
): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  let lastHiddenAt = 0;
  let lastResyncAt = Date.now();
  let jitterTimer: number | null = null;

  const scheduleWake = (isOnlineEvent: boolean) => {
    const now = Date.now();
    if (
      !shouldTriggerWakeResync(lastHiddenAt, lastResyncAt, now, {
        minHiddenMs: options.minHiddenMs ?? 2_000,
        cooldownMs: options.cooldownMs ?? 5_000,
        isOnlineEvent,
      })
    ) {
      return;
    }

    lastResyncAt = now;
    if (jitterTimer !== null) {
      window.clearTimeout(jitterTimer);
    }
    const delayMs = computeJitterMs(150, 650);
    jitterTimer = window.setTimeout(() => {
      jitterTimer = null;
      if (document.visibilityState === 'visible') {
        onWake();
      }
    }, delayMs);
  };

  const handleVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      lastHiddenAt = Date.now();
      return;
    }
    if (document.visibilityState === 'visible') {
      scheduleWake(false);
    }
  };

  const handleOnline = () => {
    if (document.visibilityState === 'visible') {
      scheduleWake(true);
    }
  };

  window.addEventListener('online', handleOnline);
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return () => {
    if (jitterTimer !== null) {
      window.clearTimeout(jitterTimer);
      jitterTimer = null;
    }
    window.removeEventListener('online', handleOnline);
    document.removeEventListener('visibilitychange', handleVisibilityChange);
  };
}
