/**
 * Monotonic per-room version guard for client-side real-time synchronization.
 *
 * Ensures that when the acting client applies an authoritative HTTP response
 * immediately (version N+1), the subsequent WebSocket/Supabase Broadcast echo
 * (version N+1) or any delayed out-of-order packet (version <= N) is dropped
 * silently without triggering redundant React re-renders or state rewinds.
 */
export class RoomVersionGuard {
  private lastVersionByRoom = new Map<string, number>();

  /**
   * Returns true if the incoming snapshot should be applied to room listeners.
   * Non-numeric or non-positive versions pass through safely for backward compatibility.
   */
  shouldAcceptSnapshot(roomId: string, version: unknown): boolean {
    const cleanId = roomId.trim();
    if (!cleanId) return true;

    if (typeof version !== 'number' || !Number.isFinite(version) || version <= 0) {
      return true;
    }

    const prev = this.lastVersionByRoom.get(cleanId);
    if (prev !== undefined && version <= prev) {
      return false;
    }

    this.lastVersionByRoom.set(cleanId, version);
    return true;
  }

  getVersion(roomId: string): number | undefined {
    return this.lastVersionByRoom.get(roomId.trim());
  }

  resetRoom(roomId: string): void {
    const cleanId = roomId.trim();
    if (cleanId) {
      this.lastVersionByRoom.delete(cleanId);
    }
  }

  clearAll(): void {
    this.lastVersionByRoom.clear();
  }
}
