import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, MagnifyingGlass, X } from '@phosphor-icons/react';
import type {
  GrammarItem,
  KanjiItem,
  TrackKey,
  VocabItem,
} from '../types';

interface BrowseModalProps {
  open: boolean;
  onClose: () => void;
  grammarPool: GrammarItem[];
  vocabPool: VocabItem[];
  kanjiPool: KanjiItem[];
  learnedGrammar: string[];
  learnedVocab: string[];
  learnedKanji: string[];
  onJump: (track: TrackKey, id: string) => void;
}

export function BrowseModal({
  open,
  onClose,
  grammarPool,
  vocabPool,
  kanjiPool,
  learnedGrammar,
  learnedVocab,
  learnedKanji,
  onJump,
}: BrowseModalProps) {
  const [tab, setTab] = useState<TrackKey>('grammar');
  const [query, setQuery] = useState('');

  const learnedSet = useMemo(() => {
    if (tab === 'grammar') return new Set(learnedGrammar);
    if (tab === 'vocab') return new Set(learnedVocab);
    return new Set(learnedKanji);
  }, [tab, learnedGrammar, learnedVocab, learnedKanji]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (tab === 'grammar') {
      const list = q
        ? grammarPool.filter(
            (g) =>
              g.pattern.toLowerCase().includes(q) ||
              g.meaning.toLowerCase().includes(q)
          )
        : grammarPool;
      return list.slice(0, 60).map((g) => ({
        id: g.id,
        level: g.level,
        primary: g.pattern,
        secondary: g.meaning,
      }));
    }
    if (tab === 'vocab') {
      const list = q
        ? vocabPool.filter(
            (v) =>
              v.word.toLowerCase().includes(q) ||
              v.reading.toLowerCase().includes(q) ||
              v.meaning.toLowerCase().includes(q)
          )
        : vocabPool;
      return list.slice(0, 60).map((v) => ({
        id: v.id,
        level: v.level,
        primary: v.reading && v.reading !== v.word ? `${v.word} (${v.reading})` : v.word,
        secondary: v.meaning,
      }));
    }
    const list = q
      ? kanjiPool.filter(
          (k) =>
            k.kanji.includes(q) ||
            k.hanviet.toLowerCase().includes(q) ||
            k.meaning.toLowerCase().includes(q)
        )
      : kanjiPool;
    return list.slice(0, 60).map((k) => ({
      id: k.id,
      level: k.level,
      primary: `${k.kanji} · ${k.hanviet}`,
      secondary: k.meaning,
    }));
  }, [tab, query, grammarPool, vocabPool, kanjiPool]);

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
            className="absolute inset-0 bg-black/65 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.8 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 flex max-h-[88dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-t-2xl border sm:rounded-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between border-b px-5 py-3.5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <h2 className="text-sm font-bold tracking-tight">
                Tra cứu & Nhảy nhanh N5–N3
              </h2>
              <button
                type="button"
                aria-label="Đóng"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            {/* Tabs + Search */}
            <div className="space-y-3 border-b px-5 py-3" style={{ borderColor: 'var(--border-hairline)' }}>
              <div className="grid grid-cols-3 gap-1.5 rounded-full p-1" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                {(
                  [
                    ['grammar', `Ngữ pháp (${grammarPool.length})`],
                    ['vocab', `Từ vựng (${vocabPool.length})`],
                    ['kanji', `Kanji (${kanjiPool.length})`],
                  ] as [TrackKey, string][]
                ).map(([key, label]) => {
                  const active = tab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTab(key)}
                      className="rounded-full px-2 py-1.5 text-xs font-semibold transition-colors"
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
                  placeholder="Tìm tiếng Nhật, Hán Việt hoặc nghĩa tiếng Việt..."
                  className="w-full rounded-full border py-2 pr-4 pl-9 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            {/* List */}
            <div className="flex-1 divide-y overflow-y-auto px-3 py-1" style={{ borderColor: 'var(--border-hairline)' }}>
              {filtered.length === 0 ? (
                <p
                  className="py-10 text-center text-xs"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Không tìm thấy mục phù hợp.
                </p>
              ) : (
                filtered.map((item) => {
                  const done = learnedSet.has(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onJump(tab, item.id);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:opacity-90"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--accent-soft)',
                              color: 'var(--accent)',
                            }}
                          >
                            {item.level}
                          </span>
                          <span className="font-jp truncate text-sm font-semibold">
                            {item.primary}
                          </span>
                        </div>
                        <p
                          className="mt-0.5 truncate text-xs"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {item.secondary}
                        </p>
                      </div>
                      {done && (
                        <span
                          className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: 'var(--accent-soft)',
                            color: 'var(--accent)',
                          }}
                        >
                          <Check size={11} weight="bold" />
                        </span>
                      )}
                    </button>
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
