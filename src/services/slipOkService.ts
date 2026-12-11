import {
  enterpriseFetch,
  getEnterpriseAuthHeaders,
} from './enterpriseAuthSession';
import type {
  PaginatedResponse,
  SlipOkAdminSettingsView,
  VerifiedSlipItem,
  VerifySlipResponse,
} from '../firebase/commercialModels';

export async function verifyPaymentSlipWithSlipOk(params: {
  tierId: 'pro' | 'ultra' | 'enterprise';
  imageDataUrl: string;
  mimeType?: string;
}): Promise<VerifySlipResponse> {
  const headers = await getEnterpriseAuthHeaders();
  const res = await fetch('/api/enterprise/payments/verify-slip', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  let data: VerifySlipResponse = { ok: false };
  try {
    data = (await res.json()) as VerifySlipResponse;
  } catch {
    if (res.status === 413) {
      return {
        ok: false,
        errorCode: 'PAYLOAD_TOO_LARGE',
        message: 'ไฟล์รูปสลิปมีขนาดใหญ่เกินไป กรุณาใช้รูปที่ขนาดเล็กลงแล้วลองใหม่',
      };
    }
    return { ok: false, message: `ตรวจสอบสลิปไม่สำเร็จ (HTTP ${res.status})` };
  }
  if (!res.ok && !data.message) {
    return { ok: false, message: 'ตรวจสอบสลิปไม่สำเร็จ' };
  }
  return data;
}

export async function fetchAdminSlipOkSettings(): Promise<SlipOkAdminSettingsView> {
  return enterpriseFetch<SlipOkAdminSettingsView>('/api/enterprise/admin/slipok');
}

export async function updateAdminSlipOkSettings(patch: {
  enabled?: boolean;
  branchId?: string;
  apiKey?: string;
}): Promise<SlipOkAdminSettingsView> {
  return enterpriseFetch<SlipOkAdminSettingsView>('/api/enterprise/admin/slipok', {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
}

export async function fetchAdminVerifiedSlipsPaginated(params: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<PaginatedResponse<VerifiedSlipItem>> {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  qs.set('page', String(params.page || 1));
  qs.set('pageSize', String(params.pageSize || 15));
  return enterpriseFetch<PaginatedResponse<VerifiedSlipItem>>(
    `/api/enterprise/admin/slips?${qs.toString()}`
  );
}
