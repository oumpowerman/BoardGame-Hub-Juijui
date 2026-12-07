import {
  collection,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  updateDoc,
  writeBatch,
} from '../../../services/roomPersistenceBridge';
import {
  db,
  ensureAuthUser,
  handleFirestoreError,
  OperationType,
} from '../../config';
import { FirestorePlayer, FirestoreRoom, PlayerRoleCard } from '../types';
import {
  buildRoomActivityTimestamps,
  ensureMinimumPlayersWithBots,
  isAutoControlledSeat,
} from '../roomHelpers';
import {
  buildAvalonRoleDeck,
  validateAvalonManualRoles,
} from './avalonHelpers';

export interface AvalonSettingsPayload {
  targetPlayers?: number;
  roleMode?: 'auto' | 'manual';
  enableMerlin?: boolean;
  enableAssassin?: boolean;
  enablePercival?: boolean;
  enableMorgana?: boolean;
  enableMordred?: boolean;
  enableOberon?: boolean;
}

/**
 * A-1. Update Lobby Configuration
 */
export async function updateAvalonLobbySettings(
  roomId: string,
  settings: AvalonSettingsPayload
): Promise<void> {
  try {
    const updateData: Record<string, unknown> = {
      ...buildRoomActivityTimestamps(),
    };
    if (settings.targetPlayers !== undefined) {
      updateData.avalonTargetPlayers = settings.targetPlayers;
    }
    if (settings.roleMode !== undefined) {
      updateData.avalonRoleMode = settings.roleMode;
    }
    if (settings.enableMerlin !== undefined) {
      updateData.avalonEnableMerlin = settings.enableMerlin;
    }
    if (settings.enableAssassin !== undefined) {
      updateData.avalonEnableAssassin = settings.enableAssassin;
    }
    if (settings.enablePercival !== undefined) {
      updateData.avalonEnablePercival = settings.enablePercival;
    }
    if (settings.enableMorgana !== undefined) {
      updateData.avalonEnableMorgana = settings.enableMorgana;
    }
    if (settings.enableMordred !== undefined) {
      updateData.avalonEnableMordred = settings.enableMordred;
    }
    if (settings.enableOberon !== undefined) {
      updateData.avalonEnableOberon = settings.enableOberon;
    }

    await updateDoc(doc(db, 'rooms', roomId), updateData);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * A-1.5. Set or claim manual role for a player (resets their ready flag so conflicts are re-checked)
 */
export async function setPlayerAvalonRole(
  roomId: string,
  playerId: string,
  role: PlayerRoleCard
): Promise<void> {
  const roomRef = doc(db, 'rooms', roomId);
  const playerRef = doc(db, 'rooms', roomId, 'players', playerId);

  try {
    await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) throw new Error('Room not found');
      const room = roomSnap.data() as FirestoreRoom;

      const filteredReadyIds = (room.avalonRoleReadyIds || []).filter(
        (uid) => uid !== playerId
      );

      tx.update(playerRef, {
        role,
        roleAcknowledged: false,
      });

      if (room.status === 'avalon_role_reveal') {
        tx.update(roomRef, {
          avalonRoleReadyIds: filteredReadyIds,
          ...buildRoomActivityTimestamps(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.UPDATE,
      `rooms/${roomId}/players/${playerId}`
    );
  }
}

/**
 * A-2. Start Avalon Game & Assign Secret Roles (supports auto & manual modes)
 */
export async function startAvalonGame(roomId: string): Promise<void> {
  const user = await ensureAuthUser();
  const roomRef = doc(db, 'rooms', roomId);

  try {
    const roomSnap = await getDoc(roomRef);
    if (!roomSnap.exists()) throw new Error('Room not found');
    const room = roomSnap.data() as FirestoreRoom;

    const players = await ensureMinimumPlayersWithBots(roomId, 5);
    const totalPlayers = Math.min(10, players.length);
    const roleMode = room.avalonRoleMode || 'auto';

    const combinedRoles = buildAvalonRoleDeck(room, totalPlayers);
    for (let i = combinedRoles.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [combinedRoles[i], combinedRoles[j]] = [
        combinedRoles[j],
        combinedRoles[i],
      ];
    }

    // Prefer a human starting leader when available
    const hostUid = room.hostId || user.uid;
    const humanPlayers = players.filter(
      (p) => !isAutoControlledSeat(p, hostUid)
    );
    const leaderPool = humanPlayers.length > 0 ? humanPlayers : players;
    const startingLeader =
      leaderPool[Math.floor(Math.random() * leaderPool.length)];

    // Pre-mark auto-controlled bot seats as ready for role reveal
    const initialReadyIds = players
      .filter((p) => isAutoControlledSeat(p, hostUid))
      .map((p) => p.id);

    const batch = writeBatch(db);

    batch.update(roomRef, {
      status: 'avalon_role_reveal',
      avalonLeaderId: startingLeader.id,
      avalonCurrentQuestIndex: 0,
      avalonProposedTeamIds: [],
      avalonTeamVotes: {},
      avalonRejectedTeamsCount: 0,
      avalonQuestVotes: {},
      avalonQuestResults: [],
      avalonGoodWinsCount: 0,
      avalonEvilWinsCount: 0,
      avalonAssassinationTargetId: '',
      avalonAssassinationSuccess: false,
      avalonRoleReadyIds: initialReadyIds,
      avalonVoteHistory: [],
      avalonPendingNextStatus: '',
      avalonPendingNextLeaderId: '',
      avalonWinReason: '',
      avalonEloRecorded: false,
      winnerTeam: 'in_progress',
      ...buildRoomActivityTimestamps(),
    });

    for (let i = 0; i < players.length; i++) {
      const player = players[i];
      const playerRef = doc(db, 'rooms', roomId, 'players', player.id);
      const isBot = isAutoControlledSeat(player, hostUid);
      const assignedRole =
        roleMode === 'auto' || isBot
          ? combinedRoles[i]
          : player.role || combinedRoles[i];

      batch.update(playerRef, {
        role: assignedRole,
        roleAcknowledged: isBot,
        avalonTeamVoteChoice: '',
        avalonQuestVoteChoice: '',
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
  }
}

/**
 * A-3. Acknowledge Secret Role (Atomic Ready Gate).
 * Marks only the calling player ready; automatically transitions the room to
 * `avalon_team_selection` once ALL human players are ready (and Manual Pick has zero conflicts).
 */
export async function acknowledgeAvalonRole(
  roomId: string,
  playerId: string
): Promise<{ advanced: boolean; manualConflictMessage?: string }> {
  const roomRef = doc(db, 'rooms', roomId);
  const playerRef = doc(db, 'rooms', roomId, 'players', playerId);

  try {
    const playersSnap = await getDocs(
      collection(db, 'rooms', roomId, 'players')
    );
    const players = playersSnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
    })) as FirestorePlayer[];

    return await runTransaction(db, async (tx) => {
      const roomSnap = await tx.get(roomRef);
      if (!roomSnap.exists()) throw new Error('Room not found');
      const room = roomSnap.data() as FirestoreRoom;

      if (room.status !== 'avalon_role_reveal') {
        return { advanced: true };
      }

      const hostUid = room.hostId || playerId;
      const readySet = new Set<string>(room.avalonRoleReadyIds || []);
      readySet.add(playerId);

      // Ensure all auto-controlled bot seats are counted as ready
      for (const p of players) {
        if (isAutoControlledSeat(p, hostUid)) {
          readySet.add(p.id);
        }
      }

      const nextReadyIds = Array.from(readySet);
      const allPlayersReady = players.every((p) => readySet.has(p.id));

      // In manual mode, prevent advancing if duplicate/missing role conflicts exist
      let manualConflictMessage: string | undefined;
      let canAdvance = allPlayersReady;
      if (room.avalonRoleMode === 'manual') {
        const validation = validateAvalonManualRoles(room, players);
        if (!validation.isValid) {
          canAdvance = false;
          if (validation.overQuotaRoles.length > 0) {
            const first = validation.overQuotaRoles[0];
            manualConflictMessage = `พบการเลือกบทบาทซ้ำ: ${first.label} (${first.count}/${first.max} คน) กรุณาแก้ไขให้ตรงตามสำรับก่อนเริ่มเกม`;
          } else {
            manualConflictMessage =
              'จำนวนบทบาทที่เลือกในโหมดไพ่จริงยังไม่ตรงกับสัดส่วนของโต๊ะ กรุณาตรวจสอบอีกครั้ง';
          }
        }
      }

      tx.update(playerRef, {
        roleAcknowledged: true,
      });

      if (canAdvance) {
        tx.update(roomRef, {
          avalonRoleReadyIds: nextReadyIds,
          status: 'avalon_team_selection',
          ...buildRoomActivityTimestamps(),
        });
        return { advanced: true };
      }

      tx.update(roomRef, {
        avalonRoleReadyIds: nextReadyIds,
        ...buildRoomActivityTimestamps(),
      });
      return { advanced: false, manualConflictMessage };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${roomId}`);
    return { advanced: false };
  }
}

/**
 * Legacy alias preserved for zero breaking changes.
 */
export async function confirmRoleRevealedAndStartTeamSelection(
  roomId: string,
  playerId?: string
): Promise<void> {
  if (playerId) {
    await acknowledgeAvalonRole(roomId, playerId);
    return;
  }
  const user = await ensureAuthUser();
  await acknowledgeAvalonRole(roomId, user.uid);
}

/**
 * A-8. Rematch / Restart Avalon
 */
export async function rematchAvalonGame(roomId: string): Promise<void> {
  await startAvalonGame(roomId);
}
