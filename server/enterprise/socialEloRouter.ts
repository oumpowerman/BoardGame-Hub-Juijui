import express from 'express';
import {
  type AuthenticatedRequest,
  isSuperAdminEmailAllowed,
  signEnterpriseSessionToken,
  verifyFirebaseIdTokenServerSide,
  verifySupabaseAccessTokenServerSide,
} from './authGuard.ts';
import { getAllowedAdminEmails } from './commercialRepository.ts';
import {
  addInstantMutualFriendServer,
  authenticateAccountByPinServer,
  dismissRoomInviteServer,
  getSocialUserProfileServer,
  getSocialUserProfilesBatchServer,
  getUserSocialStateServer,
  isAccountNameTakenServer,
  listLeaderboardServer,
  recordGameEloUpdatesServer,
  registerOrUpdateAccountServer,
  respondFriendRequestServer,
  searchSocialUsersServer,
  sendFriendRequestServer,
  sendRoomInviteServer,
  updateAccountAvatarServer,
  updateAccountPinServer,
} from './socialEloRepository.ts';
import { migrateFirestoreBatchServer } from './firestoreMigrationService.ts';
import { enterpriseWsHub } from './wsHub.ts';

interface SocialEloRouterMiddlewares {
  optionalAuth: express.RequestHandler;
  requireAuth: express.RequestHandler;
  requireSuperAdmin: express.RequestHandler;
}

export function createSocialEloRouter(
  mw: SocialEloRouterMiddlewares
): express.Router {
  const router = express.Router();

  // 1. Check account name availability
  router.get('/users/check-name', async (req, res) => {
    try {
      const name = String(req.query.name || '').trim();
      const excludeUid = req.query.excludeUid
        ? String(req.query.excludeUid).trim()
        : undefined;
      const taken = await isAccountNameTakenServer(name, excludeUid);
      res.json({ taken });
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Check name failed' });
    }
  });

  // 2. Register or update player account (PIN or Google OAuth via Supabase Auth)
  router.post('/users/register', mw.optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      let resolvedUid = typeof body.uid === 'string' ? body.uid.trim() : '';
      let resolvedEmail = typeof body.email === 'string' ? body.email.trim() : undefined;
      let verifiedSuperAdmin = Boolean(req.actor?.isSuperAdmin);

      if (typeof body.supabaseAccessToken === 'string' && body.supabaseAccessToken.length > 30) {
        const verified = await verifySupabaseAccessTokenServerSide(body.supabaseAccessToken);
        if (verified) {
          if (!req.actor?.isSuperAdmin && !resolvedUid) {
            resolvedUid = verified.uid;
          }
          resolvedEmail = verified.email || resolvedEmail;
          const allowedAdmins = await getAllowedAdminEmails();
          verifiedSuperAdmin =
            verifiedSuperAdmin ||
            isSuperAdminEmailAllowed(verified.email, allowedAdmins);
        }
      } else if (typeof body.firebaseIdToken === 'string' && body.firebaseIdToken.length > 30) {
        const verified = await verifyFirebaseIdTokenServerSide(body.firebaseIdToken);
        if (verified) {
          if (!req.actor?.isSuperAdmin) {
            resolvedUid = verified.uid;
          }
          resolvedEmail = verified.email || resolvedEmail;
          const allowedAdmins = await getAllowedAdminEmails();
          verifiedSuperAdmin =
            verifiedSuperAdmin ||
            isSuperAdminEmailAllowed(verified.email, allowedAdmins);
        }
      }

      if (!resolvedUid) {
        res.status(400).json({ error: 'ต้องระบุรหัสผู้ใช้งาน (uid)' });
        return;
      }

      const profile = await registerOrUpdateAccountServer({
        uid: resolvedUid,
        accountName: String(body.accountName || ''),
        pin: typeof body.pin === 'string' ? body.pin : undefined,
        allowAutoSuffix: Boolean(body.allowAutoSuffix),
        email: resolvedEmail,
        avatarUrl: typeof body.avatarUrl === 'string' ? body.avatarUrl : undefined,
        friendCode:
          typeof body.friendCode === 'string' ? body.friendCode : undefined,
        friends: Array.isArray(body.friends)
          ? body.friends.map((x: unknown) => String(x)).filter(Boolean)
          : undefined,
        verifiedSuperAdmin,
      });

      const token = signEnterpriseSessionToken({
        uid: profile.uid,
        email: profile.email || '',
        isSuperAdmin: verifiedSuperAdmin,
      });

      enterpriseWsHub.broadcastSocialUpdated([profile.uid]);
      res.json({ token, profile });
    } catch (err) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'สมัครบัญชีไม่สำเร็จ' });
    }
  });

  // 3. Authenticate player by Account Name / Friend Code + 4-Digit PIN
  router.post('/users/login-pin', async (req, res) => {
    try {
      const body = req.body || {};
      const result = await authenticateAccountByPinServer({
        identifier: String(body.identifier || ''),
        pin: String(body.pin || ''),
        legacyFriendCode:
          typeof body.legacyFriendCode === 'string'
            ? body.legacyFriendCode
            : undefined,
      });

      if (result.requiresLegacyFriendCode) {
        res.status(409).json({
          requiresLegacyFriendCode: true,
          error: result.error,
        });
        return;
      }

      if (!result.profile) {
        res.status(401).json({
          notFound: Boolean(result.notFound),
          error: result.error || 'เข้าสู่ระบบไม่สำเร็จ',
        });
        return;
      }

      const token = signEnterpriseSessionToken({
        uid: result.profile.uid,
        email: result.profile.email || '',
        // Plain 4-digit player PIN never grants Super Admin privileges
        isSuperAdmin: false,
      });

      res.json({ token, profile: result.profile });
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ' });
    }
  });

  // 4. Search & lookup profiles
  router.get('/users/search', async (req, res) => {
    try {
      const q = String(req.query.q || '');
      const excludeUid = req.query.excludeUid
        ? String(req.query.excludeUid)
        : undefined;
      const items = await searchSocialUsersServer(q, excludeUid);
      res.json({ items });
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Search failed' });
    }
  });

  router.post('/users/batch', async (req, res) => {
    try {
      const uids = Array.isArray(req.body?.uids)
        ? req.body.uids.map((x: unknown) => String(x))
        : [];
      const items = await getSocialUserProfilesBatchServer(uids);
      res.json({ items });
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Batch lookup failed' });
    }
  });

  router.get('/users/:uid', async (req, res) => {
    try {
      const profile = await getSocialUserProfileServer(req.params.uid);
      if (!profile) {
        res.status(404).json({ error: 'ไม่พบบัญชีผู้เล่น' });
        return;
      }
      res.json({ profile });
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Profile fetch failed' });
    }
  });

  // 5. Update own PIN / Avatar (strict actor ownership)
  router.patch('/users/:uid/pin', mw.requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const targetUid = req.params.uid;
      if (req.actor!.uid !== targetUid && !req.actor!.isSuperAdmin) {
        res.status(403).json({ error: 'ไม่มีสิทธิ์เปลี่ยนรหัส PIN ของบัญชีอื่น' });
        return;
      }
      const updated = await updateAccountPinServer(
        targetUid,
        String(req.body?.newPin || '')
      );
      if (!updated) {
        res.status(404).json({ error: 'ไม่พบบัญชีผู้เล่น' });
        return;
      }
      enterpriseWsHub.broadcastSocialUpdated([targetUid]);
      res.json({ profile: updated });
    } catch (err) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'เปลี่ยนรหัส PIN ไม่สำเร็จ' });
    }
  });

  router.patch('/users/:uid/avatar', mw.requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const targetUid = req.params.uid;
      if (req.actor!.uid !== targetUid && !req.actor!.isSuperAdmin) {
        res.status(403).json({ error: 'ไม่มีสิทธิ์เปลี่ยนรูปโปรไฟล์ของบัญชีอื่น' });
        return;
      }
      const updated = await updateAccountAvatarServer(
        targetUid,
        String(req.body?.avatarUrl || '')
      );
      if (!updated) {
        res.status(404).json({ error: 'ไม่พบบัญชีผู้เล่น' });
        return;
      }
      enterpriseWsHub.broadcastSocialUpdated([targetUid]);
      res.json({ profile: updated });
    } catch (err) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'อัปเดตรูปโปรไฟล์ไม่สำเร็จ' });
    }
  });

  // 6. Friends & Room Invites
  router.get('/friends/state/:uid', async (req, res) => {
    try {
      const state = await getUserSocialStateServer(req.params.uid);
      res.json(state);
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Social state failed' });
    }
  });

  router.post('/friends/request', mw.requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const fromUid = req.actor!.uid;
      const toUid = String(req.body?.toUid || '').trim();
      const request = await sendFriendRequestServer({ fromUid, toUid });
      enterpriseWsHub.broadcastSocialUpdated([fromUid, toUid]);
      res.json({ request });
    } catch (err) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'ส่งคำขอเพื่อนไม่สำเร็จ' });
    }
  });

  router.post('/friends/respond', mw.requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const requestId = String(req.body?.requestId || '').trim();
      const accept = Boolean(req.body?.accept);
      const result = await respondFriendRequestServer({
        requestId,
        actorUid: req.actor!.uid,
        accept,
      });
      enterpriseWsHub.broadcastSocialUpdated([result.fromUid, result.toUid]);
      res.json(result);
    } catch (err) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'ตอบรับคำขอไม่สำเร็จ' });
    }
  });

  router.post('/friends/instant', mw.requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const targetCodeOrUid = String(req.body?.targetCodeOrUid || '').trim();
      const friend = await addInstantMutualFriendServer({
        myUid: req.actor!.uid,
        targetCodeOrUid,
        fallbackAccountName:
          typeof req.body?.fallbackAccountName === 'string'
            ? req.body.fallbackAccountName
            : undefined,
        fallbackAvatarUrl:
          typeof req.body?.fallbackAvatarUrl === 'string'
            ? req.body.fallbackAvatarUrl
            : undefined,
      });
      enterpriseWsHub.broadcastSocialUpdated([req.actor!.uid, friend.uid]);
      res.json({ friend });
    } catch (err) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'เพิ่มเพื่อนไม่สำเร็จ' });
    }
  });

  router.post('/invites', mw.requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      const fromUid = req.actor!.uid;
      const toUid = String(body.toUid || '').trim();
      if (!toUid || !body.roomId) {
        res.status(400).json({ error: 'ข้อมูลคำเชิญห้องไม่ครบถ้วน' });
        return;
      }
      const invite = await sendRoomInviteServer({
        roomId: String(body.roomId),
        roomCode: String(body.roomCode || ''),
        roomName: String(body.roomName || 'ห้องเกม'),
        gameId: body.gameId ? String(body.gameId) : undefined,
        fromUid,
        fromName: String(body.fromName || 'ผู้เล่น'),
        toUid,
      });
      enterpriseWsHub.broadcastSocialUpdated([toUid]);
      res.json({ invite });
    } catch (err) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'ส่งคำเชิญห้องไม่สำเร็จ' });
    }
  });

  router.delete('/invites/:id', mw.requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const toUid = await dismissRoomInviteServer(req.params.id, req.actor!.uid);
      if (toUid) {
        enterpriseWsHub.broadcastSocialUpdated([toUid]);
      }
      res.json({ ok: true });
    } catch (err) {
      res
        .status(400)
        .json({ error: err instanceof Error ? err.message : 'ลบคำเชิญไม่สำเร็จ' });
    }
  });

  // 7. ELO Leaderboard
  router.get('/leaderboard', async (req, res) => {
    try {
      const limit = Number(req.query.limit) || 100;
      const items = await listLeaderboardServer(limit);
      res.json({ items });
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Leaderboard error' });
    }
  });

  router.post('/leaderboard/record', mw.optionalAuth, async (req, res) => {
    try {
      const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
      const favoriteGameTitle = String(req.body?.favoriteGameTitle || 'โจรขโมยชีส');
      await recordGameEloUpdatesServer({ entries, favoriteGameTitle });
      enterpriseWsHub.broadcastLeaderboardUpdated();
      res.json({ ok: true });
    } catch (err) {
      res
        .status(500)
        .json({ error: err instanceof Error ? err.message : 'Record ELO failed' });
    }
  });

  // 8. Super Admin One-Click Firestore -> Supabase Smart Merge Migration
  router.post(
    '/admin/migrate-firestore',
    mw.requireSuperAdmin,
    async (req: AuthenticatedRequest, res) => {
      try {
        const result = await migrateFirestoreBatchServer(
          req.body || {},
          req.actor!
        );
        enterpriseWsHub.broadcastLeaderboardUpdated();
        res.json(result);
      } catch (err) {
        res.status(400).json({
          error:
            err instanceof Error
              ? err.message
              : 'ย้ายข้อมูลจาก Firestore ไม่สำเร็จ',
        });
      }
    }
  );

  return router;
}
