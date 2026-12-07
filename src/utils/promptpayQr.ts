export type PromptPayTargetType = 'mobile' | 'national_id' | 'ewallet';

export interface ParsedPromptPayTarget {
  raw: string;
  normalized: string;
  type: PromptPayTargetType;
  subTag: '01' | '02' | '03';
  emvValue: string;
  displayText: string;
}

function formatTlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

/**
 * CRC-16/CCITT-FALSE (Polynomial 0x1021, Init 0xFFFF) required by EMVCo Tag 63.
 */
export function computeEmvCrc16(payloadWithTag63Header: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payloadWithTag63Header.length; i++) {
    crc ^= payloadWithTag63Header.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function sanitizePromptPayTarget(input: string | null | undefined): string {
  return String(input || '').replace(/[^0-9]/g, '');
}

export function parsePromptPayTarget(
  input: string | null | undefined
): ParsedPromptPayTarget | null {
  const raw = String(input || '').trim();
  const digits = sanitizePromptPayTarget(raw);
  if (!digits) return null;

  // Thai mobile number: 0XXXXXXXXX (10 digits), 66XXXXXXXXX (11 digits), or 0066XXXXXXXXX (13 digits)
  if (/^0[689]\d{8}$/.test(digits)) {
    return {
      raw,
      normalized: digits,
      type: 'mobile',
      subTag: '01',
      emvValue: `0066${digits.slice(1)}`,
      displayText: `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`,
    };
  }
  if (/^66[689]\d{8}$/.test(digits)) {
    const local = `0${digits.slice(2)}`;
    return {
      raw,
      normalized: local,
      type: 'mobile',
      subTag: '01',
      emvValue: `00${digits}`,
      displayText: `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`,
    };
  }
  if (/^0066[689]\d{8}$/.test(digits)) {
    const local = `0${digits.slice(4)}`;
    return {
      raw,
      normalized: local,
      type: 'mobile',
      subTag: '01',
      emvValue: digits,
      displayText: `${local.slice(0, 3)}-${local.slice(3, 6)}-${local.slice(6)}`,
    };
  }

  // National ID / Tax ID: 13 digits (excluding 0066 mobile prefix already handled)
  if (/^\d{13}$/.test(digits)) {
    return {
      raw,
      normalized: digits,
      type: 'national_id',
      subTag: '02',
      emvValue: digits,
      displayText: `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits.slice(12)}`,
    };
  }

  // e-Wallet ID: 15 digits
  if (/^\d{15}$/.test(digits)) {
    return {
      raw,
      normalized: digits,
      type: 'ewallet',
      subTag: '03',
      emvValue: digits,
      displayText: digits,
    };
  }

  return null;
}

/**
 * Generates standard Thai PromptPay EMVCo QR Payload string.
 */
export function buildPromptPayQrPayload(
  target: string | null | undefined,
  amount?: number | null
): string | null {
  const parsed = parsePromptPayTarget(target);
  if (!parsed) return null;

  const hasValidAmount =
    typeof amount === 'number' && Number.isFinite(amount) && amount > 0;

  const merchantAccountInfo =
    formatTlv('00', 'A000000677010111') +
    formatTlv(parsed.subTag, parsed.emvValue);

  const segments: string[] = [
    formatTlv('00', '01'),
    formatTlv('01', hasValidAmount ? '12' : '11'),
    formatTlv('29', merchantAccountInfo),
    formatTlv('58', 'TH'),
    formatTlv('53', '764'),
  ];

  if (hasValidAmount) {
    segments.push(formatTlv('54', amount.toFixed(2)));
  }

  const bodyWithoutCrc = `${segments.join('')}6304`;
  const crc = computeEmvCrc16(bodyWithoutCrc);
  return `${bodyWithoutCrc}${crc}`;
}

/**
 * Parses numeric THB price from labels like "199 ฿ / เดือน", "฿399", "790 บาท".
 */
export function parsePriceAmountFromLabel(priceLabel: string | null | undefined): number {
  const text = String(priceLabel || '').replace(/,/g, '');
  const match = text.match(/(\d+(?:\.\d{1,2})?)/);
  if (!match) return 0;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : 0;
}
