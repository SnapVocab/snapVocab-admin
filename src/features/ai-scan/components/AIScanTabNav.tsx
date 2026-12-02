import React from 'react';
import { AIScanTab } from '../../../domains/ai-scan/types';
import { Cpu, ClipboardCheck, History, Database } from 'lucide-react';

interface AIScanTabNavProps {
  activeTab: AIScanTab;
  onTabChange: (tab: AIScanTab) => void;
  pendingQueueCount: number;
  urgentReportCount: number;
}

export const AIScanTabNav: React.FC<AIScanTabNavProps> = ({
  activeTab,
  onTabChange,
  pendingQueueCount,
  urgentReportCount,
}) => {
  const tabs: {
    id: AIScanTab;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
    badgeColor: string;
    highlightBadge?: string;
  }[] = [
    {
      id: 'live-monitor',
      label: 'Cụm GPU & hàng đợi',
      icon: <Cpu size={14} aria-hidden="true" />,
      badge: '2 node',
      badgeColor: 'bg-primary-light text-primary-dark border-primary/30',
    },
    {
      id: 'review-queue',
      label: 'Hàng đợi duyệt',
      icon: <ClipboardCheck size={14} aria-hidden="true" />,
      badge: pendingQueueCount,
      badgeColor:
        urgentReportCount > 0
          ? 'bg-danger-solid text-white border-danger-solid font-bold'
          : 'bg-warning-light text-warning-dark border-warning/40 font-bold',
      highlightBadge: urgentReportCount > 0 ? `${urgentReportCount} P1` : undefined,
    },
    {
      id: 'requests-history',
      label: 'Lịch sử quét',
      icon: <History size={14} aria-hidden="true" />,
      badgeColor: 'bg-surface-subtle text-text-muted border-border',
    },
    {
      id: 'dataset-tuning',
      label: 'Dữ liệu huấn luyện',
      icon: <Database size={14} aria-hidden="true" />,
      badgeColor: 'bg-info-light text-info-dark border-info/30',
    },
  ];

  return (
    <div
      role="tablist"
      aria-label="Khu vực giám sát AI Scan"
      className="flex items-center gap-1.5 border-b border-border bg-surface px-3 pt-2 rounded-t-lg overflow-x-auto"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onTabChange(tab.id)}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-t-lg transition-colors border-b-2 -mb-px shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info ${
              isActive
                ? 'border-text text-text bg-background font-bold'
                : 'border-transparent text-text-muted hover:text-text hover:bg-surface-subtle'
            }`}
          >
            <span className={isActive ? 'text-text' : 'text-text-muted'}>
              {tab.icon}
            </span>
            <span>{tab.label}</span>

            {tab.highlightBadge && (
              <span className="px-1.5 py-0.5 rounded-full text-2xs font-mono font-bold bg-danger-solid text-white">
                {tab.highlightBadge}
              </span>
            )}

            {tab.badge !== undefined && (
              <span
                className={`text-2xs font-mono px-1.5 py-0.5 rounded-full border ${tab.badgeColor}`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
