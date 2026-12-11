import express from 'express';
import {
  type AuthenticatedRequest,
  type createAuthMiddlewares,
} from '../authGuard.ts';
import {
  evaluateHostRoomEntitlement,
  getCommercialConfig,
} from '../commercialRepository.ts';
import {
  type RoomBatchOp,
  commitRoomBatch,
  createOrReplaceRoom,
  deleteRoom,
  deleteRoomPlayer,
  findRoomByCode,
  getRoomFull,
  listLobbyRoomsPaginated,
  patchRoom,
  upsertRoomPlayer,
} from '../roomRepository.ts';
import { buildRoomCapacityReachedMessage } from '../../../src/config/packageTierLimits.ts';
import { enterpriseWsHub } from '../wsHub.ts';

type EnterpriseAuthMiddlewares = ReturnType<typeof createAuthMiddlewares>;

export function createRoomRoutes(
  middlewares: Pick<EnterpriseAuthMiddlewares, 'optionalAuth'>
): express.Router {
  const router = express.Router();
  const { optionalAuth } = middlewares;

  router.get('/lobby/rooms', async (req, res) => {
    try {
      const result = await listLobbyRoomsPaginated({
        gameId: req.query.gameId ? String(req.query.gameId) : undefined,
        hostId: req.query.hostId ? String(req.query.hostId) : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
        page: Number(req.query.page) || 1,
        pageSize: Number(req.query.pageSize) || 30,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Lobby list failed' });
    }
  });

  router.get('/lobby/rooms/by-code/:code', async (req, res) => {
    try {
      const header = await findRoomByCode(req.params.code);
      if (!header) {
        res.status(404).json({ error: 'ไม่พบห้องที่ระบุ' });
        return;
      }
      const full = await getRoomFull(header.id);
      res.json(full ? full.room : header);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Lookup failed' });
    }
  });

  router.get('/rooms/:roomId', async (req, res) => {
    try {
      const full = await getRoomFull(req.params.roomId);
      if (!full) {
        res.status(404).json({ error: 'ไม่พบห้อง' });
        return;
      }
      res.json(full);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Room fetch failed' });
    }
  });

  router.put('/rooms/:roomId', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const payload = { ...(req.body || {}) };
      const existing = await getRoomFull(req.params.roomId);
      if (!existing && payload.gameId) {
        const entitlement = await evaluateHostRoomEntitlement({
          hostUid: typeof payload.hostId === 'string' ? payload.hostId : undefined,
          gameId: String(payload.gameId),
          actor: req.actor,
        });
        if (!entitlement.allowed) {
          res.status(403).json({
            error: entitlement.reason || 'เกมนี้ถูกล็อกในแพ็กเกจปัจจุบัน',
            code: 'GAME_LOCKED_FOR_TIER',
            tierId: entitlement.tierId,
          });
          return;
        }
        const rawGameMax =
          typeof payload.gameRuleMaxPlayers === 'number'
            ? payload.gameRuleMaxPlayers
            : typeof payload.maxPlayers === 'number'
            ? payload.maxPlayers
            : 8;
        payload.gameRuleMaxPlayers = rawGameMax;
        payload.hostTierId = entitlement.tierId;
        payload.hostTierName = entitlement.tierName;
        payload.hostTierMaxSeats = entitlement.maxSeats;
        if (!entitlement.isSuperAdmin && typeof payload.maxPlayers === 'number') {
          payload.maxPlayers = Math.min(
            rawGameMax,
            Math.max(2, entitlement.maxSeats)
          );
        }
      }

      const { doc, header } = await createOrReplaceRoom(
        req.params.roomId,
        payload
      );
      enterpriseWsHub.broadcastLobbyUpsert(header);
      enterpriseWsHub.broadcastRoomUpdate(doc);
      res.json(doc);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Room create failed' });
    }
  });

  router.patch('/rooms/:roomId', async (req, res) => {
    try {
      const { expectedVersion, ...updates } = req.body || {};
      const result = await patchRoom(
        req.params.roomId,
        updates,
        typeof expectedVersion === 'number' ? expectedVersion : undefined
      );
      if (!result) {
        res.status(404).json({ error: 'ไม่พบห้อง' });
        return;
      }
      if (result.conflict) {
        res.status(409).json({ conflict: true, current: result.doc });
        return;
      }
      if (result.lobbyChanged) {
        enterpriseWsHub.broadcastLobbyUpsert(result.header);
      }
      enterpriseWsHub.broadcastRoomUpdate(result.doc);
      res.json(result.doc);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Room patch failed' });
    }
  });

  router.delete('/rooms/:roomId', async (req, res) => {
    try {
      const { gameId } = await deleteRoom(req.params.roomId);
      enterpriseWsHub.broadcastLobbyRemoved(req.params.roomId, gameId);
      enterpriseWsHub.broadcastRoomDeleted(req.params.roomId);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Room delete failed' });
    }
  });

  router.put('/rooms/:roomId/players/:playerId', async (req, res) => {
    try {
      const existing = await getRoomFull(req.params.roomId);
      if (!existing) {
        res.status(404).json({ error: 'ไม่พบห้อง' });
        return;
      }
      const isAlreadySeated = Boolean(existing.players[req.params.playerId]);
      const currentSeatedCount = Object.keys(existing.players).length;
      const roomMaxPlayers = Math.max(2, Number(existing.room.maxPlayers) || 8);

      if (!isAlreadySeated && currentSeatedCount >= roomMaxPlayers) {
        const cfg = await getCommercialConfig();
        const errMessage = buildRoomCapacityReachedMessage({
          currentMaxPlayers: roomMaxPlayers,
          gameRuleMaxPlayers: Number(existing.room.gameRuleMaxPlayers) || 0,
          hostTierId:
            typeof existing.room.hostTierId === 'string'
              ? existing.room.hostTierId
              : undefined,
          hostTierName:
            typeof existing.room.hostTierName === 'string'
              ? existing.room.hostTierName
              : undefined,
          hostTierMaxSeats:
            typeof existing.room.hostTierMaxSeats === 'number'
              ? existing.room.hostTierMaxSeats
              : undefined,
          tiers: cfg.packageTiers,
        });
        res.status(403).json({
          error: errMessage,
          code: 'ROOM_CAPACITY_FULL',
        });
        return;
      }

      const merge = req.query.merge === 'true';
      const result = await upsertRoomPlayer(
        req.params.roomId,
        req.params.playerId,
        req.body || {},
        merge
      );
      if (!result) {
        res.status(404).json({ error: 'ไม่พบห้อง' });
        return;
      }
      if (result.lobbyChanged) {
        enterpriseWsHub.broadcastLobbyUpsert(result.header);
      }
      enterpriseWsHub.broadcastRoomUpdate(result.doc);
      res.json(result.doc);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Player upsert failed' });
    }
  });

  router.delete('/rooms/:roomId/players/:playerId', async (req, res) => {
    try {
      const result = await deleteRoomPlayer(
        req.params.roomId,
        req.params.playerId
      );
      if (result) {
        if (result.lobbyChanged) {
          enterpriseWsHub.broadcastLobbyUpsert(result.header);
        }
        enterpriseWsHub.broadcastRoomUpdate(result.doc);
      }
      res.json({ ok: true, doc: result ? result.doc : null });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Player delete failed' });
    }
  });

  router.post('/rooms/batch', async (req, res) => {
    try {
      const ops = Array.isArray(req.body?.ops) ? (req.body.ops as RoomBatchOp[]) : [];
      const expectedVersions =
        req.body?.expectedVersions &&
        typeof req.body.expectedVersions === 'object' &&
        !Array.isArray(req.body.expectedVersions)
          ? (req.body.expectedVersions as Record<string, number>)
          : undefined;

      const batchResult = await commitRoomBatch(ops, expectedVersions);
      if (batchResult.conflict) {
        res.status(409).json({
          conflict: true,
          roomId: batchResult.conflictedRoomId,
          current: batchResult.conflictDoc,
        });
        return;
      }

      const { touchedRoomIds, deletedRoomIds, deletedRooms, touchedRooms } =
        batchResult;
      for (const item of deletedRooms) {
        enterpriseWsHub.broadcastLobbyRemoved(item.id, item.gameId);
        enterpriseWsHub.broadcastRoomDeleted(item.id);
      }
      for (const item of touchedRooms) {
        if (item.lobbyChanged) {
          enterpriseWsHub.broadcastLobbyUpsert(item.header);
        }
        enterpriseWsHub.broadcastRoomUpdate(item.doc);
      }
      res.json({
        ok: true,
        touchedRoomIds,
        deletedRoomIds,
        snapshots: touchedRooms.map((item) => item.doc),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Batch commit failed' });
    }
  });

  return router;
}
