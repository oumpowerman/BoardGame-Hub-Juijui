import { isTransRefAlreadyUsed } from './slipLedger.ts';
import {
  getEffectiveSlipOkCredentials,
  getPromptPayServerSettings,
} from './slipSettingsStore.ts';
import {
  normalizeTransRef,
  type SlipOkVerifyApiResult,
} from './slipTypesAndStore.ts';

const ALLOWED_SLIP_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export function parseSlipDataUrl(
  rawDataUrl: string,
  declaredMime?: string
): { buffer: Buffer; mimeType: string; extension: string } {
  const trimmed = String(rawDataUrl || '').trim();
  if (!trimmed) {
    throw new Error('กรุณาเลือกรูปภาพสลิปโอนเงิน');
  }

  let base64Part = trimmed;
  let mime = String(declaredMime || 'image/jpeg').trim().toLowerCase();

  const dataUrlMatch = trimmed.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (dataUrlMatch) {
    mime = dataUrlMatch[1].toLowerCase();
    base64Part = dataUrlMatch[2];
  }

  if (mime === 'image/jpg') mime = 'image/jpeg';
  if (!ALLOWED_SLIP_MIMES.has(mime)) {
    throw new Error('รองรับเฉพาะไฟล์รูปสลิป JPG, PNG หรือ WEBP เท่านั้น');
  }

  const buffer = Buffer.from(base64Part, 'base64');
  if (buffer.byteLength < 128) {
    throw new Error('ไฟล์รูปสลิปไม่สมบูรณ์ กรุณาลองใหม่อีกครั้ง');
  }
  if (buffer.byteLength > 5 * 1024 * 1024) {
    throw new Error('ไฟล์รูปสลิปต้องมีขนาดไม่เกิน 5 MB');
  }

  const extension =
    mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return { buffer, mimeType: mime, extension };
}

export function mapSlipOkErrorCodeToThai(
  code: string | undefined,
  fallback?: string
): string {
  switch (String(code || '')) {
    case '1002':
      return 'การเชื่อมต่อ SlipOK API Key ไม่ถูกต้อง กรุณาแจ้งผู้ดูแลระบบ';
    case '1007':
      return 'ไม่พบ QR Code ในรูปสลิป หรือ QR หมดอายุ กรุณาใช้รูปสลิปจากแอปธนาคารที่คมชัด';
    case '1012':
      return 'สลิปนี้ถูกตรวจสอบซ้ำแล้วในระบบ ไม่สามารถใช้ซ้ำได้';
    case '1013':
      return 'ยอดเงินในสลิปไม่ตรงกับราคาแพ็กเกจที่เลือก';
    case '1014':
      return 'บัญชีปลายทางในสลิปไม่ตรงกับบัญชีรับเงินของร้าน';
    default:
      return (
        fallback ||
        'ไม่สามารถตรวจสอบสลิปได้ กรุณาตรวจสอบรูปภาพและลองอีกครั้ง'
      );
  }
}

export function normalizeAccountNameForMatch(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .replace(
      /(?:^|\s)(?:นางสาว|น\.ส\.|นาง|นาย|ด\.ช\.|ด\.ญ\.|คุณ|บจก\.|บริษัท|หจก\.|mr\.?|mrs\.?|ms\.?|miss|khun)(?=\s|$)/gi,
      ' '
    )
    .replace(/[.\-_,()/\\'"*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function doesSlipReceiverMatchShop(params: {
  shopTarget: string;
  shopAccountName: string;
  receiverDisplayName?: string;
  receiverName?: string;
  receiverAccountValue?: string;
  receiverProxyValue?: string;
}): boolean {
  const shopDigits = String(params.shopTarget || '').replace(/\D/g, '');
  const shopNameNorm = normalizeAccountNameForMatch(params.shopAccountName);

  // If the admin has not configured any target or account name, allow without blocking
  if (!shopDigits && !shopNameNorm) {
    return true;
  }

  // 1. Check receiver proxy/account masked digits against shop PromptPay target
  if (shopDigits.length >= 4) {
    const last4 = shopDigits.slice(-4);
    const candidateAccountStrings = [
      params.receiverProxyValue || '',
      params.receiverAccountValue || '',
    ].filter(Boolean);

    for (const rawAcct of candidateAccountStrings) {
      const digits = rawAcct.replace(/\D/g, '');
      if (digits.length >= 4) {
        if (
          digits === shopDigits ||
          digits.endsWith(last4) ||
          digits.includes(last4) ||
          shopDigits.endsWith(digits)
        ) {
          return true;
        }
      }
    }
  }

  // 2. Check receiver displayName / name against configured shop account name
  if (shopNameNorm.length >= 2) {
    const candidateNames = [
      params.receiverDisplayName || '',
      params.receiverName || '',
    ]
      .map(normalizeAccountNameForMatch)
      .filter((n) => n.length >= 2);

    const shopTokens = shopNameNorm.split(' ').filter((t) => t.length >= 2);

    for (const recvName of candidateNames) {
      if (
        recvName === shopNameNorm ||
        (shopNameNorm.length >= 3 && recvName.includes(shopNameNorm)) ||
        (recvName.length >= 3 && shopNameNorm.includes(recvName))
      ) {
        return true;
      }

      const recvTokens = recvName.split(' ').filter((t) => t.length >= 2);
      if (shopTokens.length > 0 && recvTokens.length > 0) {
        const matchedCount = shopTokens.filter((st) =>
          recvTokens.some(
            (rt) =>
              rt === st ||
              (st.length >= 4 && rt.includes(st)) ||
              (rt.length >= 4 && st.includes(rt))
          )
        ).length;
        if (matchedCount >= Math.ceil(shopTokens.length * 0.5)) {
          return true;
        }
      }
    }
  }

  return false;
}

export async function verifySlipImageWithSlipOk(params: {
  imageBuffer: Buffer;
  mimeType: string;
  extension: string;
  expectedAmount: number;
  fetcher?: typeof fetch;
}): Promise<SlipOkVerifyApiResult> {
  const [creds, shopPromptPay] = await Promise.all([
    getEffectiveSlipOkCredentials(),
    getPromptPayServerSettings(),
  ]);
  if (!creds.enabled || !creds.branchId || !creds.apiKey) {
    return {
      ok: false,
      errorCode: 'SLIPOK_NOT_CONFIGURED',
      message: 'ระบบตรวจสลิปอัตโนมัติยังไม่เปิดใช้งาน กรุณาส่งสลิปทาง LINE แทน',
    };
  }

  const formData = new FormData();
  const blob = new Blob([new Uint8Array(params.imageBuffer)], {
    type: params.mimeType,
  });
  formData.append('files', blob, `slip.${params.extension}`);
  formData.append('log', 'true');
  if (params.expectedAmount > 0) {
    formData.append('amount', params.expectedAmount.toFixed(2));
  }

  const endpoint = `https://api.slipok.com/api/line/apikey/${encodeURIComponent(
    creds.branchId
  )}`;
  const doFetch = params.fetcher || fetch;

  let response: Response;
  try {
    response = await doFetch(endpoint, {
      method: 'POST',
      headers: {
        'x-authorization': creds.apiKey,
      },
      body: formData,
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return {
      ok: false,
      errorCode: 'NETWORK_ERROR',
      message:
        'ไม่สามารถเชื่อมต่อระบบตรวจสลิป SlipOK ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
    };
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await response.json()) as Record<string, unknown>;
  } catch {
    return {
      ok: false,
      errorCode: 'INVALID_RESPONSE',
      message: 'ได้รับข้อมูลตอบกลับไม่ถูกต้องจาก SlipOK',
    };
  }

  const rawCode = body.code !== undefined ? String(body.code) : undefined;
  const dataObj =
    body.data && typeof body.data === 'object'
      ? (body.data as Record<string, unknown>)
      : null;

  if (
    !response.ok ||
    body.success === false ||
    !dataObj ||
    dataObj.success === false
  ) {
    return {
      ok: false,
      errorCode: rawCode,
      message: mapSlipOkErrorCodeToThai(
        rawCode,
        typeof body.message === 'string' ? body.message : undefined
      ),
    };
  }

  const transRef = normalizeTransRef(String(dataObj.transRef || ''));
  const verifiedAmount = Number(dataObj.amount || 0);
  if (!transRef) {
    return {
      ok: false,
      errorCode: 'MISSING_TRANS_REF',
      message: 'ไม่พบเลขอ้างอิงธุรกรรมในผลตรวจสลิป',
    };
  }

  if (
    params.expectedAmount > 0 &&
    verifiedAmount + 0.01 < params.expectedAmount
  ) {
    return {
      ok: false,
      errorCode: '1013',
      message: `ยอดโอนในสลิป (${verifiedAmount.toLocaleString()} บาท) น้อยกว่าราคาแพ็กเกจ (${params.expectedAmount.toLocaleString()} บาท)`,
    };
  }

  const senderObj =
    dataObj.sender && typeof dataObj.sender === 'object'
      ? (dataObj.sender as Record<string, unknown>)
      : {};
  const receiverObj =
    dataObj.receiver && typeof dataObj.receiver === 'object'
      ? (dataObj.receiver as Record<string, unknown>)
      : {};
  const receiverAccountObj =
    receiverObj.account && typeof receiverObj.account === 'object'
      ? (receiverObj.account as Record<string, unknown>)
      : {};
  const receiverProxyObj =
    receiverObj.proxy && typeof receiverObj.proxy === 'object'
      ? (receiverObj.proxy as Record<string, unknown>)
      : {};

  const receiverDisplayName = String(receiverObj.displayName || '');
  const receiverName = String(receiverObj.name || '');
  const receiverAccountValue = String(receiverAccountObj.value || '');
  const receiverProxyValue = String(receiverProxyObj.value || '');

  const receiverMatched = doesSlipReceiverMatchShop({
    shopTarget: shopPromptPay.target,
    shopAccountName: shopPromptPay.accountName,
    receiverDisplayName,
    receiverName,
    receiverAccountValue,
    receiverProxyValue,
  });

  if (!receiverMatched) {
    return {
      ok: false,
      errorCode: '1014',
      message:
        'บัญชีปลายทางในสลิปไม่ตรงกับบัญชีรับเงินของร้าน กรุณาตรวจสอบก่อนโอนใหม่',
    };
  }

  if (await isTransRefAlreadyUsed(transRef)) {
    return {
      ok: false,
      errorCode: '1012',
      message: 'สลิปนี้ถูกใช้เปิดสิทธิ์แพ็กเกจไปแล้ว ไม่สามารถใช้ซ้ำได้',
    };
  }

  return {
    ok: true,
    transRef,
    verifiedAmount,
    sendingBank: String(dataObj.sendingBank || ''),
    receivingBank: String(dataObj.receivingBank || ''),
    senderName: String(senderObj.displayName || senderObj.name || ''),
    receiverName: receiverDisplayName || receiverName,
    transDate: String(dataObj.transDate || ''),
    transTime: String(dataObj.transTime || ''),
  };
}
