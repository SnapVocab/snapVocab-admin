import React, { useState, useEffect } from 'react';
import { AIScanQueueItem, BoundingBox } from '../../../domains/ai-scan/types';
import { getConfidenceBadge } from '../../../domains/ai-scan/selectors';
import { INITIAL_VOCABULARY } from '../../../domains/vocabulary/mock-data';
import { CEFRLevel } from '../../../domains/flashcard/types';
import {
  Camera,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Search,
  BookOpen,
  ArrowRight,
  Save,
  Tag,
  Clock,
  User,
} from 'lucide-react';
import { Badge, Button } from '../../../components/ui';

interface InspectionCorrectionPanelProps {
  item: AIScanQueueItem;
  onApprove: (itemId: string) => void;
  onReject: (itemId: string) => void;
  onApplyCorrection: (
    itemId: string,
    correctedWord: string,
    cefr: CEFRLevel,
    meaningVi: string,
    reason: string
  ) => void;
  onNavigateToContentStudio?: (wordName: string) => void;
}

export const InspectionCorrectionPanel: React.FC<InspectionCorrectionPanelProps> = ({
  item,
  onApprove,
  onReject,
  onApplyCorrection,
  onNavigateToContentStudio,
}) => {
  // Visual Mode: 'original' | 'sam-mask' | 'crop'
  const [viewMode, setViewMode] = useState<'original' | 'sam-mask' | 'crop'>('original');

  // Correction Form State
  const [searchWordQuery, setSearchWordQuery] = useState('');
  const [selectedWord, setSelectedWord] = useState(item.correctedWord || item.predictedLabel);
  const [selectedCefr, setSelectedCefr] = useState<CEFRLevel>(item.suggestedCefr || 'A1');
  const [meaningVi, setMeaningVi] = useState(item.correctedMeaningVi || '');
  const [correctionReason, setCorrectionReason] = useState(
    item.correctionReason ||
      (item.priority === 'P1'
        ? 'Hiệu chỉnh theo phản hồi người học báo sai nhãn'
        : 'Hiệu chỉnh do độ tin cậy AI dưới 75%')
  );

  // Sync state when selected item changes
  useEffect(() => {
    setSelectedWord(item.correctedWord || item.predictedLabel);
    setSelectedCefr(item.correctedCefr || item.suggestedCefr || 'A1');
    setMeaningVi(item.correctedMeaningVi || '');
    setSearchWordQuery('');
    setViewMode('original');
    setCorrectionReason(
      item.correctionReason ||
        (item.priority === 'P1'
          ? 'Hiệu chỉnh theo phản hồi người học báo sai nhãn'
          : 'Hiệu chỉnh do độ tin cậy AI dưới 75%')
    );
  }, [item]);

  const confBadge = getConfidenceBadge(item.confidence);

  // Quick suggestions based on item
  const getSuggestions = () => {
    if (item.predictedLabel.includes('coffee') || item.predictedLabel.includes('cup')) {
      return ['thermos', 'travel mug', 'tumbler'];
    }
    if (item.predictedLabel.includes('textbook')) {
      return ['notebook', 'workbook', 'exercise book'];
    }
    if (item.predictedLabel.includes('sunglasses')) {
      return ['reading glasses', 'spectacles', 'eyewear'];
    }
    if (item.predictedLabel.includes('backpack')) {
      return ['school bag', 'rucksack', 'satchel'];
    }
    return ['bottle', 'cup', 'notebook', 'glasses'];
  };

  // Filter dictionary words
  const matchingVocab = INITIAL_VOCABULARY.filter(
    (v) =>
      v.word.toLowerCase().includes(searchWordQuery.toLowerCase().trim()) ||
      v.meanings.some((m) =>
        m.definitionVi.toLowerCase().includes(searchWordQuery.toLowerCase().trim())
      )
  );

  const handlePickDictionaryWord = (word: string, cefr: CEFRLevel, defVi: string) => {
    setSelectedWord(word);
    setSelectedCefr(cefr);
    setMeaningVi(defVi);
    setSearchWordQuery('');
  };

  const handleConfirmCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWord.trim()) return;
    onApplyCorrection(
      item.id,
      selectedWord.trim(),
      selectedCefr,
      meaningVi.trim(),
      correctionReason.trim()
    );
  };

  // Convert bounding box [ymin, xmin, ymax, xmax] (0-1000) to SVG percentage rect
  const bbox: BoundingBox = item.boundingBox || [200, 200, 800, 800];
  const [ymin, xmin, ymax, xmax] = bbox;
  const topPct = (ymin / 1000) * 100;
  const leftPct = (xmin / 1000) * 100;
  const widthPct = ((xmax - xmin) / 1000) * 100;
  const heightPct = ((ymax - ymin) / 1000) * 100;

  return (
    <div className="bg-surface border border-border rounded-lg flex flex-col h-full overflow-hidden">
      {/* Panel Header */}
      <div className="p-3.5 border-b border-border bg-surface-subtle/50 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Camera size={15} className="text-text-muted shrink-0" aria-hidden="true" />
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-bold text-text">
                Kiểm tra ảnh &amp; sửa nhãn
              </h3>
              <span className="text-2xs font-mono text-text-muted">
                [{item.requestId || item.id}]
              </span>
            </div>
            <div className="text-2xs text-text-muted flex items-center gap-2 mt-0.5 tabular-nums">
              <span className="flex items-center gap-1">
                <Clock size={11} aria-hidden="true" />
                <span>{new Date(item.capturedAt).toLocaleTimeString('vi-VN')}</span>
              </span>
              <span>·</span>
              <span className="flex items-center gap-1 font-mono">
                <User size={11} aria-hidden="true" />
                <span>{item.learnerId || 'user-mobile'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Priority and Status Badges */}
        <div className="flex items-center gap-2">
          {item.priority === 'P1' ? (
            <Badge tone="danger" className="font-mono">
              P1 · Báo lỗi người học
            </Badge>
          ) : (
            <Badge tone="warning" className="font-mono">
              P2 · Low Confidence
            </Badge>
          )}

          <Badge
            tone={
              item.status === 'corrected'
                ? 'success'
                : item.status === 'rejected'
                ? 'danger'
                : 'warning'
            }
            className="font-mono uppercase"
          >
            {item.status}
          </Badge>
        </div>
      </div>

      {/* Main Content: Split 2 columns (Left: Visual Preview, Right: AI Diagnostics & 1-Click Form) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 overflow-y-auto">
        {/* Left 6 cols: Visual Preview */}
        <div className="lg:col-span-6 p-4 border-r border-border flex flex-col justify-between bg-surface-subtle/30">
          <div>
            {/* View Mode Switcher */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-text uppercase tracking-wider">
                Ảnh chụp
              </span>
              <div
                role="tablist"
                aria-label="Chế độ xem ảnh"
                className="flex items-center gap-1 bg-surface border border-border p-0.5 rounded-lg text-2xs font-medium"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'original'}
                  onClick={() => setViewMode('original')}
                  className={`px-2 py-0.5 rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info ${
                    viewMode === 'original'
                      ? 'bg-primary-solid text-white font-bold'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  Ảnh gốc &amp; khung bao
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'sam-mask'}
                  onClick={() => setViewMode('sam-mask')}
                  className={`px-2 py-0.5 rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info ${
                    viewMode === 'sam-mask'
                      ? 'bg-primary-solid text-white font-bold'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  SAM Mask
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'crop'}
                  onClick={() => setViewMode('crop')}
                  className={`px-2 py-0.5 rounded transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info ${
                    viewMode === 'crop'
                      ? 'bg-primary-solid text-white font-bold'
                      : 'text-text-muted hover:text-text'
                  }`}
                >
                  Flashcard Crop
                </button>
              </div>
            </div>

            {/* Image Stage Container */}
            <div className="relative aspect-[4/3] rounded-lg overflow-hidden bg-neutral-900 border border-border flex items-center justify-center group">
              {viewMode === 'original' && (
                <>
                  <img
                    src={item.originalImageUrl || item.thumbnailUrl}
                    alt={item.predictedLabel}
                    className="w-full h-full object-contain"
                  />
                  {/* SVG Bounding Box Overlay */}
                  <div
                    className="absolute border-2 border-warning bg-warning/10 rounded-sm pointer-events-none transition-colors"
                    style={{
                      top: `${topPct}%`,
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`,
                    }}
                  >
                    <div className="absolute -top-6 left-0 bg-text text-white text-2xs font-mono font-bold px-1.5 py-0.5 rounded flex items-center gap-1 whitespace-nowrap">
                      <span>{item.predictedLabel}</span>
                      <span>({Math.round(item.confidence * 100)}%)</span>
                    </div>
                  </div>
                </>
              )}

              {viewMode === 'sam-mask' && (
                <div className="relative w-full h-full flex items-center justify-center">
                  <img
                    src={item.originalImageUrl || item.thumbnailUrl}
                    alt="SAM Mask"
                    className="w-full h-full object-contain opacity-50 grayscale"
                  />
                  {/* Simulated SAM segmentation mask overlay */}
                  <div
                    className="absolute border-2 border-primary bg-primary/30 rounded-lg pointer-events-none"
                    style={{
                      top: `${topPct}%`,
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`,
                    }}
                  >
                    <span className="absolute top-1 left-1 bg-primary-solid text-white text-2xs font-mono px-1.5 py-0.5 rounded">
                      SAM ViT-H Mask (IoU 0.94)
                    </span>
                  </div>
                </div>
              )}

              {viewMode === 'crop' && (
                <div className="relative w-full h-full flex items-center justify-center p-6 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px]">
                  <img
                    src={item.cropUrl || item.thumbnailUrl}
                    alt="Flashcard Crop"
                    className="max-h-full max-w-full object-contain drop-shadow-md"
                  />
                  <div className="absolute bottom-2 right-2 bg-surface/90 text-text-muted text-2xs font-mono px-2 py-0.5 rounded border border-border">
                    R2 Asset (250x250 PNG Cutout)
                  </div>
                </div>
              )}
            </div>

            {/* Bounding Box Coordinates Table */}
            <div className="mt-3 p-2.5 rounded-lg bg-surface border border-border text-2xs font-mono text-text-muted flex items-center justify-between tabular-nums">
              <span className="text-text font-semibold flex items-center gap-1">
                <Tag size={12} className="text-warning-dark" aria-hidden="true" />
                <span>Tọa độ Box:</span>
              </span>
              <span>
                [{ymin}, {xmin}, {ymax}, {xmax}] (0-1000 Scale)
              </span>
            </div>
          </div>

          {/* Learner Feedback Note if P1 */}
          {item.learnerNote && (
            <div
              className={`mt-3 p-3 rounded-lg border text-xs leading-relaxed ${
                item.priority === 'P1'
                  ? 'bg-danger-light/50 border-danger/30 text-danger-dark'
                  : 'bg-surface border-border text-text-muted'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold mb-1">
                <AlertTriangle
                  size={13}
                  aria-hidden="true"
                  className={item.priority === 'P1' ? 'text-danger-dark' : 'text-warning-dark'}
                />
                <span>Phản ánh từ người học:</span>
              </div>
              <p className="text-2xs text-text italic">
                &ldquo;{item.learnerNote}&rdquo;
              </p>
            </div>
          )}
        </div>

        {/* Right 6 cols: AI Diagnostics & 1-Click Correction Studio */}
        <div className="lg:col-span-6 p-4 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            {/* AI Diagnostics Card */}
            <div className="p-3 rounded-lg bg-surface-subtle/80 border border-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-2xs font-bold text-text-muted uppercase tracking-wider">
                  Kết quả nhận diện (Florence-2)
                </span>
                <span
                  className={`text-2xs font-mono font-bold px-2 py-0.5 rounded-full border ${confBadge.badgeClass}`}
                >
                  {confBadge.text}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <div className="text-2xs text-text-muted">Nhãn dự đoán</div>
                  <div className="font-bold text-text font-mono text-sm mt-0.5">
                    {item.predictedLabel}
                  </div>
                </div>
                <div>
                  <div className="text-2xs text-text-muted">Nguồn nhận diện</div>
                  <div className="font-semibold text-text font-mono mt-0.5">
                    {item.detectionSource || 'OD'}
                  </div>
                </div>
                <div>
                  <div className="text-2xs text-text-muted">Điểm CLIP</div>
                  <div className="font-bold text-warning-dark font-mono tabular-nums mt-0.5">
                    {item.clipScore || 0.25} / 0.23 floor
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Suggestions Pills */}
            <div>
              <div className="text-2xs font-semibold text-text-muted mb-1.5">
                Gợi ý nhãn:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {getSuggestions().map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => {
                      setSelectedWord(sug);
                      const match = INITIAL_VOCABULARY.find(
                        (v) => v.word.toLowerCase() === sug.toLowerCase()
                      );
                      if (match) {
                        setSelectedCefr(match.cefr);
                        setMeaningVi(match.meanings[0]?.definitionVi || '');
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info ${
                      selectedWord.toLowerCase() === sug.toLowerCase()
                        ? 'bg-text text-white border-text'
                        : 'bg-surface hover:bg-surface-subtle border-border text-text'
                    }`}
                  >
                    + {sug}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Dictionary Search */}
            <div className="space-y-1 relative">
              <label htmlFor="aiscan-dict-search" className="text-2xs font-semibold text-text-muted block">
                Tra từ điển:
              </label>
              <div className="relative">
                <input
                  id="aiscan-dict-search"
                  type="text"
                  value={searchWordQuery}
                  onChange={(e) => setSearchWordQuery(e.target.value)}
                  placeholder="Tìm từ vựng hoặc nghĩa tiếng Việt..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-surface border border-border text-xs focus:outline-none focus:ring-2 focus:ring-info"
                />
                <Search
                  size={13}
                  aria-hidden="true"
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted"
                />
              </div>

              {/* Autocomplete Dropdown if query */}
              {searchWordQuery.trim().length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-surface border border-border rounded-lg shadow-elevated z-20 max-h-40 overflow-y-auto">
                  {matchingVocab.length > 0 ? (
                    matchingVocab.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() =>
                          handlePickDictionaryWord(
                            v.word,
                            v.cefr,
                            v.meanings[0]?.definitionVi || ''
                          )
                        }
                        className="w-full text-left px-3 py-2 border-b border-border/60 hover:bg-surface-subtle flex items-center justify-between text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-info"
                      >
                        <div>
                          <span className="font-bold text-text">{v.word}</span>{' '}
                          <span className="text-2xs text-text-muted font-mono">
                            {v.phonetic}
                          </span>
                          <div className="text-2xs text-text-muted truncate max-w-xs">
                            {v.meanings[0]?.definitionVi}
                          </div>
                        </div>
                        <Badge tone="success" className="font-mono">
                          {v.cefr}
                        </Badge>
                      </button>
                    ))
                  ) : (
                    <div className="p-3 text-xs text-text-muted text-center">
                      Không thấy trong từ điển, có thể nhập trực tiếp.
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Form Fields: Word, CEFR, Meaning */}
            <form onSubmit={handleConfirmCorrection} className="space-y-3 pt-1">
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2 space-y-1">
                  <label htmlFor="aiscan-corrected-word" className="text-2xs font-semibold text-text block">
                    Từ chuẩn:
                  </label>
                  <input
                    id="aiscan-corrected-word"
                    type="text"
                    required
                    value={selectedWord}
                    onChange={(e) => setSelectedWord(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border font-mono font-bold text-xs focus:outline-none focus:ring-2 focus:ring-info"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="aiscan-corrected-cefr" className="text-2xs font-semibold text-text block">
                    Cấp độ CEFR:
                  </label>
                  <select
                    id="aiscan-corrected-cefr"
                    value={selectedCefr}
                    onChange={(e) => setSelectedCefr(e.target.value as CEFRLevel)}
                    className="w-full px-2 py-1.5 rounded-lg bg-surface border border-border font-mono font-bold text-xs focus:outline-none focus:ring-2 focus:ring-info"
                  >
                    {(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as CEFRLevel[]).map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="aiscan-corrected-meaning" className="text-2xs font-semibold text-text block">
                  Nghĩa tiếng Việt:
                </label>
                <input
                  id="aiscan-corrected-meaning"
                  type="text"
                  value={meaningVi}
                  onChange={(e) => setMeaningVi(e.target.value)}
                  placeholder="Ví dụ: bình giữ nhiệt chân không"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-xs focus:outline-none focus:ring-2 focus:ring-info"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="aiscan-correction-reason" className="text-2xs font-semibold text-text block">
                  Lý do sửa:
                </label>
                <input
                  id="aiscan-correction-reason"
                  type="text"
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-surface border border-border text-xs text-text-muted focus:outline-none focus:ring-2 focus:ring-info"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <Button
                  variant="danger-outline"
                  icon={<XCircle />}
                  onClick={() => onReject(item.id)}
                  title="Ảnh hỏng hoặc không đạt yêu cầu"
                >
                  Loại bỏ ảnh lỗi
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    icon={<CheckCircle2 className="text-primary-dark" />}
                    onClick={() => onApprove(item.id)}
                  >
                    Duyệt nhãn AI
                  </Button>

                  <Button type="submit" variant="primary" icon={<Save />}>
                    Lưu vào tập huấn luyện
                  </Button>
                </div>
              </div>
            </form>
          </div>

          {/* Quick link to Content Studio if word matches */}
          <div className="pt-2 border-t border-border flex items-center justify-between text-2xs text-text-muted">
            <span className="flex items-center gap-1">
              <BookOpen size={12} className="text-primary-dark" aria-hidden="true" />
              <span>Nhãn sau khi duyệt sẽ cập nhật cho ứng dụng và tập huấn luyện.</span>
            </span>
            {onNavigateToContentStudio && (
              <button
                type="button"
                onClick={() => onNavigateToContentStudio(selectedWord)}
                className="text-primary-dark hover:underline font-semibold flex items-center gap-1 text-2xs focus:outline-none focus-visible:ring-2 focus-visible:ring-info rounded"
              >
                <span>Mở trong Content Studio</span>
                <ArrowRight size={11} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
