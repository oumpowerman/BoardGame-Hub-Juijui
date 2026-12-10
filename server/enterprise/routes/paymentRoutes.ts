import express from 'express';
import {
  type AuthenticatedRequest,
  type createAuthMiddlewares,
} from '../authGuard.ts';
import {
  appendAuditLog,
  getCommercialConfig,
  getUserByUid,
  redeemLicenseKeyAtomic,
  upsertLicensePackageByAdmin,
} from '../commercialRepository.ts';
import { enterpriseWsHub } from '../wsHub.ts';
import { parsePriceAmountFromLabel } from '../../../src/utils/promptpayQr.ts';
import {
  DuplicateSlipError,
  type PaidCoreTierId,
  checkSlipVerifyRateLimit,
  claimVerifiedSlipAtomic,
  generateAutoCouponCode,
  parseSlipDataUrl,
  releaseClaimedSlipAtomic,
  verifySlipImageWithSlipOk,
} from '../slipRepository.ts';

type EnterpriseAuthMiddlewares = ReturnType<typeof createAuthMiddlewares>;

export function createPaymentRoutes(
  middlewares: Pick<EnterpriseAuthMiddlewares, 'optionalAuth'>
): express.Router {
  const router = express.Router();
  const { optionalAuth } = middlewares;

  // Public SlipOK Slip Verification & Auto-Coupon Issuance (Parallel, Rate-Limited, Atomic Claim-First)
  router.post('/payments/verify-slip', optionalAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const forwardedFor = req.headers['x-forwarded-for'];
      const rawClientIp = Array.isArray(forwardedFor)
        ? forwardedFor[0]
        : typeof forwardedFor === 'string'
        ? forwardedFor.split(',')[0]
        : req.ip || req.socket?.remoteAddress || 'unknown';
      const clientIp = String(rawClientIp || 'unknown').trim().slice(0, 64);
      const rateKey = req.actor?.uid ? `uid:${req.actor.uid}` : `ip:${clientIp}`;
      const rateLimit = checkSlipVerifyRateLimit(rateKey);
      if (!rateLimit.allowed) {
        res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
        res.status(429).json({
          ok: false,
          errorCode: 'RATE_LIMITED',
          retryAfterSeconds: rateLimit.retryAfterSeconds,
          message: `ส่งตรวจสลิปถี่เกินไป (จำกัด 5 ครั้งต่อนาที) กรุณารออีก ${rateLimit.retryAfterSeconds} วินาทีแล้วลองใหม่`,
        });
        return;
      }

      const rawTier = String(req.body?.tierId || '').trim().toLowerCase();
      if (rawTier !== 'pro' && rawTier !== 'ultra' && rawTier !== 'enterprise') {
        res.status(400).json({ ok: false, message: 'แพ็กเกจที่เลือกไม่ถูกต้อง' });
        return;
      }
      const tierId = rawTier as PaidCoreTierId;

      const parsedImage = parseSlipDataUrl(
        String(req.body?.imageDataUrl || ''),
        typeof req.body?.mimeType === 'string' ? req.body.mimeType : undefined
      );

      const cfg = await getCommercialConfig();
      const tierOption = (cfg.packageTiers || []).find(
        (t) => String(t.id).toLowerCase() === tierId
      );
      if (!tierOption) {
        res.status(404).json({ ok: false, message: 'ไม่พบข้อมูลแพ็กเกจในระบบ' });
        return;
      }

      const expectedAmount = parsePriceAmountFromLabel(tierOption.priceLabel);
      if (expectedAmount <= 0) {
        res.status(400).json({
          ok: false,
          message: 'ไม่พบราคาตัวเลขของแพ็กเกจ กรุณาติดต่อผู้ดูแลระบบ',
        });
        return;
      }

      // 1. Call SlipOK API concurrently (non-blocking across buyers) + check amount & shop receiver
      const verifyRes = await verifySlipImageWithSlipOk({
        imageBuffer: parsedImage.buffer,
        mimeType: parsedImage.mimeType,
        extension: parsedImage.extension,
        expectedAmount,
      });

      if (!verifyRes.ok || !verifyRes.transRef) {
        res.status(400).json({
          ok: false,
          errorCode: verifyRes.errorCode || 'VERIFY_FAILED',
          message: verifyRes.message || 'ตรวจสอบสลิปไม่สำเร็จ',
        });
        return;
      }

      // 2. Atomically claim trans_ref in DB FIRST (UNIQUE constraint prevents multi-instance double-issue)
      const licenseCode = generateAutoCouponCode(tierId);
      const expiresAt = new Date(
        Date.now() + 31 * 24 * 60 * 60 * 1000
      ).toISOString();

      let slipRecord;
      try {
        slipRecord = await claimVerifiedSlipAtomic({
          transRef: verifyRes.transRef,
          tierId,
          tierName: tierOption.name,
          expectedAmount,
          verifiedAmount: verifyRes.verifiedAmount || expectedAmount,
          sendingBank: verifyRes.sendingBank || '',
          receivingBank: verifyRes.receivingBank || '',
          senderName: verifyRes.senderName || '',
          receiverName: verifyRes.receiverName || '',
          transDate: verifyRes.transDate || '',
          transTime: verifyRes.transTime || '',
          issuedLicenseCode: licenseCode,
        });
      } catch (claimErr) {
        if (claimErr instanceof DuplicateSlipError) {
          res.status(400).json({
            ok: false,
            errorCode: '1012',
            message: claimErr.message,
          });
          return;
        }
        throw claimErr;
      }

      // 3. Mint license package; rollback claimed slip row if minting fails transiently
      let createdLicense;
      try {
        createdLicense = await upsertLicensePackageByAdmin(
          {
            code: licenseCode,
            label: `${tierOption.name} (SlipOK Auto)`,
            tier: tierId,
            maxSeats: tierOption.maxSeats,
            isActive: true,
            expiresAt,
            notes: `SlipOK ${verifyRes.transRef} · ${verifyRes.verifiedAmount} THB${
              verifyRes.senderName ? ` · ${verifyRes.senderName}` : ''
            }`,
          },
          {
            uid: req.actor?.uid || 'slipok-auto',
            email: req.actor?.email || 'slipok-auto@tabletopnexus.local',
            isSuperAdmin: true,
          }
        );
      } catch (mintErr) {
        await releaseClaimedSlipAtomic(slipRecord.id);
        throw mintErr;
      }

      // 4. Auto-activate package immediately if the buyer is signed in
      let autoActivated = false;
      let latestLicense = createdLicense;
      if (req.actor?.uid && req.actor.uid !== 'slipok-auto') {
        try {
          const existingProfile = await getUserByUid(req.actor.uid);
          const buyerName =
            existingProfile?.accountName ||
            String(req.body?.accountName || '').trim() ||
            req.actor.email?.split('@')[0] ||
            'ผู้เล่น';
          const redeemRes = await redeemLicenseKeyAtomic({
            userUid: req.actor.uid,
            accountName: buyerName,
            rawCode: createdLicense.code,
          });
          if (redeemRes.ok) {
            autoActivated = true;
            if (redeemRes.license) {
              latestLicense = redeemRes.license;
            }
          }
        } catch {
          // Coupon is still valid and returned to the buyer even if auto-redeem fails
        }
      }

      await appendAuditLog({
        actor: req.actor || {
          uid: 'slipok-auto',
          email: 'slipok-auto',
          isSuperAdmin: false,
        },
        actionType: 'SLIP_VERIFIED',
        targetType: 'license',
        targetId: createdLicense.code,
        summaryTh: `ตรวจสลิป ${slipRecord.transRef} (${slipRecord.verifiedAmount.toLocaleString()} บาท) ออกคูปอง ${createdLicense.code} (${tierOption.name})${
          autoActivated ? ' และเปิดสิทธิ์ให้ผู้ซื้ออัตโนมัติ' : ''
        }`,
        metadata: {
          transRef: slipRecord.transRef,
          tierId,
          verifiedAmount: slipRecord.verifiedAmount,
          autoActivated,
        },
      });

      enterpriseWsHub.broadcastLicenseUpdate(latestLicense.code, latestLicense);

      res.status(200).json({
        ok: true,
        licenseCode: createdLicense.code,
        tierId,
        tierName: tierOption.name,
        amount: slipRecord.verifiedAmount,
        transRef: slipRecord.transRef,
        verifiedAt: slipRecord.createdAt,
        autoActivated,
      });
    } catch (err) {
      res.status(400).json({
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : 'เกิดข้อผิดพลาดระหว่างตรวจสอบสลิป',
      });
    }
  });

  return router;
}
