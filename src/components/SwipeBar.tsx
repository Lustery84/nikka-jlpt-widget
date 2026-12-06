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
  SpeakerHigh,
} from '@phosphor-icons/react';
import type { TrackKey } from '../types';

interface SwipeBarProps {
  track: TrackKey;
  label: string;
  itemId: string;
  level: string;
  position: number;
  total: number;
  learnedCount: number;
  isLearned: boolean;
  onNext: () => void;
  onPrev: () => void;
  onOpenDetail: () => void;
  onSpeak?: () => void;
  isSpeaking?: boolean;
  children: React.ReactNode;
}

const SWIPE_THRESHOLD = 68;
const VELOCITY_THRESHOLD = 380;

interface SwipeBarCardProps extends Omit<SwipeBarProps, 'track'> {
  cueX: MotionValue<number>;
}

function SwipeBarCard({
  label,
  level,
  position,
  total,
  learnedCount,
  isLearned,
  onNext,
  onPrev,
  onOpenDetail,
  onSpeak,
  isSpeaking,
  cueX,
  children,
}: SwipeBarCardProps) {
  // Isolated per-card MotionValue so exit animations never leak x-offset to the next card
  const x = useMotionValue(0);
  const draggingRef = useRef(false);
  const cardRotate = useTransform(x, [-160, 0, 160], [-1.5, 0, 1.5]);
  const progressPct =
    total > 0 ? Math.min(100, Math.round((learnedCount / total) * 100)) : 0;

  const handleDragStart = () => {
    draggingRef.current = true;
  };

  const handleDrag = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (draggingRef.current) {
      cueX.set(info.offset.x);
    }
  };

  const handleDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    cueX.set(0);
    const offset = info.offset.x;
    const velocity = info.velocity.x;

    if (offset < -SWIPE_THRESHOLD || velocity < -VELOCITY_THRESHOLD) {
      onNext();
    } else if (offset > SWIPE_THRESHOLD || velocity > VELOCITY_THRESHOLD) {
      onPrev();
    }

    setTimeout(() => {
      draggingRef.current = false;
    }, 80);
  };

  const handleCardClick = () => {
    if (draggingRef.current) return;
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
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.45}
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      className="relative z-10 cursor-grab touch-pan-y rounded-2xl active:cursor-grabbing"
    >
      {/* Left Hanko accent stripe */}
      <span
        className="absolute inset-y-3 left-0 w-[3.5px] rounded-r-full"
        style={{ backgroundColor: 'var(--accent)' }}
      />

      <div className="flex flex-col px-4 pt-3 pb-2.5 pl-5">
        {/* Top metadata row */}
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className="text-[11px] font-bold uppercase tracking-[0.1em]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {label}
            </span>
            <span
              className="rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              {level}
            </span>
            {isLearned && (
              <span
                className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-medium"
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

          <div className="flex items-center gap-1.5">
            <span
              className="font-mono text-[11px] tabular-nums"
              style={{ color: 'var(--text-muted)' }}
            >
              {position}/{total}
            </span>
            {onSpeak && (
              <button
                type="button"
                aria-label="Phát âm"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onSpeak();
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-transform active:scale-95"
                style={{
                  backgroundColor: isSpeaking
                    ? 'var(--accent)'
                    : 'var(--bg-elevated)',
                  borderColor: isSpeaking
                    ? 'var(--accent)'
                    : 'var(--border-hairline)',
                  color: isSpeaking ? '#FFFFFF' : 'var(--text-primary)',
                }}
              >
                <SpeakerHigh size={14} weight="bold" />
              </button>
            )}
          </div>
        </div>

        {/* Clickable body for detail view */}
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
          className="min-h-[60px] cursor-pointer outline-none"
        >
          {children}
        </div>

        {/* Bottom bar: subtle progress + independent Prev / Next buttons */}
        <div
          className="mt-2.5 flex items-center justify-between gap-3 border-t pt-1.5"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="flex flex-1 items-center gap-2">
            <div
              className="h-1 flex-1 overflow-hidden rounded-full"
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
              className="font-mono text-[10px] tabular-nums"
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
              onClick={(e) => {
                e.stopPropagation();
                onPrev();
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-transform active:scale-95"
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
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
              className="inline-flex h-7 items-center gap-1 rounded-full px-3 text-xs font-semibold text-white transition-transform active:scale-95"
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
      className="relative overflow-hidden rounded-2xl border select-none"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      {/* Background reveal layers when dragging */}
      <motion.div
        style={{ opacity: leftCueOpacity }}
        className="pointer-events-none absolute inset-y-0 right-0 flex items-center gap-1.5 pr-4 text-xs font-semibold tracking-tight text-white"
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
        className="pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1.5 pl-4 text-xs font-semibold tracking-tight"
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
        <SwipeBarCard key={props.itemId} {...props} cueX={cueX} />
      </AnimatePresence>
    </section>
  );
}
