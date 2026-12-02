import React, { useState, useEffect, useMemo } from 'react';
import {
  AIScanTab,
  AIScanQueueItem,
  GPUWorkerNode,
  OperationalConfig,
  AIScanEngineHealth,
  AIScanRequest,
  FineTuneSample,
} from '../../domains/ai-scan/types';
import {
  MOCK_AI_SCAN_HEALTH,
  DEFAULT_OPERATIONAL_CONFIG,
  MOCK_GPU_WORKERS,
  MOCK_AI_SCAN_QUEUE,
  MOCK_SCAN_REQUESTS,
  MOCK_FINE_TUNE_SAMPLES,
  MOCK_CONFUSION_PAIRS,
} from '../../domains/ai-scan/mock-data';
import { computeAIScanRibbonMetrics } from '../../domains/ai-scan/selectors';
import { AIScanMetricsRibbon } from './components/AIScanMetricsRibbon';
import { AIScanTabNav } from './components/AIScanTabNav';
import { LiveEngineMonitorTab } from './components/LiveEngineMonitorTab';
import { ReviewQueueTab } from './components/ReviewQueueTab';
import { ScanRequestsExplorerTab } from './components/ScanRequestsExplorerTab';
import { FineTuningDatasetTab } from './components/FineTuningDatasetTab';
import { CEFRLevel } from '../../domains/flashcard/types';
import { RotateCw } from 'lucide-react';
import { Badge, Button, PageHeader } from '../../components/ui';
import { useToast } from '../../components/ui/Toast';

interface AIScanMonitorPageProps {
  activeNav?: string;
  onNavigate?: (navId: string) => void;
  onWordChange?: (wordName: string) => void;
}

export const AIScanMonitorPage: React.FC<AIScanMonitorPageProps> = ({
  activeNav,
  onNavigate,
  onWordChange,
}) => {
  // Active Tab: sync with activeNav if entered from Sidebar
  const [activeTab, setActiveTab] = useState<AIScanTab>(() => {
    return activeNav === 'ai-queue' ? 'review-queue' : 'live-monitor';
  });

  // Sync if activeNav changes externally
  useEffect(() => {
    if (activeNav === 'ai-queue') {
      setActiveTab('review-queue');
    } else if (activeNav === 'ai-monitor') {
      setActiveTab('live-monitor');
    }
  }, [activeNav]);

  // Domain States
  const [health] = useState<AIScanEngineHealth>(MOCK_AI_SCAN_HEALTH);
  const [config, setConfig] = useState<OperationalConfig>(DEFAULT_OPERATIONAL_CONFIG);
  const [workers, setWorkers] = useState<GPUWorkerNode[]>(MOCK_GPU_WORKERS);
  const [queueItems, setQueueItems] = useState<AIScanQueueItem[]>(MOCK_AI_SCAN_QUEUE);
  const [requests] = useState<AIScanRequest[]>(MOCK_SCAN_REQUESTS);
  const [samples, setSamples] = useState<FineTuneSample[]>(MOCK_FINE_TUNE_SAMPLES);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState('Vừa cập nhật');

  const { show: showToast, node: toastNode } = useToast();

  // Aggregated Ribbon Metrics
  const ribbonMetrics = useMemo(
    () => computeAIScanRibbonMetrics(health, queueItems),
    [health, queueItems]
  );

  const pendingP1 = queueItems.filter((q) => q.status === 'pending' && q.priority === 'P1').length;
  const pendingQueueCount = queueItems.filter((q) => q.status === 'pending').length;

  // Handlers
  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      setLastUpdated(new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }));
      // Simulate minor VRAM / temperature fluctuations
      setWorkers((prev) =>
        prev.map((w, idx) => ({
          ...w,
          temperatureC: idx === 0 ? 66 + Math.floor(Math.random() * 4) : 51 + Math.floor(Math.random() * 3),
          vramUsedMb: idx === 0 ? 13200 + Math.floor(Math.random() * 400) : 9100 + Math.floor(Math.random() * 200),
        }))
      );
      showToast('Đã làm mới telemetry cụm GPU worker và hàng đợi');
    }, 450);
  };

  const handleApproveItem = (itemId: string) => {
    const target = queueItems.find((q) => q.id === itemId);
    if (!target) return;

    setQueueItems((prev) =>
      prev.map((q) =>
        q.id === itemId
          ? {
              ...q,
              status: 'reviewed',
              reviewedAt: new Date().toISOString(),
              assignedOperator: 'Admin Lead',
            }
          : q
      )
    );
    showToast(`Đã xác nhận nhãn AI "${target.predictedLabel}" là chính xác`);
  };

  const handleRejectItem = (itemId: string) => {
    setQueueItems((prev) =>
      prev.map((q) =>
        q.id === itemId
          ? {
              ...q,
              status: 'rejected',
              reviewedAt: new Date().toISOString(),
              assignedOperator: 'Admin Lead',
            }
          : q
      )
    );
    showToast('Đã loại bỏ ảnh lỗi khỏi hàng đợi kiểm duyệt');
  };

  const handleApplyCorrection = (
    itemId: string,
    correctedWord: string,
    cefr: CEFRLevel,
    meaningVi: string,
    reason: string
  ) => {
    const target = queueItems.find((q) => q.id === itemId);
    if (!target) return;

    setQueueItems((prev) =>
      prev.map((q) =>
        q.id === itemId
          ? {
              ...q,
              status: 'corrected',
              correctedWord,
              correctedCefr: cefr,
              correctedMeaningVi: meaningVi,
              correctionReason: reason,
              reviewedAt: new Date().toISOString(),
              assignedOperator: 'Admin Lead',
            }
          : q
      )
    );

    // Add new Fine-Tune sample
    const newSample: FineTuneSample = {
      id: `ft-sample-${Date.now()}`,
      scanRequestId: target.requestId || target.id,
      imageUrl: target.thumbnailUrl,
      originalLabel: target.predictedLabel,
      verifiedLabel: correctedWord,
      cefr,
      boundingBox: target.boundingBox || [200, 200, 800, 800],
      operator: 'Admin Lead',
      verifiedAt: new Date().toISOString(),
      status: 'ready',
    };
    setSamples((prev) => [newSample, ...prev]);

    if (onWordChange) {
      onWordChange(correctedWord);
    }

    showToast(
      `Đã sửa thành "${correctedWord}" [${cefr}] và đưa vào tập dữ liệu Fine-Tuning`
    );
  };

  const handleConfigChange = (newConfig: OperationalConfig) => {
    setConfig(newConfig);
    if (newConfig.fastModeEnabled !== config.fastModeEnabled) {
      showToast(
        newConfig.fastModeEnabled
          ? 'Đã bật Fast Mode (bỏ qua SAM và Tiled OD, độ trễ < 10s).'
          : 'Đã chuyển về pipeline đầy đủ (Florence-2, SAM Mask, Tiled OD).'
      );
    } else {
      showToast('Đã cập nhật cấu hình AI service.');
    }
  };

  const handleExportDataset = () => {
    const cocoExport = {
      info: {
        description: 'SnapVocab Active Learning Florence-2 Fine-Tuning Dataset',
        version: '1.0',
        year: 2026,
        contributor: 'SnapVocab Admin Operators',
        date_created: new Date().toISOString(),
      },
      categories: samples.map((s, idx) => ({
        id: idx + 1,
        name: s.verifiedLabel,
        cefr: s.cefr,
      })),
      annotations: samples.map((s, idx) => ({
        id: idx + 101,
        image_id: idx + 1,
        category_id: idx + 1,
        bbox: s.boundingBox,
        operator: s.operator,
        verified_at: s.verifiedAt,
      })),
    };

    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(cocoExport, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `florence2_active_learning_${Date.now()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.removeChild(downloadAnchor);

    // Mark ready samples as exported
    setSamples((prev) =>
      prev.map((s) => (s.status === 'ready' ? { ...s, status: 'exported' } : s))
    );
    showToast(`Đã xuất bộ dữ liệu COCO (${samples.length} mẫu).`);
  };

  const handleNavigateToContentStudio = (wordName: string) => {
    if (onWordChange) {
      onWordChange(wordName);
    }
    if (onNavigate) {
      onNavigate('content-studio');
    }
  };

  return (
    <div className="h-full w-full overflow-y-auto bg-background p-4 sm:p-6 space-y-4">
      {/* Toast Notification */}
      {toastNode}

      {/* Top Action Bar */}
      <PageHeader
        title="Giám sát AI Scan"
        description="Theo dõi GPU worker, hàng đợi xử lý và duyệt lỗi nhận diện ảnh."
        actions={
          <>
            <Badge tone="neutral" className="font-mono">Florence-2 · SAM · CLIP</Badge>
            {config.fastModeEnabled && (
              <Badge tone="warning" className="font-mono">Fast Mode: đang bật</Badge>
            )}
            <span className="hidden sm:inline-flex items-center gap-1.5 text-2xs font-mono text-text-muted">
              <span className="w-2 h-2 rounded-full bg-primary-solid" aria-hidden="true" />
              {lastUpdated}
            </span>
            <Button
              size="sm"
              icon={<RotateCw />}
              label="Làm mới toàn bộ số liệu AI Scan"
              loading={isRefreshing}
              onClick={handleRefresh}
            />
          </>
        }
      />

      {/* Layer 1: High-Density Metric Ribbon */}
      <section>
        <AIScanMetricsRibbon
          metrics={ribbonMetrics}
          onSelectMetricCard={(cardId) => {
            if (cardId === 'pending-review') {
              setActiveTab('review-queue');
            } else if (cardId === 'gpu-cluster' || cardId === 'latency-p95') {
              setActiveTab('live-monitor');
            } else if (cardId === 'scans-today') {
              setActiveTab('requests-history');
            }
          }}
        />
      </section>

      {/* Layer 2: Operational Tab Navigation */}
      <section className="bg-surface rounded-lg border border-border overflow-hidden">
        <AIScanTabNav
          activeTab={activeTab}
          onTabChange={setActiveTab}
          pendingQueueCount={pendingQueueCount}
          urgentReportCount={pendingP1}
        />

        {/* Layer 3: Active Tab Content Workspaces */}
        <div className="p-4 bg-background">
          {activeTab === 'live-monitor' && (
            <LiveEngineMonitorTab
              workers={workers}
              config={config}
              health={health}
              activeRequests={requests.filter((r) => r.status === 'PROCESSING')}
              onConfigChange={handleConfigChange}
              onRefresh={handleRefresh}
              isRefreshing={isRefreshing}
            />
          )}

          {activeTab === 'review-queue' && (
            <ReviewQueueTab
              queueItems={queueItems}
              onApproveItem={handleApproveItem}
              onRejectItem={handleRejectItem}
              onApplyCorrection={handleApplyCorrection}
              onNavigateToContentStudio={handleNavigateToContentStudio}
            />
          )}

          {activeTab === 'requests-history' && (
            <ScanRequestsExplorerTab requests={requests} />
          )}

          {activeTab === 'dataset-tuning' && (
            <FineTuningDatasetTab
              samples={samples}
              confusionPairs={MOCK_CONFUSION_PAIRS}
              onExportDataset={handleExportDataset}
            />
          )}
        </div>
      </section>
    </div>
  );
};
