import { doc, updateDoc } from '../../services/roomPersistenceBridge';
import { db } from '../config';
import { FirestoreRoom } from './types';

export interface UnifiedSpeakerState {
  isIpadConnected: boolean;
  speakerMode: 'ipad' | 'host';
}

export interface LegacySpeakerFieldMap {
  ipadConnectedKey?: 'ctIpadConnected' | 'dmIpadConnected' | 'sabIpadConnected' | 'dlIpadConnected' | 'hcIpadConnected';
  speakerModeKey?: 'dmSpeakerMode' | 'sabSpeakerMode' | 'dlSpeakerMode';
}

/**
 * Dual-Read resolver for iPad connection & GM speaker mode.
 * Reads standard envelope fields (`ipadConnected`, `speakerMode`) first and falls back to
 * legacy per-game fields (`sab*`, `dl*`, `dm*`, `ct*`, `hc*`) for 100% backward compatibility.
 */
export function resolveUnifiedSpeakerState(
  room: FirestoreRoom,
  legacy?: LegacySpeakerFieldMap
): UnifiedSpeakerState {
  const legacyIpadVal = legacy?.ipadConnectedKey
    ? Boolean((room as unknown as Record<string, unknown>)[legacy.ipadConnectedKey])
    : false;
  const isIpadConnected = Boolean(room.ipadConnected || legacyIpadVal);

  const legacySpeakerVal = legacy?.speakerModeKey
    ? (room as unknown as Record<string, unknown>)[legacy.speakerModeKey]
    : undefined;

  const rawSpeakerMode = room.speakerMode ?? legacySpeakerVal;
  const speakerMode: 'ipad' | 'host' =
    rawSpeakerMode === 'host' ? 'host' : 'ipad';

  return {
    isIpadConnected,
    speakerMode,
  };
}

/**
 * Dual-Write helper to register an iPad Central Board connection on both
 * standard envelope fields (`ipadConnected`, `ipadLastSeen`, `speakerMode`)
 * and optional legacy game-specific fields.
 */
export async function registerUnifiedIpadBoard(
  roomId: string,
  legacy?: LegacySpeakerFieldMap
): Promise<void> {
  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    ipadConnected: true,
    ipadLastSeen: nowIso,
    speakerMode: 'ipad',
    updatedAt: nowIso,
  };
  if (legacy?.ipadConnectedKey) {
    payload[legacy.ipadConnectedKey] = true;
  }
  if (legacy?.speakerModeKey) {
    payload[legacy.speakerModeKey] = 'ipad';
  }
  await updateDoc(doc(db, 'rooms', roomId), payload);
}

/**
 * Dual-Write helper to switch GM speaker routing ('ipad' | 'host') on both
 * standard envelope field (`speakerMode`) and optional legacy game-specific field.
 */
export async function updateUnifiedSpeakerMode(
  roomId: string,
  mode: 'ipad' | 'host',
  legacy?: LegacySpeakerFieldMap
): Promise<void> {
  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    speakerMode: mode,
    updatedAt: nowIso,
  };
  if (legacy?.speakerModeKey) {
    payload[legacy.speakerModeKey] = mode;
  }
  await updateDoc(doc(db, 'rooms', roomId), payload);
}
