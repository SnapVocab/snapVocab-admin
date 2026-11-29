import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createSystemNotification,
  fetchAdminNotification,
  fetchAdminNotifications,
  fetchAudienceCount,
  fetchNotificationRoutes,
  revokeNotification,
} from './api';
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

export const adminNotificationKeys = {
  all: ['admin-notifications'] as const,
  list: (params: AdminNotificationParams) => ['admin-notifications', 'list', params] as const,
  detail: (id: number) => ['admin-notifications', 'detail', id] as const,
  audience: ['admin-notifications', 'audience-count'] as const,
  routes: ['admin-notifications', 'routes'] as const,
};

export function useAdminNotifications(params: AdminNotificationParams = {}) {
  return useQuery<AdminNotificationPage>({
    queryKey: adminNotificationKeys.list(params),
    queryFn: () => fetchAdminNotifications(params),
    staleTime: 10_000,
  });
}

export function useAdminNotification(id: number | null) {
  return useQuery<AdminNotificationItem>({
    queryKey: adminNotificationKeys.detail(id ?? 0),
    queryFn: () => fetchAdminNotification(id!),
    enabled: id !== null && id > 0,
  });
}

export function useAudienceCount() {
  return useQuery<AudienceCountResponse>({
    queryKey: adminNotificationKeys.audience,
    queryFn: fetchAudienceCount,
    staleTime: 30_000,
  });
}

export function useNotificationRoutes() {
  return useQuery<NotificationRouteItem[]>({
    queryKey: adminNotificationKeys.routes,
    queryFn: fetchNotificationRoutes,
    staleTime: 300_000,
  });
}

export function useCreateNotification() {
  const qc = useQueryClient();
  return useMutation<SystemNotificationResult, Error, SystemNotificationRequest>({
    mutationFn: createSystemNotification,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminNotificationKeys.all });
    },
  });
}

export function useRevokeNotification() {
  const qc = useQueryClient();
  return useMutation<NotificationRevokeResult, Error, { id: number; data: NotificationRevokeRequest }>({
    mutationFn: ({ id, data }) => revokeNotification(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminNotificationKeys.all });
    },
  });
}
