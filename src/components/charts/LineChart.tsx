import React, { useRef, useState } from 'react';
import { areaPath, formatChartNumber, linePath, type Point } from './chart-utils';
import { ChartTooltip } from './ChartTooltip';

export interface LineChartSeries {
  name: string;
  color: string;
  data: number[];
  /** Flat fill under the line (single-series charts). */
  fill?: boolean;
}

export interface LineChartProps {
  labels: string[];
  series: LineChartSeries[];
  height?: number;
  showLegend?: boolean;
  className?: string;
  /** Axis ticks (compact: 1,4k). */
  yFormat?: (val: number) => string;
  /** Tooltip values (exact: 1.372). */
  valueFormat?: (val: number) => string;
  /** Extra tooltip line for the hovered index, e.g. "10/44 người học". */
  detail?: (index: number) => string | undefined;
  /** Points worth calling out on the chart itself, e.g. the biggest drop. */
  marks?: { index: number; note: string }[];
  /**
   * `columns`: one column per label, for daily counts (a day without activity is an empty slot, not a slope).
   * Series sit side by side, or on top of each other with `stacked` (parts of one total, e.g. done + failed).
   */
  kind?: 'line' | 'columns';
  stacked?: boolean;
  /**
   * Said instead of drawing when every value is 0: a full-size flat line reads as "broken", not as "nothing happened".
   * The first and last labels stay, so the period is still visible.
   */
  empty?: string;
  /** Top of the axis when it is a known whole (e.g. every activated learner), so 1 of 40 is drawn low, not full height. */
  yMax?: number;
}

const X_LABEL_ROW = 18;
const LEGEND_ROW = 20;

/**
 * Line or column chart drawn in a 100×100 SVG stretched to the box; strokes keep their width (non-scaling-stroke) and every
 * label is HTML, so nothing distorts at any width. Lines are straight segments, no point markers until hover.
 */
const exact = (v: number) => v.toLocaleString('vi-VN');

export const LineChart: React.FC<LineChartProps> = ({
  labels, series, height = 160, showLegend = true, className = '', yFormat = formatChartNumber, valueFormat = exact, detail, marks = [], kind = 'line', stacked, empty, yMax = 1,
}) => {
  const plotRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  if (!labels.length || !series.length) {
    return <div className={`flex items-center justify-center text-xs text-text-muted ${className}`} style={{ height }}>Không có dữ liệu</div>;
  }

  const n = labels.length;
  const values = series.flatMap((s) => s.data);
  if (empty && values.every((v) => !v)) {
    return (
      <div className={`rounded-md bg-background px-3 py-2.5 ${className}`}>
        <p className="text-body text-text-muted">{empty}</p>
        <p className="mt-1 flex justify-between text-2xs tabular-nums text-text-light"><span>{labels[0]}</span><span>{labels[n - 1]}</span></p>
      </div>
    );
  }

  const columns = kind === 'columns';
  const totals = labels.map((_, i) => series.reduce((s, x) => s + (x.data[i] ?? 0), 0));
  const max = Math.max(...(columns && stacked ? totals : values), yMax);
  const min = columns ? 0 : Math.min(...values, 0);
  const range = max - min || 1;
  const band = 100 / n;
  const x = (i: number) => (columns ? (i + 0.5) * band : n > 1 ? (i / (n - 1)) * 100 : 50);
  const y = (v: number) => 100 - ((v - min) / range) * 100;
  // Whole-number counts: a half step on a 0–1 axis would print "1, 1, 0".
  const ticks = [...new Set([max, Math.round(min + range / 2), min])];
  const legend = showLegend && series.length > 1;
  const plotHeight = height - X_LABEL_ROW - (legend ? LEGEND_ROW : 0);
  const xLabels = [...new Set([0, Math.floor((n - 1) / 2), n - 1])];
  // Columns: 70% of a day's slot is ink; grouped series split it.
  const ink = band * 0.7;
  const colWidth = stacked ? ink : ink / series.length;

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = plotRef.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHovered(columns ? Math.min(n - 1, Math.floor(ratio * n)) : Math.round(ratio * (n - 1)));
  };

  return (
    <div className={`w-full select-none ${className}`} style={{ height }}>
      {legend && (
        <div className="flex h-5 items-start justify-end gap-3 text-xs text-text-muted">
          {series.map((s) => (
            <span key={s.name} className="inline-flex items-center gap-1.5"><span className={columns ? 'h-2 w-2 rounded-sm' : 'h-0.5 w-3 rounded'} style={{ backgroundColor: s.color }} />{s.name}</span>
          ))}
        </div>
      )}
      <div className="ml-9 mr-1">
        <div ref={plotRef} className="relative" style={{ height: plotHeight }} onMouseMove={onMove} onMouseLeave={() => setHovered(null)}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
            {ticks.map((t, i) => (
              <line key={i} x1={0} x2={100} y1={y(t)} y2={y(t)} stroke={i === ticks.length - 1 ? '#D1D5DB' : '#EEF0F2'} strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            {columns && hovered !== null && <rect x={hovered * band} y={0} width={band} height={100} fill="#F3F4F6" />}
            {marks.map((m) => (
              <line key={`m${m.index}`} x1={x(m.index)} x2={x(m.index)} y1={0} y2={100} stroke="#9CA3AF" strokeDasharray="3 3" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            {columns
              ? labels.map((_, i) => {
                let base = 0;
                return series.map((s, k) => {
                  const v = s.data[i] ?? 0;
                  const left = i * band + (band - ink) / 2 + (stacked ? 0 : k * colWidth);
                  const top = y(base + v);
                  const rect = v ? <rect key={`${i}-${s.name}`} x={left} y={top} width={colWidth} height={y(base) - top} fill={s.color} /> : null;
                  if (stacked) base += v;
                  return rect;
                });
              })
              : series.map((s) => {
                const pts: Point[] = s.data.map((v, i) => ({ x: x(i), y: y(v) }));
                return (
                  <g key={s.name}>
                    {s.fill && <path d={areaPath(pts, y(min))} fill={s.color} fillOpacity={0.1} />}
                    <path d={linePath(pts)} fill="none" stroke={s.color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  </g>
                );
              })}
          </svg>

          {ticks.map((t, i) => (
            <span key={i} className="absolute right-full mr-2 -translate-y-1/2 text-2xs tabular-nums text-text-light" style={{ top: `${y(t)}%` }}>{yFormat(Math.round(t))}</span>
          ))}
          {xLabels.map((i) => (
            <span key={i} className="absolute top-full mt-1 text-2xs tabular-nums text-text-light" style={{ left: `${columns ? i * band : x(i)}%`, ...(columns && i === n - 1 ? { left: 'auto', right: 0 } : {}), transform: columns || i === 0 ? undefined : i === n - 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}>{labels[i]}</span>
          ))}
          {marks.map((m) => (
            <span key={`n${m.index}`} className="absolute -top-1 ml-1 whitespace-nowrap rounded bg-surface/90 px-1 text-2xs text-text-muted" style={{ left: `${x(m.index)}%`, transform: x(m.index) > 75 ? 'translateX(calc(-100% - 8px))' : undefined }}>{m.note}</span>
          ))}

          {hovered !== null && (
            <>
              {!columns && <div className="pointer-events-none absolute inset-y-0 w-px bg-border-strong" style={{ left: `${x(hovered)}%` }} />}
              {!columns && series.map((s) => (
                <span key={s.name} className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-surface" style={{ left: `${x(hovered)}%`, top: `${y(s.data[hovered])}%`, borderColor: s.color }} />
              ))}
              <ChartTooltip title={labels[hovered]} left={x(hovered)} detail={detail?.(hovered)}
                rows={series.map((s) => ({ name: s.name, value: valueFormat(s.data[hovered]), color: s.color }))} />
            </>
          )}
        </div>
      </div>
    </div>
  );
};
