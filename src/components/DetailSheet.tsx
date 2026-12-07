import { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowSquareOut,
  Check,
  PencilSimple,
  Plus,
  Sparkle,
  SpeakerHigh,
  Trash,
  X,
} from '@phosphor-icons/react';
import type {
  GrammarItem,
  KanjiItem,
  TrackKey,
  VocabItem,
} from '../types';

interface DetailSheetProps {
  track: TrackKey | null;
  grammarItem: GrammarItem | null;
  vocabItem: VocabItem | null;
  kanjiItem: KanjiItem | null;
  allVocab: VocabItem[];
  onClose: () => void;
  onNext: (track: TrackKey) => void;
  onPrev: (track: TrackKey) => void;
  onEditCustom?: (track: TrackKey, item: GrammarItem | VocabItem | KanjiItem) => void;
  onDeleteCustom?: (track: TrackKey, id: string) => void;
  onAddToFolder?: (track: TrackKey, item: GrammarItem | VocabItem | KanjiItem) => void;
  savedFolderCount?: number;
  onPlayAudio: (key: string, url: string | null | undefined, text: string) => void;
  playingKey: string | null;
}

export function DetailSheet({
  track,
  grammarItem,
  vocabItem,
  kanjiItem,
  allVocab,
  onClose,
  onNext,
  onPrev,
  onEditCustom,
  onDeleteCustom,
  onAddToFolder,
  savedFolderCount = 0,
  onPlayAudio,
  playingKey,
}: DetailSheetProps) {
  const relatedVocab = useMemo(() => {
    if (track !== 'kanji' || !kanjiItem) return [];
    const ch = kanjiItem.kanji;
    const seen = new Set<string>();
    const out: VocabItem[] = [];
    for (const v of allVocab) {
      if (!v.word.includes(ch)) continue;
      const base = v.word.replace(/（.*?）|\(.*?\)/g, '').trim();
      if (seen.has(base)) continue;
      seen.add(base);
      out.push(v);
      if (out.length >= 8) break;
    }
    return out;
  }, [track, kanjiItem, allVocab]);

  const activeItem =
    track === 'grammar'
      ? grammarItem
      : track === 'vocab'
        ? vocabItem
        : track === 'kanji'
          ? kanjiItem
          : null;

  const isOpen = !!track && !!activeItem;

  return (
    <AnimatePresence>
      {isOpen && track && activeItem && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.85 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 flex max-h-[88dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-t-[26px] border sm:rounded-[26px]"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-float)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between border-b px-5 py-3.5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center gap-2">
                <span
                  className="rounded-lg px-2 py-0.5 font-mono text-xs font-bold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  {activeItem.level}
                </span>
                {activeItem.isCustom && (
                  <span
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--mint-soft)',
                      color: 'var(--mint)',
                    }}
                  >
                    <Sparkle size={11} weight="fill" />
                    Thẻ của tôi
                  </span>
                )}
                <span
                  className="text-xs font-extrabold uppercase tracking-[0.06em]"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {track === 'grammar'
                    ? 'Chi tiết ngữ pháp'
                    : track === 'vocab'
                      ? 'Chi tiết từ vựng'
                      : 'Chi tiết Hán tự'}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {onAddToFolder && (
                  <button
                    type="button"
                    aria-label="Lưu vào thư mục"
                    onClick={() => onAddToFolder(track, activeItem)}
                    className="inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-xs font-extrabold transition-transform active:scale-90"
                    style={{
                      backgroundColor:
                        savedFolderCount > 0
                          ? 'var(--accent)'
                          : 'var(--bg-elevated)',
                      borderColor:
                        savedFolderCount > 0
                          ? 'var(--accent)'
                          : 'var(--border-hairline)',
                      color: savedFolderCount > 0 ? '#FFFFFF' : 'var(--accent)',
                    }}
                  >
                    <Plus size={14} weight="bold" />
                    <span>{savedFolderCount > 0 ? `Đã lưu (${savedFolderCount})` : 'Thư mục'}</span>
                  </button>
                )}
                {activeItem.isCustom && onEditCustom && (
                  <button
                    type="button"
                    aria-label="Sửa thẻ"
                    onClick={() => {
                      onClose();
                      onEditCustom(track, activeItem);
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-90"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--accent)',
                    }}
                  >
                    <PencilSimple size={15} weight="bold" />
                  </button>
                )}
                {activeItem.isCustom && onDeleteCustom && (
                  <button
                    type="button"
                    aria-label="Xóa thẻ"
                    onClick={() => {
                      onDeleteCustom(track, activeItem.id);
                      onClose();
                    }}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-90"
                    style={{
                      backgroundColor: 'var(--coral-soft)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--coral)',
                    }}
                  >
                    <Trash size={15} weight="bold" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Đóng"
                  onClick={onClose}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-90"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <X size={16} weight="bold" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {track === 'grammar' && grammarItem && (
                <>
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="font-jp text-2xl font-bold leading-snug tracking-tight">
                        {grammarItem.pattern}
                      </h2>
                      <button
                        type="button"
                        onClick={() =>
                          onPlayAudio(
                            `detail-g-${grammarItem.id}`,
                            null,
                            grammarItem.pattern.replace(/[～〜（）()\/／]/g, ' ')
                          )
                        }
                        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-transform active:scale-90"
                        style={{
                          backgroundColor:
                            playingKey === `detail-g-${grammarItem.id}`
                              ? 'var(--accent)'
                              : 'var(--bg-elevated)',
                          borderColor: 'var(--border-hairline)',
                          color:
                            playingKey === `detail-g-${grammarItem.id}`
                              ? '#fff'
                              : 'var(--accent)',
                        }}
                      >
                        <SpeakerHigh size={16} weight="duotone" />
                      </button>
                    </div>
                    {grammarItem.meaning && (
                      <p
                        className="mt-1.5 text-base font-bold"
                        style={{ color: 'var(--accent)' }}
                      >
                        {grammarItem.meaning}
                      </p>
                    )}
                    {grammarItem.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {grammarItem.tags.map((t) => (
                          <span
                            key={t}
                            className="rounded-lg border px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {t}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {grammarItem.structure && (
                    <div
                      className="rounded-2xl border p-3.5"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div
                        className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Cấu trúc kết hợp
                      </div>
                      <p className="font-jp whitespace-pre-line text-sm font-semibold leading-relaxed">
                        {grammarItem.structure}
                      </p>
                    </div>
                  )}

                  {grammarItem.usage && (
                    <div>
                      <div
                        className="mb-1.5 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Cách dùng & Ý nghĩa
                      </div>
                      <p
                        className="whitespace-pre-line text-sm leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {grammarItem.usage}
                      </p>
                    </div>
                  )}

                  {grammarItem.note && (
                    <div
                      className="rounded-2xl border p-3.5"
                      style={{
                        borderColor: 'var(--border-strong)',
                        backgroundColor: 'var(--bg-elevated)',
                      }}
                    >
                      <div
                        className="mb-1 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                        style={{ color: 'var(--accent)' }}
                      >
                        Lưu ý quan trọng
                      </div>
                      <p
                        className="whitespace-pre-line text-sm leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {grammarItem.note}
                      </p>
                    </div>
                  )}

                  {grammarItem.examples.length > 0 && (
                    <div>
                      <div
                        className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Ví dụ minh họa
                      </div>
                      <div className="space-y-2">
                        {grammarItem.examples.map((ex, i) => (
                          <div
                            key={i}
                            className="flex items-start justify-between gap-2 rounded-2xl border p-3"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-hairline)',
                            }}
                          >
                            <div className="space-y-1">
                              <p className="font-jp text-sm font-bold leading-snug">
                                {ex.jp}
                              </p>
                              <p
                                className="text-xs leading-relaxed"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {ex.vi}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label="Đọc ví dụ"
                              onClick={() =>
                                onPlayAudio(`g-ex-${grammarItem.id}-${i}`, null, ex.jp)
                              }
                              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-transform active:scale-90"
                              style={{
                                backgroundColor:
                                  playingKey === `g-ex-${grammarItem.id}-${i}`
                                    ? 'var(--accent)'
                                    : 'var(--bg-card)',
                                borderColor: 'var(--border-hairline)',
                                color:
                                  playingKey === `g-ex-${grammarItem.id}-${i}`
                                    ? '#fff'
                                    : 'var(--accent)',
                              }}
                            >
                              <SpeakerHigh size={13} weight="duotone" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {grammarItem.url && (
                    <a
                      href={grammarItem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold hover:underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      <span>Xem bài gốc trên Tiếng Nhật Đơn Giản</span>
                      <ArrowSquareOut size={14} weight="bold" />
                    </a>
                  )}
                </>
              )}

              {track === 'vocab' && vocabItem && (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      {vocabItem.reading && vocabItem.reading !== vocabItem.word && (
                        <p
                          className="font-jp text-sm font-semibold"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {vocabItem.reading}
                        </p>
                      )}
                      <h2 className="font-jp mt-0.5 text-3xl font-bold tracking-tight">
                        {vocabItem.word}
                      </h2>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {vocabItem.pos && (
                          <span
                            className="rounded-lg border px-2 py-0.5 text-xs font-semibold"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--text-secondary)',
                            }}
                          >
                            {vocabItem.pos}
                          </span>
                        )}
                        {vocabItem.hanviet && (
                          <span
                            className="rounded-lg px-2 py-0.5 font-mono text-xs font-bold"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent)',
                            }}
                          >
                            {vocabItem.hanviet}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onPlayAudio(
                          `detail-v-${vocabItem.id}`,
                          vocabItem.audio,
                          vocabItem.reading || vocabItem.word
                        )
                      }
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-transform active:scale-90"
                      style={{
                        backgroundColor:
                          playingKey === `detail-v-${vocabItem.id}`
                            ? 'var(--accent)'
                            : 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                        color:
                          playingKey === `detail-v-${vocabItem.id}`
                            ? '#fff'
                            : 'var(--accent)',
                      }}
                    >
                      <SpeakerHigh size={19} weight="duotone" />
                    </button>
                  </div>

                  <div
                    className="rounded-2xl border p-4"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div
                      className="mb-1 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      Nghĩa tiếng Việt
                    </div>
                    <p className="text-base font-bold leading-relaxed">
                      {vocabItem.meaning}
                    </p>
                  </div>

                  {vocabItem.examples.length > 0 && (
                    <div>
                      <div
                        className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Câu ví dụ
                      </div>
                      <div className="space-y-2">
                        {vocabItem.examples.map((ex, i) => (
                          <div
                            key={i}
                            className="flex items-start justify-between gap-2 rounded-2xl border p-3"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-hairline)',
                            }}
                          >
                            <div className="space-y-1">
                              <p className="font-jp text-sm font-bold leading-snug">
                                {ex.jp}
                              </p>
                              {ex.reading && ex.reading !== ex.jp && (
                                <p
                                  className="font-jp text-xs"
                                  style={{ color: 'var(--text-muted)' }}
                                >
                                  {ex.reading}
                                </p>
                              )}
                              {ex.vi && (
                                <p
                                  className="text-xs leading-relaxed"
                                  style={{ color: 'var(--text-secondary)' }}
                                >
                                  {ex.vi}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              aria-label="Nghe ví dụ"
                              onClick={() =>
                                onPlayAudio(
                                  `v-ex-${vocabItem.id}-${i}`,
                                  ex.audio,
                                  ex.reading || ex.jp
                                )
                              }
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-transform active:scale-90"
                              style={{
                                backgroundColor:
                                  playingKey === `v-ex-${vocabItem.id}-${i}`
                                    ? 'var(--accent)'
                                    : 'var(--bg-card)',
                                borderColor: 'var(--border-hairline)',
                                color:
                                  playingKey === `v-ex-${vocabItem.id}-${i}`
                                    ? '#fff'
                                    : 'var(--accent)',
                              }}
                            >
                              <SpeakerHigh size={14} weight="duotone" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {track === 'kanji' && kanjiItem && (
                <>
                  <div className="flex items-center gap-4">
                    <div
                      className="font-jp flex h-24 w-24 shrink-0 items-center justify-center rounded-[22px] border text-6xl font-bold"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-strong)',
                      }}
                    >
                      {kanjiItem.kanji}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="rounded-lg px-2 py-0.5 text-xs font-extrabold uppercase tracking-wider"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          Âm Hán: {kanjiItem.hanviet}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onPlayAudio(
                              `detail-k-${kanjiItem.id}`,
                              null,
                              kanjiItem.kun.split(';')[0]?.replace(/\./g, '') ||
                                kanjiItem.on.split(';')[0] ||
                                kanjiItem.kanji
                            )
                          }
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-90"
                          style={{
                            backgroundColor:
                              playingKey === `detail-k-${kanjiItem.id}`
                                ? 'var(--accent)'
                                : 'var(--bg-elevated)',
                            borderColor: 'var(--border-hairline)',
                            color:
                              playingKey === `detail-k-${kanjiItem.id}`
                                ? '#fff'
                                : 'var(--accent)',
                          }}
                        >
                          <SpeakerHigh size={14} weight="duotone" />
                        </button>
                      </div>
                      <p className="text-lg font-bold leading-snug">
                        {kanjiItem.meaning}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div
                      className="rounded-2xl border p-3.5"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div
                        className="mb-1 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Âm Onyomi
                      </div>
                      <p className="font-jp text-sm font-semibold leading-relaxed">
                        {kanjiItem.on || '—'}
                      </p>
                    </div>

                    <div
                      className="rounded-2xl border p-3.5"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div
                        className="mb-1 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Âm Kunyomi
                      </div>
                      <p className="font-jp text-sm font-semibold leading-relaxed">
                        {kanjiItem.kun || '—'}
                      </p>
                    </div>
                  </div>

                  {relatedVocab.length > 0 && (
                    <div>
                      <div
                        className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.06em]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Từ vựng ghép chứa「{kanjiItem.kanji}」
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {relatedVocab.map((rv) => (
                          <div
                            key={rv.id}
                            className="flex items-center justify-between gap-2 rounded-2xl border px-3 py-2"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-hairline)',
                            }}
                          >
                            <div className="min-w-0">
                              <div className="flex items-baseline gap-1.5">
                                <span className="font-jp text-sm font-bold">
                                  {rv.word}
                                </span>
                                {rv.reading && rv.reading !== rv.word && (
                                  <span
                                    className="font-jp truncate text-xs"
                                    style={{ color: 'var(--text-muted)' }}
                                  >
                                    {rv.reading}
                                  </span>
                                )}
                              </div>
                              <p
                                className="truncate text-xs"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {rv.meaning}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label="Phát âm từ liên quan"
                              onClick={() =>
                                onPlayAudio(
                                  `rk-${rv.id}`,
                                  rv.audio,
                                  rv.reading || rv.word
                                )
                              }
                              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border"
                              style={{
                                backgroundColor:
                                  playingKey === `rk-${rv.id}`
                                    ? 'var(--accent)'
                                    : 'var(--bg-card)',
                                borderColor: 'var(--border-hairline)',
                                color:
                                  playingKey === `rk-${rv.id}`
                                    ? '#fff'
                                    : 'var(--accent)',
                              }}
                            >
                              <SpeakerHigh size={12} weight="duotone" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            <div
              className="safe-bottom flex items-center justify-between gap-3 border-t px-5 pt-3"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <button
                type="button"
                onClick={() => onPrev(track)}
                className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold transition-transform active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <ArrowLeft size={14} weight="bold" />
                <span>Thẻ trước</span>
              </button>

              <button
                type="button"
                onClick={() => onNext(track)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-bold text-white transition-transform active:scale-95"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Check size={15} weight="bold" />
                <span>Đã học · Đổi thanh mới</span>
                <ArrowRight size={14} weight="bold" />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
