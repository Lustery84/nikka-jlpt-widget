import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowBendUpRight,
  Check,
  ClockCounterClockwise,
  MagnifyingGlass,
  Plus,
  SpeakerHigh,
  X,
} from '@phosphor-icons/react';
import type {
  GrammarItem,
  KanjiItem,
  TrackKey,
  VocabItem,
} from '../types';

export type BrowseStatusFilter = 'learned' | 'all' | 'unlearned';

interface BrowseModalProps {
  open: boolean;
  initialStatus?: BrowseStatusFilter;
  onClose: () => void;
  allCombined: {
    grammar: GrammarItem[];
    vocab: VocabItem[];
    kanji: KanjiItem[];
  };
  learnedGrammar: string[];
  learnedVocab: string[];
  learnedKanji: string[];
  onInspectItem: (track: TrackKey, item: GrammarItem | VocabItem | KanjiItem) => void;
  onJump: (track: TrackKey, id: string) => void;
  onToggleLearned: (track: TrackKey, id: string) => void;
  onAddToFolder: (track: TrackKey, item: GrammarItem | VocabItem | KanjiItem) => void;
  onPlayAudio: (key: string, url: string | null | undefined, text: string) => void;
  playingKey: string | null;
}

interface RowEntry {
  id: string;
  level: string;
  primary: string;
  secondary: string;
  speakText: string;
  audio: string | null;
  raw: GrammarItem | VocabItem | KanjiItem;
}

export function BrowseModal({
  open,
  initialStatus = 'learned',
  onClose,
  allCombined,
  learnedGrammar,
  learnedVocab,
  learnedKanji,
  onInspectItem,
  onJump,
  onToggleLearned,
  onAddToFolder,
  onPlayAudio,
  playingKey,
}: BrowseModalProps) {
  const [tab, setTab] = useState<TrackKey>('vocab');
  const [statusFilter, setStatusFilter] =
    useState<BrowseStatusFilter>(initialStatus);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (open) {
      setStatusFilter(initialStatus);
    }
  }, [open, initialStatus]);

  const learnedIdsForTab = useMemo(() => {
    if (tab === 'grammar') return learnedGrammar;
    if (tab === 'vocab') return learnedVocab;
    return learnedKanji;
  }, [tab, learnedGrammar, learnedVocab, learnedKanji]);

  const learnedSet = useMemo(
    () => new Set(learnedIdsForTab),
    [learnedIdsForTab]
  );

  const filtered = useMemo<RowEntry[]>(() => {
    const q = query.trim().toLowerCase();

    const toRow = (
      item: GrammarItem | VocabItem | KanjiItem,
      t: TrackKey
    ): RowEntry => {
      if (t === 'grammar') {
        const g = item as GrammarItem;
        return {
          id: g.id,
          level: g.level,
          primary: g.pattern,
          secondary: g.meaning || g.usage,
          speakText: g.pattern.replace(/[～〜（）()\/／]/g, ' '),
          audio: null,
          raw: g,
        };
      }
      if (t === 'vocab') {
        const v = item as VocabItem;
        return {
          id: v.id,
          level: v.level,
          primary:
            v.reading && v.reading !== v.word
              ? `${v.word} (${v.reading})`
              : v.word,
          secondary: v.meaning,
          speakText: v.reading || v.word,
          audio: v.audio,
          raw: v,
        };
      }
      const k = item as KanjiItem;
      return {
        id: k.id,
        level: k.level,
        primary: `${k.kanji} · ${k.hanviet}`,
        secondary: k.meaning,
        speakText:
          k.kun.split(';')[0]?.replace(/\./g, '') ||
          k.on.split(';')[0] ||
          k.kanji,
        audio: null,
        raw: k,
      };
    };

    const rawList: (GrammarItem | VocabItem | KanjiItem)[] = allCombined[tab];
    let ordered: RowEntry[];

    if (statusFilter === 'learned') {
      const map = new Map<string, GrammarItem | VocabItem | KanjiItem>();
      for (const it of rawList) map.set(it.id, it);
      // Most recently learned card right at the top!
      ordered = [...learnedIdsForTab]
        .reverse()
        .map((id) => map.get(id))
        .filter((x): x is GrammarItem | VocabItem | KanjiItem => Boolean(x))
        .map((it) => toRow(it, tab));
    } else if (statusFilter === 'unlearned') {
      ordered = rawList
        .filter((it) => !learnedSet.has(it.id))
        .map((it) => toRow(it, tab));
    } else {
      ordered = rawList.map((it) => toRow(it, tab));
    }

    if (q) {
      ordered = ordered.filter(
        (r) =>
          r.primary.toLowerCase().includes(q) ||
          r.secondary.toLowerCase().includes(q) ||
          r.level.toLowerCase().includes(q)
      );
    }

    return ordered.slice(0, 120);
  }, [allCombined, learnedIdsForTab, learnedSet, query, statusFilter, tab]);

  const totalLearnedAll =
    learnedGrammar.length + learnedVocab.length + learnedKanji.length;

  return (
    <AnimatePresence>
      {open && (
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
                <ClockCounterClockwise
                  size={18}
                  weight="duotone"
                  style={{ color: 'var(--accent)' }}
                />
                <h2 className="text-sm font-extrabold tracking-tight">
                  Đã học ({totalLearnedAll}) &amp; Tra cứu
                </h2>
              </div>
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

            {/* Track Tabs + Status Filter + Search */}
            <div
              className="space-y-2.5 border-b px-5 py-3"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div
                className="grid grid-cols-3 gap-1 rounded-full p-1"
                style={{ backgroundColor: 'var(--bg-elevated)' }}
              >
                {(
                  [
                    ['vocab', `Từ vựng (${learnedVocab.length})`],
                    ['grammar', `Ngữ pháp (${learnedGrammar.length})`],
                    ['kanji', `Kanji (${learnedKanji.length})`],
                  ] as [TrackKey, string][]
                ).map(([key, label]) => {
                  const active = tab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTab(key)}
                      className="rounded-full px-2 py-1.5 text-[11px] font-extrabold transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--accent)' : 'transparent',
                        color: active ? '#FFFFFF' : 'var(--text-secondary)',
                      }}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                {(
                  [
                    ['learned', `Đã học (${learnedIdsForTab.length})`],
                    ['all', `Tất cả (${allCombined[tab].length})`],
                    ['unlearned', 'Chưa học'],
                  ] as [BrowseStatusFilter, string][]
                ).map(([st, lbl]) => {
                  const active = statusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className="rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all active:scale-95"
                      style={{
                        backgroundColor: active
                          ? 'var(--accent-soft)'
                          : 'var(--bg-elevated)',
                        borderColor: active
                          ? 'var(--accent)'
                          : 'var(--border-hairline)',
                        color: active ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {lbl}
                    </button>
                  );
                })}
              </div>

              <div className="relative">
                <MagnifyingGlass
                  size={15}
                  weight="bold"
                  className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm chữ Nhật, Hán Việt hoặc nghĩa tiếng Việt..."
                  className="w-full rounded-full border py-2 pr-4 pl-9 text-xs font-semibold outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            {/* List */}
            <div
              className="safe-bottom flex-1 divide-y overflow-y-auto px-3 py-1"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              {filtered.length === 0 ? (
                <div className="py-10 text-center">
                  <p
                    className="text-xs font-bold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {statusFilter === 'learned'
                      ? 'Bạn chưa học xong thẻ nào ở mục này. Vuốt trái hoặc bấm "Học xong" trên thẻ là nó tự lưu vào đây!'
                      : 'Không tìm thấy thẻ phù hợp.'}
                  </p>
                </div>
              ) : (
                filtered.map((item) => {
                  const done = learnedSet.has(item.id);
                  const speaking = playingKey === `browse-${item.id}`;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-2xl px-2.5 py-2.5"
                    >
                      {/* Tap to inspect detail without moving bar position */}
                      <button
                        type="button"
                        onClick={() => onInspectItem(tab, item.raw)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="rounded-lg px-1.5 py-0.5 font-mono text-[10px] font-bold"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent)',
                            }}
                          >
                            {item.level}
                          </span>
                          <span className="font-jp truncate text-sm font-bold">
                            {item.primary}
                          </span>
                        </div>
                        <p
                          className="mt-0.5 truncate text-xs font-semibold"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {item.secondary}
                        </p>
                      </button>

                      {/* Inline Quick Actions */}
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label="Phát âm"
                          onClick={() =>
                            onPlayAudio(
                              `browse-${item.id}`,
                              item.audio,
                              item.speakText
                            )
                          }
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-transform active:scale-90"
                          style={{
                            backgroundColor: speaking
                              ? 'var(--accent)'
                              : 'var(--bg-elevated)',
                            borderColor: 'var(--border-hairline)',
                            color: speaking ? '#FFFFFF' : 'var(--accent)',
                          }}
                        >
                          <SpeakerHigh size={13} weight="duotone" />
                        </button>

                        <button
                          type="button"
                          aria-label="Lưu vào thư mục"
                          onClick={() => onAddToFolder(tab, item.raw)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-transform active:scale-90"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--accent)',
                          }}
                        >
                          <Plus size={13} weight="bold" />
                        </button>

                        <button
                          type="button"
                          aria-label="Đánh dấu đã học"
                          title={done ? 'Bỏ đánh dấu đã học' : 'Đánh dấu đã học'}
                          onClick={() => onToggleLearned(tab, item.id)}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-transform active:scale-90"
                          style={{
                            backgroundColor: done
                              ? 'var(--mint-soft)'
                              : 'var(--bg-elevated)',
                            borderColor: done
                              ? 'var(--mint)'
                              : 'var(--border-hairline)',
                            color: done ? 'var(--mint)' : 'var(--text-muted)',
                          }}
                        >
                          <Check size={12} weight="bold" />
                        </button>

                        <button
                          type="button"
                          aria-label="Mở thẻ trên thanh chính"
                          title="Đưa thẻ này lên thanh chính"
                          onClick={() => {
                            onJump(tab, item.id);
                            onClose();
                          }}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-full border transition-transform active:scale-90"
                          style={{
                            backgroundColor: 'var(--bg-elevated)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <ArrowBendUpRight size={12} weight="bold" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
