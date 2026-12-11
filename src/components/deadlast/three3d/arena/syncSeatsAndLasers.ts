import * as THREE from 'three';
import {
  getDeadLastColorMeta,
  getDeadLastTargetScore,
} from '../../../../data/deadLastData';
import { FirestorePlayer, FirestoreRoom } from '../../../../firebase/tableService';
import { getEliminationReasonLabelTh } from '../../../../utils/deadLastEngine';
import {
  PlayerSeat3DHandle,
  create3DLaserBeamAssembly,
  create3DPlayerSeatPlinth,
} from '../deadLast3DModels';
import {
  DeadLast3DCameraFraming,
  computeDeadLast3DSeatPositions,
} from '../useDeadLastOrbitGestures';
import { DeadLastArenaSceneContext } from './arenaFrameAnimator';

export interface SeatsAndLasersSyncResult {
  focalWorldTarget: THREE.Vector3 | null;
}

export function buildSeatsRenderKey({
  room,
  players,
}: {
  room: FirestoreRoom;
  players: FirestorePlayer[];
}): string {
  const pKey = players
    .map(
      (p) =>
        `${p.id}:${p.name}:${p.dlColorId || ''}:${
          p.dlVoteTargetId ? 1 : 0
        }:${p.dlShowdownChoice ? 1 : 0}:${room.dlScores?.[p.id] ?? 0}`
    )
    .join('|');
  const aliveKey = (room.dlAliveIds || []).join(',');
  const voteKey = room.dlLastVoteResult
    ? `${room.dlLastVoteResult.turnNumber}_${JSON.stringify(
        room.dlLastVoteResult.votes
      )}_${JSON.stringify(room.dlLastVoteResult.eliminated)}`
    : '';
  const ambushKey = (room.dlPendingAmbushers || [])
    .map((a) => a.ambusherId)
    .join(',');
  return `${room.status}__${room.dlRoundNumber || 1}__${
    room.dlVoteTurnNumber || 1
  }__${pKey}__${aliveKey}__${voteKey}__${ambushKey}__${room.dlWinnerId || ''}`;
}

export function syncSeatsAndLasers(
  ctx: DeadLastArenaSceneContext,
  {
    room,
    players,
    applyResponsiveFraming,
  }: {
    room: FirestoreRoom;
    players: FirestorePlayer[];
    applyResponsiveFraming: (
      aspect: number,
      playerCount?: number,
      phaseStatus?: string,
      forceSnap?: boolean
    ) => DeadLast3DCameraFraming;
  }
): SeatsAndLasersSyncResult {
  ctx.activeSeats.forEach((s) => {
    ctx.seatsGroup.remove(s.root);
    s.disposeSeat();
  });
  ctx.activeSeats = [];

  ctx.activeLasers.forEach((l) => {
    ctx.lasersGroup.remove(l.root);
    l.disposeBeam();
  });
  ctx.activeLasers = [];

  const playerCount = Math.max(players.length, 1);
  const framing = applyResponsiveFraming(
    ctx.camera.aspect,
    Math.max(playerCount, 4),
    room.status,
    false
  );
  if (Math.abs(ctx.camera.fov - framing.fov) > 0.05) {
    ctx.camera.fov = framing.fov;
    ctx.camera.updateProjectionMatrix();
  }

  const seatCoords = computeDeadLast3DSeatPositions(
    playerCount,
    framing.seatRingRadius
  );
  const aliveSet = new Set(room.dlAliveIds || []);
  const scores = room.dlScores || {};
  const targetScore = room.dlTargetScore || getDeadLastTargetScore(players.length);
  const lastVote = room.dlLastVoteResult;
  const isRevealingVotes =
    room.status === 'dl_vote_reveal' || room.status === 'dl_ambush_revenge';
  const elimMap = new Map(
    (lastVote?.eliminated || []).map((e) => [e.playerId, e.reason])
  );
  const ambusherSet = new Set(
    (room.dlPendingAmbushers || []).map((a) => a.ambusherId)
  );
  const topTargetSet = new Set(lastVote?.targetIds || []);

  // Calculate total laser count so we know exact Beat 3 impact delay
  const rawVoteEntries =
    isRevealingVotes && lastVote?.votes
      ? Object.entries(lastVote.votes).filter(
          ([, target]) => Boolean(target) && target !== 'AMBUSH'
        )
      : [];
  const lastBeamDelay =
    rawVoteEntries.length > 0
      ? 0.36 + Math.min((rawVoteEntries.length - 1) * 0.065, 0.48)
      : 0.15;
  const impactBeatDelay = isRevealingVotes
    ? Number((lastBeamDelay + 0.28).toFixed(2))
    : 0;

  const maxAnisotropy = ctx.renderer.capabilities.getMaxAnisotropy();
  const seatHandleById = new Map<string, PlayerSeat3DHandle>();

  players.forEach((player, idx) => {
    const coord = seatCoords[idx] || {
      index: idx,
      angleRad: 0,
      x: 0,
      z: framing.seatRingRadius,
      facingYaw: Math.PI,
    };

    const rawVote = isRevealingVotes ? lastVote?.votes?.[player.id] : null;
    const votedAmbush = rawVote === 'AMBUSH';
    const votedTargetPlayer =
      rawVote && rawVote !== 'AMBUSH'
        ? players.find((p) => p.id === rawVote) || null
        : null;

    const elimReason = elimMap.get(player.id);
    const eliminationLabelTh = elimReason
      ? getEliminationReasonLabelTh(elimReason)
      : null;

    const roundPayoutBars =
      room.dlRoundSummary?.payouts?.[player.id] ||
      room.dlShowdownResult?.payouts?.[player.id] ||
      [];
    const roundGainPts =
      room.status === 'dl_round_end'
        ? roundPayoutBars.reduce((s, v) => s + v, 0)
        : 0;

    const isGrandChampion =
      room.status === 'dl_game_over' &&
      (room.dlWinnerId === player.id || (!room.dlWinnerId && idx === 0));

    const seatHandle = create3DPlayerSeatPlinth(player, {
      seatIndex: idx,
      x: coord.x,
      z: coord.z,
      facingYaw: coord.facingYaw,
      seatScale: framing.seatScale,
      score: scores[player.id] ?? 0,
      targetScore,
      isAlive: aliveSet.has(player.id),
      hasLockedVote:
        room.status === 'dl_showdown'
          ? Boolean(player.dlShowdownChoice)
          : Boolean(player.dlVoteTargetId),
      isRevealingVotes,
      votedTargetPlayer,
      votedAmbush,
      incomingVoteCount: lastVote?.tally?.[player.id] ?? 0,
      isTopTarget: isRevealingVotes && topTargetSet.has(player.id),
      isAmbushSurvivor:
        isRevealingVotes &&
        (ambusherSet.has(player.id) ||
          (votedAmbush && topTargetSet.has(player.id))),
      eliminationLabelTh: isRevealingVotes ? eliminationLabelTh : null,
      roundGainPts,
      isGrandChampion,
      cardFlipDelay: isRevealingVotes ? Math.min(idx * 0.045, 0.36) : 0,
      impactBeatDelay,
      maxAnisotropy,
    });

    ctx.seatsGroup.add(seatHandle.root);
    ctx.activeSeats.push(seatHandle);
    seatHandleById.set(player.id, seatHandle);
  });

  // Build Beat 2 clockwise 3D laser targeting beams during vote reveal & ambush revenge
  if (isRevealingVotes && lastVote?.votes) {
    const sortedVoters = Object.entries(lastVote.votes).sort(
      ([idA], [idB]) => {
        const idxA = seatHandleById.get(idA)?.seatIndex ?? 99;
        const idxB = seatHandleById.get(idB)?.seatIndex ?? 99;
        return idxA - idxB;
      }
    );

    let beamOrder = 0;
    for (const [voterId, targetId] of sortedVoters) {
      if (!targetId || targetId === 'AMBUSH') continue;
      const fromSeat = seatHandleById.get(voterId);
      const toSeat = seatHandleById.get(targetId);
      if (!fromSeat || !toSeat) continue;

      const voterPlayer = players.find((p) => p.id === voterId);
      const voterCol = getDeadLastColorMeta(voterPlayer?.dlColorId);
      const isTargetHit = topTargetSet.has(targetId);

      const beamHandle = create3DLaserBeamAssembly({
        id: `laser3d_${voterId}_${targetId}`,
        fromPos: fromSeat.cardOriginWorld,
        toPos: toSeat.plinthTargetWorld,
        colorHex: voterCol.hex,
        isTargetHit,
        delay: 0.36 + Math.min(beamOrder * 0.065, 0.48),
      });

      ctx.lasersGroup.add(beamHandle.root);
      ctx.activeLasers.push(beamHandle);
      beamOrder += 1;
    }
  }

  // Update phase focal target for subtle automatic camera pan
  let focalSeat: PlayerSeat3DHandle | undefined;
  if (room.status === 'dl_ambush_revenge') {
    focalSeat = ctx.activeSeats.find((s) => s.isAmbushSurvivor);
  } else if (room.status === 'dl_vote_reveal') {
    focalSeat = ctx.activeSeats.find((s) => s.isTopTarget);
  } else if (room.status === 'dl_game_over') {
    focalSeat = ctx.activeSeats.find((s) => s.isGrandChampion);
  } else if (room.status === 'dl_round_end') {
    const winnerId = Object.keys(room.dlRoundSummary?.payouts || {}).find(
      (pid) => (room.dlRoundSummary?.payouts?.[pid]?.length ?? 0) > 0
    );
    if (winnerId) {
      focalSeat = seatHandleById.get(winnerId);
    }
  }

  return {
    focalWorldTarget: focalSeat ? focalSeat.basePos.clone() : null,
  };
}
