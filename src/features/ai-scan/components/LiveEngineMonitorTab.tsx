import React from 'react';
import {
  GPUWorkerNode,
  OperationalConfig,
  AIScanEngineHealth,
  AIScanRequest,
} from '../../../domains/ai-scan/types';
import {
  Cpu,
  Zap,
  Activity,
  Sliders,
  Server,
  Layers,
  Thermometer,
  ShieldCheck,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { Badge, Button } from '../../../components/ui';

interface LiveEngineMonitorTabProps {
  workers: GPUWorkerNode[];
  config: OperationalConfig;
  health?: AIScanEngineHealth;
  activeRequests: AIScanRequest[];
  onConfigChange: (newConfig: OperationalConfig) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
}

export const LiveEngineMonitorTab: React.FC<LiveEngineMonitorTabProps> = ({
  workers,
  config,
  activeRequests,
  onConfigChange,
  onRefresh,
  isRefreshing,
}) => {
  const toggleFastMode = () => {
    onConfigChange({
      ...config,
      fastModeEnabled: !config.fastModeEnabled,
    });
  };

  const handleQuotaChange = (newQuota: number) => {
    onConfigChange({
      ...config,
      dailyQuotaPerLearner: Math.max(5, Math.min(100, newQuota)),
    });
  };

  const handleClipFloorChange = (newFloor: number) => {
    onConfigChange({
      ...config,
      clipScoreFloor: +(newFloor.toFixed(2)),
    });
  };

  const handleQueueLimitChange = (newLimit: number) => {
    onConfigChange({
      ...config,
      maxQueueDepthPerWorker: Math.max(5, Math.min(50, newLimit)),
    });
  };

  return (
    <div className="space-y-4">
      {/* Fast Mode Operational Alert Banner if enabled */}
      {config.fastModeEnabled && (
        <div role="status" className="p-3 rounded-lg bg-warning-light border border-warning/40 text-warning-dark flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Zap size={16} className="mt-0.5 shrink-0 text-warning-dark" aria-hidden="true" />
            <div>
              <div className="text-xs font-bold flex items-center gap-1.5">
                <span>Fast Mode đang bật</span>
                <Badge tone="warning" className="font-mono">Demo &amp; High-Load SLA</Badge>
              </div>
              <div className="text-xs text-warning-dark mt-0.5">
                Hệ thống bỏ qua Tiled OD và SAM mask để giữ thời gian xử lý dưới 10 giây mỗi ảnh.
              </div>
            </div>
          </div>

          <Button variant="secondary" size="sm" onClick={toggleFastMode}>
            Tắt Fast Mode
          </Button>
        </div>
      )}

      {/* Layer 1: GPU Worker Nodes Cluster Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left 8 Cols: GPU Nodes & Live VRAM */}
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Server size={16} className="text-text-muted" aria-hidden="true" />
              <h3 className="text-xs font-bold text-text uppercase tracking-wider">
                Máy chủ GPU worker (FastAPI)
              </h3>
              <Badge tone="success" className="font-mono">1 Worker / 1 GPU SLA</Badge>
            </div>

            <Button
              size="sm"
              icon={<RefreshCw />}
              label="Làm mới trạng thái worker"
              loading={isRefreshing}
              onClick={onRefresh}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {workers.map((worker) => {
              const vramPercent = Math.round(
                (worker.vramUsedMb / worker.vramTotalMb) * 100
              );
              const isBusy = worker.status === 'busy';
              return (
                <div
                  key={worker.id}
                  className="p-4 rounded-lg bg-surface border border-border flex flex-col justify-between"
                >
                  <div>
                    {/* Worker Header */}
                    <div className="flex items-start justify-between mb-2.5">
                      <div>
                        <div className="text-xs font-bold text-text flex items-center gap-1.5">
                          <span>{worker.name}</span>
                          <span
                            aria-hidden="true"
                            className={`w-2 h-2 rounded-full ${
                              isBusy ? 'bg-warning' : 'bg-primary-solid'
                            }`}
                          />
                        </div>
                        <div className="text-2xs text-text-muted font-mono mt-0.5">
                          {worker.gpuModel}
                        </div>
                      </div>

                      <Badge tone={isBusy ? 'warning' : 'success'} className="font-mono uppercase">
                        {worker.status}
                      </Badge>
                    </div>

                    {/* VRAM Gauge */}
                    <div className="space-y-1.5 my-3">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-text-muted flex items-center gap-1 text-2xs">
                          <Cpu size={12} aria-hidden="true" />
                          <span>VRAM đang dùng:</span>
                        </span>
                        <span className="font-bold text-text tabular-nums">
                          {(worker.vramUsedMb / 1024).toFixed(1)}GB / {(worker.vramTotalMb / 1024).toFixed(0)}GB ({vramPercent}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden border border-border">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ${
                            vramPercent > 90
                              ? 'bg-danger-solid'
                              : vramPercent > 80
                              ? 'bg-warning'
                              : 'bg-primary-solid'
                          }`}
                          style={{ width: `${vramPercent}%` }}
                        />
                      </div>
                    </div>

                    {/* GPU Metrics Grid */}
                    <div className="grid grid-cols-3 gap-2 py-2 border-t border-border/70 text-center text-xs">
                      <div>
                        <div className="text-2xs text-text-muted flex items-center justify-center gap-0.5">
                          <Thermometer size={11} aria-hidden="true" />
                          <span>Nhiệt độ</span>
                        </div>
                        <div className="text-xs font-mono font-bold text-text tabular-nums mt-0.5">
                          {worker.temperatureC}°C
                        </div>
                      </div>

                      <div>
                        <div className="text-2xs text-text-muted flex items-center justify-center gap-0.5">
                          <Zap size={11} aria-hidden="true" />
                          <span>Công suất</span>
                        </div>
                        <div className="text-xs font-mono font-bold text-text tabular-nums mt-0.5">
                          {worker.powerUsageWatts}W
                        </div>
                      </div>

                      <div>
                        <div className="text-2xs text-text-muted flex items-center justify-center gap-0.5">
                          <Activity size={11} aria-hidden="true" />
                          <span>Hôm nay</span>
                        </div>
                        <div className="text-xs font-mono font-bold text-text tabular-nums mt-0.5">
                          {worker.processedJobsToday.toLocaleString('vi-VN')}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Active Job / Idle status */}
                  <div className="mt-2 pt-2.5 border-t border-border flex items-center justify-between text-2xs font-mono">
                    {worker.activeJobId ? (
                      <div className="flex items-center gap-1.5 text-warning-dark font-medium truncate">
                        <Activity size={12} className="shrink-0" aria-hidden="true" />
                        <span className="truncate">Job: {worker.activeJobId}</span>
                        <span className="text-text-muted">
                          ({(worker.activeJobElapsedMs! / 1000).toFixed(1)}s)
                        </span>
                      </div>
                    ) : (
                      <span className="text-primary-dark font-semibold flex items-center gap-1">
                        <ShieldCheck size={12} aria-hidden="true" />
                        <span>Sẵn sàng nhận request mới</span>
                      </span>
                    )}

                    <span className="text-text-muted">
                      CUDA {worker.cudaVersion}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* In-Process Queue Depth & Pipeline Diagram */}
          <div className="p-4 rounded-lg bg-surface border border-border">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Layers size={15} className="text-text-muted" aria-hidden="true" />
                <h4 className="text-xs font-bold text-text">
                  Hàng đợi xử lý &amp; pipeline Florence-2 (F2-v13)
                </h4>
              </div>

              <div className="text-2xs font-mono text-text-muted">
                Hàng đợi in-process: <span className="text-text font-bold tabular-nums">1 / {config.maxQueueDepthPerWorker * workers.length} slots</span>
              </div>
            </div>

            {/* Pipeline Stage Badges */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs mb-3">
              <div className="p-2 rounded-md bg-surface-subtle text-text">
                <div className="text-2xs text-text-muted">Giai đoạn 1</div>
                <div className="text-xs font-bold text-text mt-0.5">Florence-2 OD</div>
                <div className="text-2xs text-text-muted font-mono">&lt;OD&gt; Zero-shot</div>
              </div>
              <div className="p-2 rounded-md bg-surface-subtle text-text">
                <div className="text-2xs text-text-muted">Giai đoạn 2</div>
                <div className="text-xs font-bold text-text mt-0.5">WordNet Filter</div>
                <div className="text-2xs text-text-muted font-mono">Concrete nouns</div>
              </div>
              <div className="p-2 rounded-md bg-surface-subtle text-text">
                <div className="text-2xs text-text-muted">Giai đoạn 3</div>
                <div className="text-xs font-bold text-text mt-0.5">CLIP Verify</div>
                <div className="text-2xs text-text-muted font-mono">Floor: {config.clipScoreFloor}</div>
              </div>
              <div className="p-2 rounded-md bg-surface-subtle text-text">
                <div className="text-2xs text-text-muted">Giai đoạn 4</div>
                <div className="text-xs font-bold text-text mt-0.5">SAM Mask Crop</div>
                <div className="text-2xs text-text-muted font-mono">
                  {config.fastModeEnabled ? 'Bỏ qua (Fast Mode)' : 'Alpha PNG Cutout'}
                </div>
              </div>
              <div className="p-2 rounded-md bg-surface-subtle text-text">
                <div className="text-2xs text-text-muted">Giai đoạn 5</div>
                <div className="text-xs font-bold text-text mt-0.5">Dict Mapping</div>
                <div className="text-2xs text-text-muted font-mono">SS-04 Oxford</div>
              </div>
            </div>

            {/* Currently Processing Job Banner */}
            {activeRequests.length > 0 && (
              <div className="p-2.5 rounded-md bg-surface-subtle flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-warning" aria-hidden="true" />
                  <span className="text-text font-bold">Đang xử lý: {activeRequests[0].id}</span>
                  <span className="text-text-muted">({activeRequests[0].learnerName})</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-warning-dark font-bold">Nhãn dự đoán: {activeRequests[0].predictedLabel}</span>
                  <span className="text-text-muted">Thời gian chạy: {(activeRequests[0].processingTimeMs / 1000).toFixed(1)}s</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right 4 Cols: Operational Hot Controls */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center gap-2">
            <Sliders size={16} className="text-text-muted" aria-hidden="true" />
            <h3 className="text-xs font-bold text-text uppercase tracking-wider">
              Tham số vận hành
            </h3>
          </div>

          <div className="p-4 rounded-lg bg-surface border border-border space-y-4">
            {/* Control 1: Fast Mode Switch */}
            <div className="pb-3 border-b border-border flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-text flex items-center gap-1.5">
                  <span>Fast Mode (Demo SLA)</span>
                  {config.fastModeEnabled && (
                    <span className="w-1.5 h-1.5 rounded-full bg-warning" aria-hidden="true" />
                  )}
                </div>
                <div className="text-2xs text-text-muted mt-0.5">
                  Bỏ qua SAM &amp; Tiled OD để xử lý dưới 10s
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={config.fastModeEnabled}
                aria-label="Bật hoặc tắt Fast Mode"
                onClick={toggleFastMode}
                className={`w-11 h-6 rounded-full transition-colors relative p-0.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info focus-visible:ring-offset-2 ${
                  config.fastModeEnabled ? 'bg-warning' : 'bg-border-strong'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-card transition-transform ${
                    config.fastModeEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Control 2: Daily Quota per Learner */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="aiscan-daily-quota" className="font-semibold text-text">Hạn mức quét mỗi ngày:</label>
                <span className="font-mono font-bold text-primary-dark tabular-nums">
                  {config.dailyQuotaPerLearner} lượt/ngày
                </span>
              </div>
              <input
                id="aiscan-daily-quota"
                type="range"
                min="5"
                max="50"
                step="5"
                value={config.dailyQuotaPerLearner}
                onChange={(e) => handleQuotaChange(Number(e.target.value))}
                className="w-full accent-primary-solid cursor-pointer"
              />
              <div className="flex justify-between text-2xs font-mono text-text-muted">
                <span>5 lượt</span>
                <span>Mặc định: 20 lượt</span>
                <span>50 lượt</span>
              </div>
            </div>

            {/* Control 3: CLIP Score Floor Threshold */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="aiscan-clip-floor" className="font-semibold text-text">Ngưỡng CLIP tối thiểu:</label>
                <span className="font-mono font-bold text-warning-dark tabular-nums">
                  {config.clipScoreFloor} (Biên độ ±0.02)
                </span>
              </div>
              <input
                id="aiscan-clip-floor"
                type="range"
                min="0.18"
                max="0.32"
                step="0.01"
                value={config.clipScoreFloor}
                onChange={(e) => handleClipFloorChange(Number(e.target.value))}
                className="w-full accent-snapy cursor-pointer"
              />
              <div className="flex justify-between text-2xs font-mono text-text-muted">
                <span>0.18 (Nới lỏng)</span>
                <span>0.23 (Chuẩn F2-v13)</span>
                <span>0.32 (Nghiêm ngặt)</span>
              </div>
            </div>

            {/* Control 4: Max Queue Depth per Worker */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="aiscan-queue-limit" className="font-semibold text-text">Giới hạn hàng đợi mỗi worker:</label>
                <span className="font-mono font-bold text-text tabular-nums">
                  {config.maxQueueDepthPerWorker} slots
                </span>
              </div>
              <input
                id="aiscan-queue-limit"
                type="range"
                min="5"
                max="25"
                step="1"
                value={config.maxQueueDepthPerWorker}
                onChange={(e) => handleQueueLimitChange(Number(e.target.value))}
                className="w-full accent-text cursor-pointer"
              />
              <p className="text-2xs text-text-muted leading-relaxed">
                Vượt quá slot này backend sẽ trả ngay mã lỗi <code>AI_QUEUE_FULL</code> để bảo vệ VRAM.
              </p>
            </div>

            {/* Control 5: Auto-Archive Trash Scans */}
            <div className="pt-2 border-t border-border flex items-center justify-between gap-3">
              <div>
                <label htmlFor="aiscan-auto-archive" className="text-xs font-bold text-text cursor-pointer">Tự xóa ảnh tạm</label>
                <div className="text-2xs text-text-muted mt-0.5">
                  Xóa crop ảnh sau 24h nếu người học không lưu
                </div>
              </div>
              <input
                id="aiscan-auto-archive"
                type="checkbox"
                checked={config.autoArchiveTrashScans}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    autoArchiveTrashScans: e.target.checked,
                  })
                }
                className="rounded accent-primary-solid focus-visible:ring-2 focus-visible:ring-info h-4 w-4 shrink-0"
              />
            </div>

            {/* SLA & Guardrails Note */}
            <div className="p-2.5 rounded-md bg-info-light border border-info/30 text-xs text-info-dark">
              <div className="flex items-center gap-1.5 font-bold text-2xs mb-1">
                <AlertTriangle size={12} aria-hidden="true" />
                <span>Cảnh báo quá tải</span>
              </div>
              <p className="text-2xs leading-relaxed">
                Khi GPU chậm hoặc hàng đợi đạt 80%, hệ thống gửi cảnh báo Slack và gợi ý bật Fast Mode.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
