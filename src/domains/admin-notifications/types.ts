export type NotificationType = 'SYSTEM' | 'SRS_REMINDER' | 'STREAK_WARNING';
export type NotificationStatus = 'SENT' | 'REVOKED';

export interface AdminNotificationItem {
  id: number;
  title: string;
  content: string;
  type: NotificationType;
  route: string | null;
  dedupeKey: string;
  createdAt: string;
  revokedAt: string | null;
  revokedBy: string | null;
  recallReason: string | null;
  status: NotificationStatus;
  recipientCount: number;
  readCount: number;
  unreadCount: number;
}

export interface AdminNotificationSummary {
  totalSent: number;
  activeCount: number;
  revokedCount: number;
  totalRecipients: number;
  totalRead: number;
  readRate: number;
}

export interface AdminNotificationPage {
  items: AdminNotificationItem[];
  totalElements: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
  summary: AdminNotificationSummary;
}

export interface SystemNotificationRequest {
  title: string;
  content: string;
  route?: string | null;
  dedupeKey: string;
}

export interface SystemNotificationResult {
  notificationId: number;
  recipientCount: number;
}

export interface NotificationRevokeRequest {
  reason: string;
}

export interface NotificationRevokeResult {
  id: number;
  status: 'REVOKED';
  revokedAt: string;
  revokedBy: string;
  recallReason: string;
  removedInboxCount: number;
}

export interface AudienceCountResponse {
  activatedUserCount: number;
}

export interface NotificationRouteItem {
  route: string;
  label: string;
  description: string;
}

export interface AdminNotificationParams {
  page?: number;
  size?: number;
  type?: string;
  status?: string;
  q?: string;
}
