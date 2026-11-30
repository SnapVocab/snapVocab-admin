import { apiClient } from '../../lib/api-client';
import type {
  AdminNotificationItem,
  AdminNotificationPage,
  AdminNotificationParams,
  AudienceCountResponse,
  NotificationRouteItem,
  NotificationRevokeRequest,
  NotificationRevokeResult,
  SystemNotificationRequest,
  SystemNotificationResult,
} from './types';

const BASE = '/api/admin/notifications';

export async function fetchAdminNotifications(params: AdminNotificationParams = {}): Promise<AdminNotificationPage> {
  const query = new URLSearchParams();
  if (params.page !== undefined) query.set('page', String(params.page));
  if (params.size !== undefined) query.set('size', String(params.size));
  if (params.type && params.type !== 'ALL') query.set('type', params.type);
  if (params.status && params.status !== 'ALL') query.set('status', params.status);
  if (params.q && params.q.trim()) query.set('q', params.q.trim());

  const qs = query.toString();
  const url = qs ? `${BASE}?${qs}` : BASE;
  return apiClient<AdminNotificationPage>(url, { method: 'GET' });
}

export async function fetchAdminNotification(id: number): Promise<AdminNotificationItem> {
  return apiClient<AdminNotificationItem>(`${BASE}/${id}`, { method: 'GET' });
}

export async function fetchAudienceCount(): Promise<AudienceCountResponse> {
  return apiClient<AudienceCountResponse>(`${BASE}/audience-count`, { method: 'GET' });
}

export async function fetchNotificationRoutes(): Promise<NotificationRouteItem[]> {
  return apiClient<NotificationRouteItem[]>(`${BASE}/routes`, { method: 'GET' });
}

export async function createSystemNotification(data: SystemNotificationRequest): Promise<SystemNotificationResult> {
  return apiClient<SystemNotificationResult>(BASE, { method: 'POST', body: data });
}

export async function revokeNotification(id: number, data: NotificationRevokeRequest): Promise<NotificationRevokeResult> {
  return apiClient<NotificationRevokeResult>(`${BASE}/${id}/revoke`, { method: 'POST', body: data });
}
