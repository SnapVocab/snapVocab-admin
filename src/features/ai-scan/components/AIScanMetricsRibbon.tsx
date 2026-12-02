import React from 'react';
import { AIScanRibbonMetric } from '../../../domains/ai-scan/selectors';
import {
  Camera,
  Clock,
  CheckCircle2,
  Cpu,
  HardDrive,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';

interface AIScanMetricsRibbonProps {
  metrics: AIScanRibbonMetric[];
  onSelectMetricCard?: (metricId: string) => void;
}

export const AIScanMetricsRibbon: React.FC<AIScanMetricsRibbonProps> = ({
  metrics,
  onSelectMetricCard,
}) => {
  const renderIcon = (type: AIScanRibbonMetric['iconType'], color: string) => {
    const size = 14;
    switch (type) {
      case 'scan':
        return <Camera size={size} className={color} aria-hidden="true" />;
      case 'latency':
        return <Clock size={size} className={color} aria-hidden="true" />;
      case 'accuracy':
        return <CheckCircle2 size={size} className={color} aria-hidden="true" />;
      case 'gpu':
        return <Cpu size={size} className={color} aria-hidden="true" />;
      case 'storage':
        return <HardDrive size={size} className={color} aria-hidden="true" />;
      case 'queue':
      default:
        return <AlertTriangle size={size} className={color} aria-hidden="true" />;
    }
  };

  const getIconTone = (color: AIScanRibbonMetric['statusColor']) => {
    switch (color) {
      case 'emerald':
        return 'text-primary-dark';
      case 'amber':
      case 'orange':
        return 'text-warning-dark';
      case 'rose':
        return 'text-danger-dark';
      case 'blue':
      default:
        return 'text-info-dark';
    }
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
      {metrics.map((card) => {
        const iconTone = getIconTone(card.statusColor);
        return (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectMetricCard?.(card.id)}
            className="p-3 rounded-lg bg-surface border border-border hover:border-border-strong transition-colors text-left flex flex-col justify-between group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
          >
            {/* Header: Title + Icon */}
            <div className="flex items-center justify-between gap-1.5 mb-1 w-full">
              <span className="text-xs font-semibold text-text-muted leading-tight truncate">
                {card.label}
              </span>
              {renderIcon(card.iconType, iconTone)}
            </div>

            {/* Value */}
            <div className="my-0.5">
              <div className="text-figure tabular-nums text-text">
                {card.value}
              </div>
              {card.subValue && (
                <div className="text-2xs text-text-muted truncate font-medium">
                  {card.subValue}
                </div>
              )}
            </div>

            {/* Footer change */}
            <div className="mt-2 pt-1.5 border-t border-border/60 flex items-center justify-between text-2xs w-full">
              <span
                className={`font-semibold ${
                  card.isPositive ? 'text-primary-dark' : 'text-danger-dark'
                }`}
              >
                {card.changeText}
              </span>
              <ArrowUpRight
                size={12}
                aria-hidden="true"
                className="text-text-muted opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity"
              />
            </div>
          </button>
        );
      })}
    </div>
  );
};
