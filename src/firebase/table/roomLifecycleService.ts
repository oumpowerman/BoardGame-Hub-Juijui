import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  Unsubscribe,
  writeBatch,
} from '../../services/roomPersistenceBridge';
import {
  db,
  handleFirestoreError,
  OperationType,
  ensureAuthUser,
} from '../config';
import { UserProfile } from '../userService';
import { FirestoreRoom, FirestorePlayer } from './types';
import {
  BOT_NAMES,
  buildInitialGameScopedRoomFields,
  buildRoomActivityTimestamps,
  generate4DigitCode,
  isRoomExpired,
  syncRoomPlayerCount,
} from './roomHelpers';
import { recordFriendPlayedWith } from '../../utils/friendSortUtils';
import {
  PlayableGameSlug,
  buildDefaultTableRoomName,
} from '../../config/gameSlugs';
import {
  buildRoomCapacityReachedMessage,
  getEffectivePackageTiers,
  resolveHostRoomCapacitySpec,
} from '../../utils/packageEntitlement';
import { UserProfile as HostUserProfile } from '../userService';

const cleaningRoomIds = new Set<string>();

function createCapacityError(roomData: FirestoreRoom): Error {
  const msg = buildRoomCapacityReachedMessage({
    currentMaxPlayers: Number(roomData.maxPlayers) || 6,
    gameRuleMaxPlayers: Number(roomData.gameRuleMaxPlayers) || 0,
    hostTierId: roomData.hostTierId,
    hostTierName: roomData.hostTierName,
    hostTierMaxSeats: roomData.hostTierMaxSeats,
    tiers: getEffectivePackageTiers(),
  });
  const err = new Error(msg);
  err.name = 'RoomCapacityGateError';
  return err;
}

export async function cleanupSingleExpiredRoom(roomId: string): Promise<void> {
  if (!roomId || cleaningRoomIds.has(roomId)) return;
  cleaningRoomIds.add(roomId);
  try {
    await deleteTableRoom(roomId);
  } catch (err) {
    console.warn(`Could not clean up expired room ${roomId}:`, err);
  } finally {
    cleaningRoomIds.delete(roomId);
  }
}

export async function cleanupExpiredRooms(): Promise<void> {
  try {
    const snap = await getDocs(
      query(collection(db, 'rooms'), orderBy('createdAt', 'asc'), limit(40))
    );
    const nowMs = Date.now();
    for (const roomDoc of snap.docs) {
      const data = roomDoc.data() as Omit<FirestoreRoom, 'id'>;
      if (isRoomExpired(data, nowMs)) {
        await cleanupSingleExpiredRoom(roomDoc.id);
      }
    }
  } catch (error) {
    console.warn('Error sweeping expired rooms:', error);
  }
}

// 0. Clean up any existing rooms hosted by this user (Enforce 1 Room per Host)
export async function cleanupHostPreviousRooms(
  hostId: string,
  keepRoomId?: string
): Promise<void> {
  if (!hostId) return;
  try {
    const q = query(collection(db, 'rooms'), where('hostId', '==', hostId));
    const snap = await getDocs(q);
    for (const roomDoc of snap.docs) {
      if (keepRoomId && roomDoc.id === keepRoomId) continue;
      await deleteTableRoom(roomDoc.id);
    }
  } catch (error) {
    console.warn('Error cleaning up previous host rooms:', error);
  }
}

// 0.5 Leave Room (Guest removes seat; Host closes & deletes the room)
export async function leaveOrCloseTableRoom(
  roomId: string,
  hostId: string
): Promise<void> {
  const user = await ensureAuthUser();
  if (user.uid === hostId) {
    await deleteTableRoom(roomId);
    await cleanupHostPreviousRooms(user.uid);
  } else {
    await removePlayer(roomId, user.uid);
  }
}

// 1. Create a Table Room (Core Room Envelope + Game-Scoped Initial Defaults)
export async function createTableRoom(
  hostName: string,
  gameId: PlayableGameSlug = 'cheese-thief',
  customRoomName?: string,
  maxPlayers: number = 8
): Promise<FirestoreRoom> {
  const user = await ensureAuthUser();

  // Enforce 1 active room per host: remove any older rooms created by this host
  await cleanupHostPreviousRooms(user.uid);

  const roomCode = generate4DigitCode();
  const roomId = `room_${Date.now()}_${roomCode}`;
  const roomPath = `rooms/${roomId}`;
  const cleanHost = hostName.trim() || 'โฮสต์โต๊ะ';
  const capacitySpec = resolveHostRoomCapacitySpec(maxPlayers);

  const defaultName = buildDefaultTableRoomName(gameId, cleanHost);

  const roomData: Omit<FirestoreRoom, 'id'> = {
    roomCode,
    roomName: customRoomName?.trim() || defaultName,
    gameId,
    hostId: user.uid,
    hostName: cleanHost,
    status: 'lobby',
    nightHour: 0,
    stolenHour: 0,
    winnerTeam: 'in_progress',
    playerCount: 1,
    maxPlayers: capacitySpec.effectiveMaxPlayers,
    gameRuleMaxPlayers: capacitySpec.gameRuleMaxPlayers,
    hostTierId: capacitySpec.hostTierId,
    hostTierName: capacitySpec.hostTierName,
    hostTierMaxSeats: capacitySpec.hostTierMaxSeats,
    createdAt: new Date().toISOString(),
    ...buildInitialGameScopedRoomFields(gameId, user.uid),
    ...buildRoomActivityTimestamps(),
  };

  try {
    await setDoc(doc(db, 'rooms', roomId), roomData);

    const storedAvatar =
      typeof window !== 'undefined'
        ? localStorage.getItem('tabletop_player_avatar') || undefined
        : undefined;
    const playerData: FirestorePlayer = {
      id: user.uid,
      name: cleanHost,
      ...(storedAvatar ? { avatarUrl: storedAvatar } : {}),
      isHost: true,
      isReady: true,
      joinedAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'rooms', roomId, 'players', user.uid), playerData);

    void cleanupExpiredRooms();

    return { id: roomId, ...roomData };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, roomPath);
  }
}

// 1.5 Real-time sync of active room capacity when host redeems an upgraded coupon in-lobby
export async function syncHostActiveRoomCapacity(
  roomId: string,
  hostUser?: HostUserProfile | null
): Promise<number | null> {
  if (!roomId) return null;
  try {
    const roomRef = doc(db, 'rooms', roomId);
    const snap = await getDoc(roomRef);
    if (!snap.exists()) return null;
    const roomData = snap.data() as FirestoreRoom;
    const gameRuleMax =
      Number(roomData.gameRuleMaxPlayers) ||
      Math.max(Number(roomData.maxPlayers) || 8, 10);
    const spec = resolveHostRoomCapacitySpec(gameRuleMax, hostUser);

    if (
      roomData.maxPlayers !== spec.effectiveMaxPlayers ||
      roomData.hostTierId !== spec.hostTierId ||
      roomData.hostTierMaxSeats !== spec.hostTierMaxSeats
    ) {
      await updateDoc(roomRef, {
        maxPlayers: spec.effectiveMaxPlayers,
        gameRuleMaxPlayers: spec.gameRuleMaxPlayers,
        hostTierId: spec.hostTierId,
        hostTierName: spec.hostTierName,
        hostTierMaxSeats: spec.hostTierMaxSeats,
        ...buildRoomActivityTimestamps(),
      });
    }
    return spec.effectiveMaxPlayers;
  } catch {
    return null;
  }
}

// 2. Find Room by 4-Digit Code
export async function findRoomByCode(
  code: string
): Promise<FirestoreRoom | null> {
  await ensureAuthUser();
  const trimmed = code.trim();
  const path = 'rooms';

  try {
    const q = query(
      collection(db, 'rooms'),
      where('roomCode', '==', trimmed),
      limit(5)
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;

    const nowMs = Date.now();
    for (const docSnap of snap.docs) {
      const data = docSnap.data() as Omit<FirestoreRoom, 'id'>;
      if (isRoomExpired(data, nowMs)) {
        void cleanupSingleExpiredRoom(docSnap.id);
        continue;
      }
      return { id: docSnap.id, ...data };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// 2.5 Find Room by Document ID or 4-Digit Code (with fallback extraction from room_timestamp_CODE)
export async function findRoomByIdOrCode(
  roomOrCode: string,
  fallbackCode?: string
): Promise<FirestoreRoom | null> {
  await ensureAuthUser();
  const primary = (roomOrCode || '').trim();
  const secondary = (fallbackCode || '').trim();
  if (!primary && !secondary) return null;

  // 1. If a 4-digit code was explicitly provided as primary or secondary, try 4-digit lookup first
  const candidate4Digit =
    primary.length === 4 && /^[a-zA-Z0-9]{4}$/.test(primary)
      ? primary.toUpperCase()
      : secondary.length === 4 && /^[a-zA-Z0-9]{4}$/.test(secondary)
      ? secondary.toUpperCase()
      : null;

  // 2. If primary looks like a full document ID (e.g. room_1733_1234), try direct document fetch first
  if (primary.length > 4) {
    try {
      const snap = await getDoc(doc(db, 'rooms', primary));
      if (snap.exists()) {
        const data = snap.data() as Omit<FirestoreRoom, 'id'>;
        if (!isRoomExpired(data, Date.now())) {
          return { id: snap.id, ...data };
        }
        void cleanupSingleExpiredRoom(snap.id);
      }
    } catch {
      // Fallback to code lookup below
    }
  }

  if (candidate4Digit) {
    const byCode = await findRoomByCode(candidate4Digit);
    if (byCode) return byCode;
  }

  // 3. Extract trailing _XXXX from room_timestamp_XXXX if present
  const suffixMatch = primary.match(/_([a-zA-Z0-9]{4})$/);
  if (suffixMatch?.[1]) {
    return findRoomByCode(suffixMatch[1].toUpperCase());
  }

  return null;
}

// 3. Join Table Room by Room ID
export async function joinTableRoom(
  roomId: string,
  playerName: string,
  avatarUrl?: string
): Promise<FirestorePlayer> {
  const user = await ensureAuthUser();
  const playerPath = `rooms/${roomId}/players/${user.uid}`;
  const effectiveAvatar =
    avatarUrl ||
    (typeof window !== 'undefined'
      ? localStorage.getItem('tabletop_player_avatar') || undefined
      : undefined);

  try {
    const [roomSnap, playersSnap, playerDoc] = await Promise.all([
      getDoc(doc(db, 'rooms', roomId)),
      getDocs(collection(db, 'rooms', roomId, 'players')),
      getDoc(doc(db, 'rooms', roomId, 'players', user.uid)),
    ]);

    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    if (!roomSnap.exists() || !roomData || isRoomExpired(roomData)) {
      if (roomSnap.exists()) {
        void cleanupSingleExpiredRoom(roomId);
      }
      const expiredErr = new Error(
        'ห้องนี้หมดอายุการใช้งานเนื่องจากไม่มีการเคลื่อนไหวเกินเวลาที่กำหนด และถูกยุบเรียบร้อยแล้ว'
      );
      expiredErr.name = 'RoomExpiredError';
      throw expiredErr;
    }

    const existingPlayers = playersSnap.docs.map(
      (d) => d.data() as FirestorePlayer
    );
    const effectiveRoomMax = Math.max(2, Number(roomData.maxPlayers) || 8);

    // Enforce Host Package Room Capacity when a new player attempts to join
    if (!playerDoc.exists() && existingPlayers.length >= effectiveRoomMax) {
      throw createCapacityError(roomData);
    }

    const hasSeatedHumanHost = existingPlayers.some(
      (p) =>
        p.id === roomData?.hostId &&
        !p.id.startsWith('bot_') &&
        !p.isFriendSeat
    );

    const shouldBecomeHost =
      roomData?.hostId === user.uid || !hasSeatedHumanHost;

    if (playerDoc.exists()) {
      const existing = playerDoc.data() as FirestorePlayer;
      const updatedName = playerName.trim() || existing.name;
      const updates: Partial<FirestorePlayer> = {
        name: updatedName,
        isReady: true,
        isFriendSeat: false,
        ...(shouldBecomeHost ? { isHost: true } : {}),
      };
      if (effectiveAvatar) updates.avatarUrl = effectiveAvatar;
      await updateDoc(doc(db, 'rooms', roomId, 'players', user.uid), updates);
      if (shouldBecomeHost && roomData && roomData.hostId !== user.uid) {
        await updateDoc(doc(db, 'rooms', roomId), {
          hostId: user.uid,
          hostName: updatedName,
          ...buildRoomActivityTimestamps(),
        });
      }
      await syncRoomPlayerCount(roomId);
      return {
        ...existing,
        ...updates,
        ...(effectiveAvatar ? { avatarUrl: effectiveAvatar } : {}),
      };
    }

    const cleanName = playerName.trim() || `ผู้เล่น ${user.uid.slice(0, 4)}`;
    const playerData: FirestorePlayer = {
      id: user.uid,
      name: cleanName,
      ...(effectiveAvatar ? { avatarUrl: effectiveAvatar } : {}),
      isHost: shouldBecomeHost,
      isReady: true,
      isFriendSeat: false,
      joinedAt: new Date().toISOString(),
    };

    await setDoc(doc(db, 'rooms', roomId, 'players', user.uid), playerData);
    if (shouldBecomeHost && roomData && roomData.hostId !== user.uid) {
      await updateDoc(doc(db, 'rooms', roomId), {
        hostId: user.uid,
        hostName: cleanName,
        ...buildRoomActivityTimestamps(),
      });
    }
    await syncRoomPlayerCount(roomId);
    return playerData;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === 'RoomCapacityGateError' ||
        error.name === 'RoomExpiredError')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, playerPath);
  }
}

// 3.5 Detach current device's player seat when switching to dedicated iPad Central Board mode
export async function detachPlayerSeatForIpadMode(
  roomId: string
): Promise<void> {
  const user = await ensureAuthUser();
  try {
    const playerRef = doc(db, 'rooms', roomId, 'players', user.uid);
    const playerSnap = await getDoc(playerRef);
    if (playerSnap.exists()) {
      await deleteDoc(playerRef);
    }

    // If this device was the host and there is another human player seated, transfer host to them
    const [roomSnap, playersSnap] = await Promise.all([
      getDoc(doc(db, 'rooms', roomId)),
      getDocs(collection(db, 'rooms', roomId, 'players')),
    ]);

    if (roomSnap.exists()) {
      const roomData = roomSnap.data() as FirestoreRoom;
      const remainingPlayers = playersSnap.docs.map(
        (d) => d.data() as FirestorePlayer
      );
      if (roomData.hostId === user.uid) {
        const nextHuman = remainingPlayers.find(
          (p) =>
            !p.id.startsWith('bot_') && !p.isFriendSeat && p.id !== user.uid
        );
        if (nextHuman) {
          await updateDoc(doc(db, 'rooms', roomId, 'players', nextHuman.id), {
            isHost: true,
          });
          await updateDoc(doc(db, 'rooms', roomId), {
            hostId: nextHuman.id,
            hostName: nextHuman.name,
            updatedAt: new Date().toISOString(),
          });
        }
      }
      await syncRoomPlayerCount(roomId);
    }
  } catch (error) {
    console.warn('Could not detach iPad seat:', error);
  }
}

// 4. Pull an Accepted Friend directly into the Room
export async function addFriendToRoomSeat(
  roomId: string,
  friend: UserProfile
): Promise<FirestorePlayer> {
  const playerPath = `rooms/${roomId}/players/${friend.uid}`;
  try {
    const [roomSnap, playersSnap] = await Promise.all([
      getDoc(doc(db, 'rooms', roomId)),
      getDocs(collection(db, 'rooms', roomId, 'players')),
    ]);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    const existingPlayers = playersSnap.docs.map(
      (d) => d.data() as FirestorePlayer
    );
    const alreadySeated = existingPlayers.some((p) => p.id === friend.uid);
    const effectiveRoomMax = Math.max(2, Number(roomData?.maxPlayers) || 8);

    if (
      !alreadySeated &&
      roomData &&
      existingPlayers.length >= effectiveRoomMax
    ) {
      throw createCapacityError(roomData);
    }

    const friendPlayer: FirestorePlayer = {
      id: friend.uid,
      name: friend.accountName,
      ...(friend.avatarUrl ? { avatarUrl: friend.avatarUrl } : {}),
      isHost: false,
      isReady: true,
      isFriendSeat: true,
      joinedAt: new Date().toISOString(),
    };
    await setDoc(
      doc(db, 'rooms', roomId, 'players', friend.uid),
      friendPlayer
    );
    await syncRoomPlayerCount(roomId);
    recordFriendPlayedWith(friend.uid);
    return friendPlayer;
  } catch (error) {
    if (error instanceof Error && error.name === 'RoomCapacityGateError') {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, playerPath);
  }
}

// 5. Toggle Ready State
export async function togglePlayerReady(
  roomId: string,
  isReady: boolean
): Promise<void> {
  const user = await ensureAuthUser();
  const path = `rooms/${roomId}/players/${user.uid}`;
  try {
    await updateDoc(doc(db, 'rooms', roomId, 'players', user.uid), {
      isReady,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// 6. Add Practice Tablemate (Enforces host package room capacity)
export async function addPracticeTablemate(
  roomId: string
): Promise<FirestorePlayer> {
  const botId = `bot_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  const botName = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];
  const botData: FirestorePlayer = {
    id: botId,
    name: botName,
    isHost: false,
    isReady: true,
    joinedAt: new Date().toISOString(),
  };
  try {
    const [roomSnap, playersSnap] = await Promise.all([
      getDoc(doc(db, 'rooms', roomId)),
      getDocs(collection(db, 'rooms', roomId, 'players')),
    ]);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    const existingPlayers = playersSnap.docs.map(
      (d) => d.data() as FirestorePlayer
    );
    const effectiveRoomMax = Math.max(2, Number(roomData?.maxPlayers) || 8);

    if (roomData && existingPlayers.length >= effectiveRoomMax) {
      throw createCapacityError(roomData);
    }

    await setDoc(doc(db, 'rooms', roomId, 'players', botId), botData);
    await syncRoomPlayerCount(roomId);
    return botData;
  } catch (error) {
    if (error instanceof Error && error.name === 'RoomCapacityGateError') {
      throw error;
    }
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `rooms/${roomId}/players/${botId}`
    );
  }
}

// 7. Remove Player / Bot Tablemate
export async function removePlayer(
  roomId: string,
  playerId: string
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'rooms', roomId, 'players', playerId));
    await syncRoomPlayerCount(roomId);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `rooms/${roomId}/players/${playerId}`
    );
  }
}

// 8. Delete Room completely (Single Batch Commit)
export async function deleteTableRoom(roomId: string): Promise<void> {
  try {
    try {
      const invitesSnap = await getDocs(
        query(collection(db, 'room_invites'), where('roomId', '==', roomId))
      );
      if (!invitesSnap.empty) {
        const invBatch = writeBatch(db);
        for (const invDoc of invitesSnap.docs) {
          invBatch.delete(doc(db, 'room_invites', invDoc.id));
        }
        await invBatch.commit();
      }
    } catch {
      // Best-effort invite cleanup
    }
    await deleteDoc(doc(db, 'rooms', roomId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `rooms/${roomId}`);
  }
}

// 9. Reset Room to Play Again (Game-Scoped Reset back to Step 1 Lobby in Single Batch Commit)
export async function resetRoomToPlayAgain(roomId: string): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  const playersRef = collection(db, 'rooms', roomId, 'players');

  try {
    const [roomSnap, playersSnap] = await Promise.all([
      getDoc(roomRef),
      getDocs(playersRef),
    ]);
    const roomData = roomSnap.data() as FirestoreRoom | undefined;
    const gameId = roomData?.gameId ?? 'cheese-thief';
    const batch = writeBatch(db);

    for (const d of playersSnap.docs) {
      const playerReset: Record<string, unknown> = {
        isReady: true,
        roleAcknowledged: false,
        voteTargetId: '',
      };
      if (gameId === 'cheese-thief') {
        Object.assign(playerReset, {
          isFollower: false,
          diceHour: 0,
          secondaryDiceHour: 0,
          rolledDicePair: [],
          hasGrabbedCheese: false,
          peekedTargetId: '',
          peekedTargetName: '',
          peekedDiceValue: 0,
        });
      } else if (gameId === 'insider') {
        Object.assign(playerReset, {
          guesserJudgmentVote: '',
        });
      }
      batch.update(doc(db, 'rooms', roomId, 'players', d.id), playerReset);
    }

    const roomReset: Record<string, unknown> = {
      status: 'lobby',
      nightHour: 0,
      stolenHour: 0,
      winnerTeam: 'none',
      accusedPlayerId: '',
      ...buildRoomActivityTimestamps(),
    };

    if (gameId === 'cheese-thief') {
      Object.assign(roomReset, {
        cheeseStolen: false,
        followerIds: [],
      });
    } else if (gameId === 'insider') {
      Object.assign(roomReset, {
        secretWord: '',
        insiderEyesOpen: false,
        elapsedQuizSeconds: 0,
        guesserPlayerId: '',
        guesserPlayerName: '',
        masterLastSignal: '',
        masterSignalCount: 0,
        guesserVoteResult: '',
        guesserYesVotes: 0,
        guesserNoVotes: 0,
      });
    } else if (gameId === 'hues-cues') {
      Object.assign(roomReset, {
        hcRoundNumber: 0,
        hcSecretTileId: '',
        hcCandidateTileIds: [],
        hcUsedTileIds: [],
        hcGuesses: {},
        hcRoundScores: {},
        hcClue1: '',
        hcClue2: '',
      });
    }

    batch.update(roomRef, roomReset);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

// 10. Real-Time Listener for Active Rooms (Per-Game Sharded when gameId is provided; Auto-sweeps expired rooms)
export function listenToActiveRooms(
  onUpdate: (rooms: FirestoreRoom[]) => void,
  gameId?: string
): Unsubscribe {
  const q = gameId
    ? query(
        collection(db, 'rooms'),
        where('gameId', '==', gameId),
        orderBy('createdAt', 'desc'),
        limit(30)
      )
    : query(
        collection(db, 'rooms'),
        orderBy('createdAt', 'desc'),
        limit(30)
      );
  return onSnapshot(
    q,
    (snap) => {
      const nowMs = Date.now();
      const activeRooms: FirestoreRoom[] = [];
      for (const d of snap.docs) {
        const room = {
          id: d.id,
          ...(d.data() as Omit<FirestoreRoom, 'id'>),
        };
        if (isRoomExpired(room, nowMs)) {
          void cleanupSingleExpiredRoom(room.id);
        } else {
          activeRooms.push(room);
        }
      }
      onUpdate(activeRooms);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, 'rooms');
    }
  );
}

// 11. Real-Time Listener for a Single Room (Auto-disbands if inactive >24h)
export function listenToRoom(
  roomId: string,
  onUpdate: (room: FirestoreRoom | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'rooms', roomId),
    (snap) => {
      if (snap.exists()) {
        const room: FirestoreRoom = {
          id: snap.id,
          ...(snap.data() as Omit<FirestoreRoom, 'id'>),
        };
        if (isRoomExpired(room)) {
          void cleanupSingleExpiredRoom(snap.id);
          onUpdate(null);
          return;
        }
        onUpdate(room);
      } else {
        onUpdate(null);
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `rooms/${roomId}`);
    }
  );
}

// 12. Real-Time Listener for Players in a Room
export function listenToRoomPlayers(
  roomId: string,
  onUpdate: (players: FirestorePlayer[]) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'rooms', roomId, 'players'),
    (snap) => {
      const list = snap.docs.map((d) => d.data() as FirestorePlayer);
      onUpdate(list);
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `rooms/${roomId}/players`);
    }
  );
}

// 13. Update Player Avatar in Room Seats
export async function updatePlayerAvatarInRoom(
  roomId: string,
  playerId: string,
  avatarUrl: string
): Promise<void> {
  const playerRef = doc(db, 'rooms', roomId, 'players', playerId);
  try {
    await updateDoc(playerRef, { avatarUrl });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}/players/${playerId}`);
  }
}

