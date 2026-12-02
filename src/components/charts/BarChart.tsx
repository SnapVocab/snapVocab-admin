import React, { useState } from 'react';

export interface BarChartItem {
  label: string;
  value: number;
  subLabel?: string;
  color?: string;
}

export interface BarChartProps {
  data: BarChartItem[];
  height?: number;
  defaultColor?: string;
  showValues?: boolean;
  className?: string;
}

export const BarChart: React.FC<BarChartProps> = ({
  data,
  height = 130,
  defaultColor = '#3A8200',
  showValues = true,
  className = '',
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const maxValue = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className={`w-full flex items-end gap-2 ${className}`} style={{ height }}>
      {data.map((item, index) => {
        const heightPercent = Math.max((item.value / maxValue) * 100, 6);
        const isHovered = hoveredIndex === index;
        const barColor = item.color || defaultColor;

        return (
          <div
            key={item.label}
            className="flex-1 flex flex-col items-center h-full justify-end group"
            onMouseEnter={() => setHoveredIndex(index)}
            onMouseLeave={() => setHoveredIndex(null)}
          >
            {/* Value on top of bar */}
            {showValues && (
              <span
                className={`text-2xs font-mono tabular-nums mb-1 transition-colors ${
                  isHovered ? 'font-bold text-text' : 'text-text-muted'
                }`}
              >
                {item.value}
              </span>
            )}

            {/* Bar Body */}
            <div className="w-full bg-surface-subtle rounded-t-md overflow-hidden flex items-end h-[calc(100%-35px)]">
              <div
                className="w-full rounded-t-md transition-opacity duration-200"
                style={{
                  height: `${heightPercent}%`,
                  backgroundColor: barColor,
                  opacity: hoveredIndex !== null && !isHovered ? 0.45 : 1,
                }}
              />
            </div>

            {/* Label below bar */}
            <div className="mt-1 text-center">
              <div
                className={`text-2xs font-medium leading-none ${
                  isHovered ? 'text-text font-bold' : 'text-text-muted'
                }`}
              >
                {item.label}
              </div>
              {item.subLabel && (
                <div className="text-2xs text-text-muted mt-0.5">{item.subLabel}</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
