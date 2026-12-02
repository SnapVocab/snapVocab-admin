import React, { useState } from 'react';
import { Volume2, RotateCw, Bookmark, CheckCircle2, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { CardViewModel, CEFRLevel } from '../../domains/flashcard/types';

interface FlashcardPreviewProps {
  card: CardViewModel;
}

const CEFR_COLORS: Record<CEFRLevel, { bg: string; text: string; border: string }> = {
  A1: { bg: 'bg-primary-light', text: 'text-primary-dark', border: 'border-primary/30' },
  A2: { bg: 'bg-info-light', text: 'text-info-dark', border: 'border-info/30' },
  B1: { bg: 'bg-warning-light', text: 'text-warning-dark', border: 'border-warning/40' },
  B2: { bg: 'bg-reward-light', text: 'text-reward-dark', border: 'border-reward/40' },
  C1: { bg: 'bg-surface-subtle', text: 'text-text', border: 'border-border-strong' },
  C2: { bg: 'bg-danger-light', text: 'text-danger-dark', border: 'border-danger/30' },
};

export const FlashcardPreview: React.FC<FlashcardPreviewProps> = ({ card }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [activeMeaningIdx, setActiveMeaningIdx] = useState(0);

  const cefrStyle = CEFR_COLORS[card.cefr] || CEFR_COLORS.B1;
  const currentMeaning = card.meanings[activeMeaningIdx] || card.meanings[0];

  const handlePronounce = (e: React.MouseEvent) => {
    e.stopPropagation();

    // Check if custom audio URL is set
    if (card.audio?.sourceType === 'custom' && card.audio?.url) {
      try {
        const audio = new Audio(card.audio.url);
        setIsPlayingAudio(true);
        audio.onended = () => setIsPlayingAudio(false);
        audio.onerror = () => setIsPlayingAudio(false);
        audio.play().catch(() => setIsPlayingAudio(false));
        return;
      } catch (err) {
        console.error('Audio playback error', err);
      }
    }

    // Otherwise Web Speech API
    if ('speechSynthesis' in window && card.word) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(card.word);
      utterance.lang = card.audio?.voice || 'en-US';
      utterance.rate = card.audio?.speed || 1.0;
      utterance.pitch = card.audio?.pitch || 1.0;
      utterance.onstart = () => setIsPlayingAudio(true);
      utterance.onend = () => setIsPlayingAudio(false);
      utterance.onerror = () => setIsPlayingAudio(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  return (
    <div className="w-full max-w-[320px] mx-auto flex flex-col items-center">
      {/* View Mode Switcher */}
      <div className="w-full flex items-center justify-between mb-3 px-1 text-xs text-text-muted">
        <span className="font-semibold tracking-wide uppercase text-2xs">
          {isFlipped ? 'Mặt sau' : 'Mặt trước'}
        </span>
        <button
          type="button"
          onClick={() => setIsFlipped(!isFlipped)}
          aria-label="Lật thẻ học"
          className="flex items-center gap-1.5 text-primary-dark font-medium px-2 py-0.5 rounded-full hover:bg-primary-light transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info"
        >
          <RotateCw size={12} aria-hidden="true" />
          <span>Lật thẻ</span>
        </button>
      </div>

      {/* Realistic Flashcard Container */}
      <div
        onClick={() => setIsFlipped(!isFlipped)}
        className="w-full min-h-[440px] bg-surface rounded-2xl border-2 border-border/80 shadow-elevated p-5 flex flex-col justify-between cursor-pointer hover:border-primary/50 transition-colors relative overflow-hidden"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between w-full">
          <div className="flex items-center gap-1.5">
            <span
              className={`px-2 py-0.5 rounded-full text-2xs font-bold tracking-wider border ${cefrStyle.bg} ${cefrStyle.text} ${cefrStyle.border}`}
            >
              {card.cefr}
            </span>
            <span className="px-2 py-0.5 rounded-full text-2xs font-medium bg-surface-subtle text-text-muted border border-border">
              {currentMeaning?.partOfSpeech || card.partOfSpeech || 'từ vựng'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {card.source === 'SCAN' && (
              <span className="px-1.5 py-0.5 rounded text-2xs font-bold bg-warning-light text-warning-dark border border-warning/30">
                AI SCAN
              </span>
            )}
            <Bookmark size={15} aria-hidden="true" className="text-text-muted" />
          </div>
        </div>

        {/* Center Content */}
        {!isFlipped ? (
          /* FRONT SIDE */
          <div className="flex-1 flex flex-col justify-center items-center py-6 text-center">
            {card.media?.imageUrl && (
              <div className="w-full h-36 mb-4 rounded-xl overflow-hidden border border-border bg-surface-subtle relative group shadow-sm">
                <img
                  src={card.media.imageUrl}
                  alt={card.word}
                  className="w-full h-full object-cover"
                />
                {card.media.aiConfidence && (
                  <span className="absolute bottom-1.5 right-1.5 text-2xs font-mono bg-black/70 text-white px-1.5 py-0.5 rounded backdrop-blur-sm">
                    {(card.media.aiConfidence * 100).toFixed(0)}% khớp AI
                  </span>
                )}
              </div>
            )}

            <h3 className="text-3xl font-black text-text tracking-tight mb-1 font-sans">
              {card.word || <span className="text-text-muted italic">Từ vựng mới</span>}
            </h3>

            <div className="flex items-center gap-2 mt-1">
              <span className="text-sm font-mono text-text-muted">
                {card.phonetic || '/.../'}
              </span>
              <button
                type="button"
                onClick={handlePronounce}
                aria-label="Nghe phát âm"
                className={`p-1.5 rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-info ${
                  isPlayingAudio
                    ? 'bg-primary-solid text-white border-primary-solid shadow-sm'
                    : 'bg-primary-light text-primary-dark border-primary/30 hover:bg-primary/20'
                }`}
                title="Nghe phát âm"
              >
                <Volume2 size={15} aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs text-text-muted mt-5 flex items-center gap-1.5 font-medium">
              <Eye size={13} aria-hidden="true" className="text-primary-dark" />
              <span>Chạm thẻ để xem nghĩa & ví dụ</span>
            </p>
          </div>
        ) : (
          /* BACK SIDE */
          <div className="flex-1 flex flex-col justify-start py-2 text-left space-y-3">
            {/* Meaning pagination if multi-meaning */}
            {card.meanings.length > 1 && (
              <div
                className="flex items-center justify-between pb-1.5 border-b border-border/60 text-2xs"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-text-muted font-medium tabular-nums">
                  Nghĩa <strong className="text-primary-dark">{activeMeaningIdx + 1}</strong>/{card.meanings.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={activeMeaningIdx === 0}
                    onClick={() => setActiveMeaningIdx((prev) => Math.max(0, prev - 1))}
                    className="p-1 rounded hover:bg-surface-subtle disabled:opacity-30 text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-info"
                    aria-label="Nghĩa trước"
                  >
                    <ChevronLeft size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={activeMeaningIdx === card.meanings.length - 1}
                    onClick={() => setActiveMeaningIdx((prev) => Math.min(card.meanings.length - 1, prev + 1))}
                    className="p-1 rounded hover:bg-surface-subtle disabled:opacity-30 text-text focus:outline-none focus-visible:ring-2 focus-visible:ring-info"
                    aria-label="Nghĩa kế tiếp"
                  >
                    <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            <div>
              <div className="text-2xs font-bold text-primary-dark uppercase tracking-wider mb-1">
                Định nghĩa tiếng Việt
              </div>
              <p className="text-sm font-bold text-text leading-relaxed">
                {currentMeaning?.definitionVi || (
                  <span className="text-text-muted italic">Chưa có định nghĩa tiếng Việt</span>
                )}
              </p>
            </div>

            {currentMeaning?.definitionEn && (
              <div className="bg-surface-subtle p-2.5 rounded-lg border border-border/60">
                <div className="text-2xs font-semibold text-text-muted uppercase tracking-wider mb-0.5">
                  Định nghĩa tiếng Anh
                </div>
                <p className="text-xs text-text leading-relaxed">
                  {currentMeaning.definitionEn}
                </p>
              </div>
            )}

            {currentMeaning?.examples && currentMeaning.examples.length > 0 && (
              <div className="space-y-2 pt-1 border-t border-border/70">
                <div className="text-2xs font-bold text-text-muted uppercase tracking-wider">
                  Ví dụ ngữ cảnh ({currentMeaning.examples.length})
                </div>
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                  {currentMeaning.examples.map((ex, idx) => (
                    <div key={ex.id || idx} className="text-xs space-y-0.5 bg-surface-subtle/40 p-1.5 rounded">
                      <p className="font-medium text-text text-xs italic">
                        "{ex.en}"
                      </p>
                      <p className="text-text-muted text-2xs">
                        {ex.vi}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Card Footer */}
        <div className="w-full pt-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
          <span className="font-medium">
            {card.topicName || 'Chủ đề chung'}
          </span>
          <div className="flex items-center gap-1 text-primary-dark font-bold">
            <CheckCircle2 size={13} aria-hidden="true" />
            <span>Chuẩn SRS</span>
          </div>
        </div>
      </div>
    </div>
  );
};

