import { enterpriseFetch } from './enterpriseAuthSession';
import {
  type CommercialConfigDoc,
  mapServerConfigToDoc,
} from '../firebase/commercialModels';
import { invalidateCommercialConfigCache } from '../firebase/commercialService';
import type {
  AppBrandingPublicMeta,
  UpdateAppBrandingRequest,
} from '../types/appBranding';

export async function saveAppBrandingOnServer(
  input: UpdateAppBrandingRequest
): Promise<{ appBranding: AppBrandingPublicMeta; config: CommercialConfigDoc }> {
  const res = await enterpriseFetch<{
    appBranding: AppBrandingPublicMeta;
    config: Record<string, unknown>;
  }>('/api/enterprise/admin/app-branding', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  invalidateCommercialConfigCache();
  return {
    appBranding: res.appBranding,
    config: mapServerConfigToDoc(res.config || {}),
  };
}

export async function resetAppBrandingOnServer(): Promise<{
  appBranding: AppBrandingPublicMeta;
  config: CommercialConfigDoc;
}> {
  const res = await enterpriseFetch<{
    appBranding: AppBrandingPublicMeta;
    config: Record<string, unknown>;
  }>('/api/enterprise/admin/app-branding/reset', {
    method: 'POST',
  });
  invalidateCommercialConfigCache();
  return {
    appBranding: res.appBranding,
    config: mapServerConfigToDoc(res.config || {}),
  };
}
