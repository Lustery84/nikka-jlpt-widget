import React, { useRef } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type MotionValue,
  type PanInfo,
} from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FolderSimple,
  Plus,
  Sparkle,
  SpeakerHigh,
} from '@phosphor-icons/react';
import type { CardFolder, TrackKey, TrackLevelFilter } from '../types';

interface SwipeBarProps {
  track: TrackKey;
  label: string;
  itemId: string;
  itemLevel: string;
  isCustomItem?: boolean;
  levelFilter: TrackLevelFilter;
  customCount: number;
  folders: CardFolder[];
  savedFolderCount: number;
  position: number;
  total: number;
  learnedCount: number;
  isLearned: boolean;
  onChangeLevel: (lvl: TrackLevelFilter) => void;
  onNext: () => void;
  onPrev: () => void;
  onOpenDetail: () => void;
  onOpenAdd: () => void;
  onAddToFolder: () => void;
  onSpeak?: () => void;
  isSpeaking?: boolean;
  isEmpty?: boolean;
  children: React.ReactNode;
}

const SWIPE_THRESHOLD = 66;
const VELOCITY_THRESHOLD = 360;

const BAR_LEVELS: { key: TrackLevelFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'N5', label: 'N5' },
  { key: 'N4', label: 'N4' },
  { key: 'N3', label: 'N3' },
  { key: 'LEARNED', label: 'Đã học' },
  { key: 'CUSTOM', label: 'Của tôi' },
];

interface SwipeBarCardProps extends SwipeBarProps {
  cueX: MotionValue<number>;
}

function SwipeBarCard({
  track,
  label,
  itemLevel,
  isCustomItem,
  levelFilter,
  customCount,
  folders,
  savedFolderCount,
  position,
  total,
  learnedCount,
  isLearned,
  onChangeLevel,
  onNext,
  onPrev,
  onOpenDetail,
  onOpenAdd,
  onAddToFolder,
  onSpeak,
  isSpeaking,
  isEmpty,
  cueX,
  children,
}: SwipeBarCardProps) {
  const x = useMotionValue(0);
  const draggingRef = useRef(false);
  const cardRotate = useTransform(x, [-160, 0, 160], [-1.5, 0, 1.5]);
  const progressPct =
    total > 0 ? Math.min(100, Math.round((learnedCount / total) * 100)) : 0;

  const isFolderFilter = levelFilter.startsWith('folder:');

  const handleDragStart = () => {
    draggingRef.current = true;
  };

  const handleDrag = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (draggingRef.current && !isEmpty) {
      cueX.set(info.offset.x);
    }
  };

  const handleDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    cueX.set(0);
    if (!isEmpty) {
      const offset = info.offset.x;
      const velocity = info.velocity.x;
      if (offset < -SWIPE_THRESHOLD || velocity < -VELOCITY_THRESHOLD) {
        onNext();
      } else if (offset > SWIPE_THRESHOLD || velocity > VELOCITY_THRESHOLD) {
        onPrev();
      }
    }
    setTimeout(() => {
      draggingRef.current = false;
    }, 80);
  };

  const handleCardClick = () => {
    if (draggingRef.current || isEmpty) return;
    onOpenDetail();
  };

  return (
    <motion.div
      style={{
        x,
        rotate: cardRotate,
        backgroundColor: 'var(--bg-card)',
        boxShadow: 'var(--shadow-card)',
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.14 }}
      drag={isEmpty ? false : 'x'}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.45}
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      className="relative z-10 cursor-grab touch-pan-y rounded-[22px] active:cursor-grabbing"
    >
      <span
        className="absolute inset-y-3.5 left-0 w-1 rounded-r-full"
        style={{ backgroundColor: 'var(--accent)' }}
      />

      <div className="flex flex-col px-4 pt-2.5 pb-2.5 pl-5">
        {/* Top Row: Track Name + Level/Custom Badges + Counter + (+) Folder + Speak */}
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span
              className="text-xs font-extrabold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              {label}
            </span>
            {!isEmpty && (
              <span
                className="rounded-lg px-1.5 py-0.5 font-mono text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                {itemLevel}
              </span>
            )}
            {isCustomItem && (
              <span
                className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--mint-soft)',
                  color: 'var(--mint)',
                }}
              >
                <Sparkle size={10} weight="fill" />
                Tự tạo
              </span>
            )}
            {!isEmpty && isLearned && !isCustomItem && (
              <span
                className="inline-flex items-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Check size={10} weight="bold" />
                Đã xem
              </span>
            )}
          </div>

          <div
            className="flex items-center gap-1.5"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <span
              className="font-mono text-[11px] font-semibold tabular-nums"
              style={{ color: 'var(--text-muted)' }}
            >
              {position}/{total}
            </span>

            {!isEmpty && (
              <button
                type="button"
                aria-label="Lưu vào thư mục"
                title="Lưu thẻ vào thư mục"
                onClick={(e) => {
                  e.stopPropagation();
                  onAddToFolder();
                }}
                className="inline-flex h-7 items-center justify-center gap-0.5 rounded-full border px-2 text-[11px] font-extrabold transition-transform active:scale-90"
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
                <Plus size={13} weight="bold" />
                {savedFolderCount > 0 && (
                  <span className="font-mono text-[10px]">{savedFolderCount}</span>
                )}
              </button>
            )}

            {!isEmpty && onSpeak && (
              <button
                type="button"
                aria-label="Phát âm"
                onClick={(e) => {
                  e.stopPropagation();
                  onSpeak();
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-transform active:scale-90"
                style={{
                  backgroundColor: isSpeaking
                    ? 'var(--accent)'
                    : 'var(--bg-elevated)',
                  borderColor: isSpeaking
                    ? 'var(--accent)'
                    : 'var(--border-hairline)',
                  color: isSpeaking ? '#FFFFFF' : 'var(--accent)',
                }}
              >
                <SpeakerHigh size={14} weight="duotone" />
              </button>
            )}
          </div>
        </div>

        {/* Independent Per-Bar Level + Folder Strip */}
        <div
          className="mb-2 flex items-center gap-1 overflow-x-auto pb-0.5"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {BAR_LEVELS.map((opt) => {
            const active = levelFilter === opt.key;
            const suffix =
              opt.key === 'CUSTOM' && customCount > 0
                ? ` (${customCount})`
                : opt.key === 'LEARNED' && learnedCount > 0
                  ? ` (${learnedCount})`
                  : '';
            return (
              <button
                key={opt.key}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeLevel(opt.key);
                }}
                className="shrink-0 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition-all active:scale-95"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: active ? '#FFFFFF' : 'var(--text-secondary)',
                }}
              >
                {opt.label}
                {suffix}
              </button>
            );
          })}

          {folders.map((folder) => {
            const fKey: TrackLevelFilter = `folder:${folder.id}`;
            const active = levelFilter === fKey;
            const cnt = folder.items.filter((it) => it.track === track).length;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onChangeLevel(fKey);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition-all active:scale-95"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: active ? '#FFFFFF' : 'var(--text-secondary)',
                }}
              >
                <FolderSimple size={11} weight={active ? 'fill' : 'duotone'} />
                <span className="max-w-[90px] truncate">{folder.name}</span>
                <span className="font-mono text-[9.5px] opacity-80">({cnt})</span>
              </button>
            );
          })}
        </div>

        {/* Card Content or Cute Empty State */}
        {isEmpty ? (
          <div
            className="flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-3"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="min-w-0">
              <p className="text-xs font-bold">
                {isFolderFilter
                  ? `Thư mục này chưa có thẻ ${label.toLowerCase()}`
                  : levelFilter === 'LEARNED'
                    ? `Bạn chưa học thẻ ${label.toLowerCase()} nào`
                    : `Chưa có thẻ ${label.toLowerCase()} tự tạo`}
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {isFolderFilter
                  ? 'Chọn Tất cả/N5–N3 rồi bấm dấu + ở góc thẻ để thêm vào thư mục!'
                  : levelFilter === 'LEARNED'
                    ? 'Hãy bấm "Học xong" hoặc vuốt trái thẻ để lưu lịch sử ôn tập!'
                    : 'Thêm thẻ riêng của bạn để học & chơi game Quizlet!'}
              </p>
            </div>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                if (isFolderFilter || levelFilter === 'LEARNED') {
                  onChangeLevel('ALL');
                } else {
                  onOpenAdd();
                }
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-white transition-transform active:scale-95"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              {isFolderFilter || levelFilter === 'LEARNED' ? (
                <span>Về Tất cả</span>
              ) : (
                <>
                  <Plus size={13} weight="bold" />
                  <span>Thêm</span>
                </>
              )}
            </button>
          </div>
        ) : (
          <div
            role="button"
            tabIndex={0}
            onClick={handleCardClick}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenDetail();
              }
            }}
            className="min-h-[54px] cursor-pointer outline-none"
          >
            {children}
          </div>
        )}

        {/* Bottom Progress + Prev / Next-Learned Buttons */}
        <div
          className="mt-2 flex items-center justify-between gap-3 border-t pt-2"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex flex-1 items-center gap-2">
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full"
              style={{ backgroundColor: 'var(--bg-elevated)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>
            <span
              className="font-mono text-[10px] font-bold tabular-nums"
              style={{ color: 'var(--text-muted)' }}
            >
              {progressPct}%
            </span>
          </div>

          <div
            className="flex items-center gap-1.5"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label={`${label} trước`}
              disabled={isEmpty}
              onClick={(e) => {
                e.stopPropagation();
                onPrev();
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-transform active:scale-90 disabled:opacity-40"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-secondary)',
              }}
            >
              <ArrowLeft size={13} weight="bold" />
            </button>
            <button
              type="button"
              disabled={isEmpty}
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
              className="inline-flex h-7 items-center gap-1 rounded-full px-3 text-xs font-bold text-white transition-transform active:scale-95 disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <span>Học xong</span>
              <ArrowRight size={12} weight="bold" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function SwipeBar(props: SwipeBarProps) {
  const cueX = useMotionValue(0);
  const leftCueOpacity = useTransform(cueX, [-95, -24, 0], [1, 0.4, 0]);
  const rightCueOpacity = useTransform(cueX, [0, 24, 95], [0, 0.4, 1]);

  return (
    <section
      aria-label={props.label}
      className="relative overflow-hidden rounded-[22px] border select-none"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <motion.div
        style={{ opacity: leftCueOpacity }}
        className="pointer-events-none absolute inset-y-0 right-0 flex items-center gap-1.5 pr-4 text-xs font-bold text-white"
      >
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Check size={14} weight="bold" />
          Đã học · Tiếp
        </span>
      </motion.div>

      <motion.div
        style={{ opacity: rightCueOpacity }}
        className="pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1.5 pl-4 text-xs font-bold"
      >
        <span
          className="inline-flex items-center gap-1 rounded-full border px-3 py-1"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <ArrowLeft size={13} weight="bold" />
          Thẻ trước
        </span>
      </motion.div>

      <AnimatePresence mode="wait" initial={false}>
        <SwipeBarCard key={`${props.itemId}-${props.levelFilter}`} {...props} cueX={cueX} />
      </AnimatePresence>
    </section>
  );
}
