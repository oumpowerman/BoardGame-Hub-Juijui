import {
  collection,
  doc,
  getDocs,
  Timestamp,
  updateDoc,
  writeBatch,
} from '../../services/roomPersistenceBridge';
import { db } from '../config';
import { FirestorePlayer, FirestoreRoom } from './types';
import { PlayableGameSlug } from '../../config/gameSlugs';
import { buildDefaultLobbyWerewolfState } from '../../utils/werewolfEngine';
import { buildDefaultLobbyAyutthayaState } from '../../utils/ayutthayaEngine';
import { buildDefaultLobbyOutbreakState } from '../../utils/outbreak/outbreakMapAndSetup';

export const ROOM_INACTIVITY_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours from last activity
export const EMPTY_ROOM_INACTIVITY_TTL_MS = 15 * 60 * 1000; // 15 minutes for abandoned 0-player rooms

export function buildRoomActivityTimestamps(nowMs: number = Date.now()) {
  const expireMs = nowMs + ROOM_INACTIVITY_TTL_MS;
  return {
    updatedAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(expireMs).toISOString(),
    ttlExpireAt: Timestamp.fromMillis(expireMs),
  };
}

/**
 * Returns only the initial default fields needed for the specific `gameId`
 * being created, keeping the Firestore room document compact and free of
 * unrelated fields from the other 9 games.
 */
export function buildInitialGameScopedRoomFields(
  gameId: PlayableGameSlug,
  hostUid: string
): Partial<Omit<FirestoreRoom, 'id'>> {
  switch (gameId) {
    case 'cheese-thief':
      return {
        cheeseStolen: false,
        enableFallMouse: false,
        followerIds: [],
        ctIpadConnected: false,
        ctRoundNumber: 0,
        ctScores: { [hostUid]: 0 },
        ctRoundScores: {},
        ctWinsCount: { [hostUid]: 0 },
        ctThiefCount: { [hostUid]: 0 },
        ctSessionSummaryOpen: false,
      };
    case 'insider':
      return {
        wordCategory: 'all',
        wordCategoryLabel: 'สุ่มทุกหมวดหมู่',
        secretWord: '',
        insiderEyesOpen: false,
        quizDurationSeconds: 180,
        elapsedQuizSeconds: 0,
        guesserPlayerId: '',
        guesserPlayerName: '',
        masterLastSignal: '',
        masterSignalCount: 0,
        guesserVoteResult: '',
        guesserYesVotes: 0,
        guesserNoVotes: 0,
      };
    case 'undercover':
      return {
        undercoverCategory: 'all',
        undercoverCategoryLabel: 'สุ่มทุกหมวดหมู่',
        enableMrWhite: false,
        clueDurationSeconds: 45,
        undercoverRoundNumber: 1,
      };
    case 'detective-club':
      return {
        dcRoundNumber: 1,
        dcCardRound: 1,
        dcDiscussionDurationSeconds: 120,
        dcScores: { [hostUid]: 0 },
      };
    case 'avalon':
      return {
        avalonTargetPlayers: 5,
        avalonRoleMode: 'auto',
        avalonEnableMerlin: true,
        avalonEnableAssassin: true,
        avalonEnablePercival: true,
        avalonEnableMorgana: true,
        avalonEnableMordred: false,
        avalonEnableOberon: false,
      };
    case 'hues-cues':
      return {
        hcIpadConnected: false,
        hcRoundNumber: 0,
        hcUsedTileIds: [],
        hcGuesses: {},
        hcScores: { [hostUid]: 0 },
        hcRoundScores: {},
      };
    case 'dying-message':
      return {
        dmIpadConnected: false,
        dmSpeakerMode: 'ipad',
        dmRoundNumber: 1,
        dmCategory: 'all',
        dmEnableDetective: true,
        dmEnableDoctor: true,
        dmEnableAccomplice: true,
        dmDebateDurationSeconds: 180,
        dmEvidenceRounds: [],
        dmDoctorSkillUsed: false,
        dmScores: { [hostUid]: 0 },
      };
    case 'saboteur':
      return {
        sabIpadConnected: false,
        sabSpeakerMode: 'ipad',
        sabTotalRounds: 3,
        sabEnableBoss: true,
        sabEnableProfiteer: true,
        sabEnableGeologist: true,
        sabRoundNumber: 1,
        sabGoldScores: { [hostUid]: 0 },
      };
    case 'dead-last':
      return {
        dlIpadConnected: false,
        dlSpeakerMode: 'ipad',
        dlCollusionDurationSeconds: 90,
        dlRoundNumber: 0,
        dlScores: { [hostUid]: 0 },
      };
    case 'doraemon':
      return {
        doraemonTurnIndex: 0,
        doraemonTotalDrawnCount: 0,
      };
    case 'werewolf-night':
      return {
        ipadConnected: false,
        speakerMode: 'ipad',
        gameState: buildDefaultLobbyWerewolfState(
          5,
          0,
          5
        ) as unknown as Record<string, unknown>,
      };
    case 'catan-frontier':
      return {
        ipadConnected: false,
        speakerMode: 'ipad',
        gameState: buildDefaultLobbyAyutthayaState(
          0,
          Math.floor(Math.random() * 9000000) + 1000000
        ) as unknown as Record<string, unknown>,
      };
    case 'outbreak-district':
      return {
        ipadConnected: false,
        speakerMode: 'ipad',
        gameState: buildDefaultLobbyOutbreakState('quick', 4, 0) as unknown as Record<
          string,
          unknown
        >,
      };
  }
}

export function getRoomLastActivityMs(room: Partial<FirestoreRoom>): number {
  const updatedMs = room.updatedAt ? Date.parse(room.updatedAt) : Number.NaN;
  if (!Number.isNaN(updatedMs)) return updatedMs;
  const createdMs = room.createdAt ? Date.parse(room.createdAt) : Number.NaN;
  if (!Number.isNaN(createdMs)) return createdMs;
  return Date.now();
}

export function isRoomExpired(
  room: Partial<FirestoreRoom>,
  nowMs: number = Date.now()
): boolean {
  const inactiveMs = nowMs - getRoomLastActivityMs(room);
  const playerCount = Number(room.playerCount ?? 1);
  if (playerCount <= 0 && inactiveMs >= EMPTY_ROOM_INACTIVITY_TTL_MS) {
    return true;
  }
  return inactiveMs >= ROOM_INACTIVITY_TTL_MS;
}

export const BOT_NAMES = [
  'หนูมีมี่ (บอทเสริมโต๊ะ)',
  'หนูจอร์จ (บอทเสริมโต๊ะ)',
  'หนูเบคอน (บอทเสริมโต๊ะ)',
  'หนูสายฟ้า (บอทเสริมโต๊ะ)',
  'หนูขนมปัง (บอทเสริมโต๊ะ)',
  'หนูเชดดาร์ (บอทเสริมโต๊ะ)',
  'หนูพุดดิ้ง (บอทเสริมโต๊ะ)',
];

export function generate4DigitCode(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

export async function syncRoomPlayerCount(roomId: string): Promise<number> {
  const playersSnap = await getDocs(collection(db, 'rooms', roomId, 'players'));
  const count = playersSnap.size;
  await updateDoc(doc(db, 'rooms', roomId), {
    playerCount: count,
    ...buildRoomActivityTimestamps(),
  });
  return count;
}

/**
 * Checks if a player seat should be automatically controlled by the system
 * (either a practice bot or a pulled friend seat not matching the current user).
 */
export function isAutoControlledSeat(
  player: FirestorePlayer,
  activeUid: string
): boolean {
  return (
    player.id.startsWith('bot_') ||
    (player.isFriendSeat === true && player.id !== activeUid)
  );
}

/**
 * Ensures a room has at least `minPlayers` (default 4) before dealing cards,
 * automatically adding practice bots in a single batch commit if fewer players are seated.
 */
export async function ensureMinimumPlayersWithBots(
  roomId: string,
  minPlayers: number = 4
): Promise<Array<FirestorePlayer & { docId: string }>> {
  const playersRef = collection(db, 'rooms', roomId, 'players');
  const playersSnap = await getDocs(playersRef);
  const players = playersSnap.docs.map((d) => ({
    docId: d.id,
    ...(d.data() as FirestorePlayer),
  }));

  if (players.length < minPlayers) {
    const needed = minPlayers - players.length;
    const batch = writeBatch(db);
    const addedBots: Array<FirestorePlayer & { docId: string }> = [];
    const nowIso = new Date().toISOString();

    for (let k = 0; k < needed; k++) {
      const botId = `bot_${Date.now()}_${k}_${Math.floor(Math.random() * 1000)}`;
      const botName = BOT_NAMES[(players.length + k) % BOT_NAMES.length];
      const botData: FirestorePlayer = {
        id: botId,
        name: botName,
        isHost: false,
        isReady: true,
        joinedAt: nowIso,
      };
      batch.set(doc(db, 'rooms', roomId, 'players', botId), botData);
      addedBots.push({ docId: botId, ...botData });
    }
    await batch.commit();
    return [...players, ...addedBots];
  }

  return players;
}
