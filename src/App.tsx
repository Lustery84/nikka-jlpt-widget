import { useEffect, useState } from 'react';
import {
  ArrowsClockwise,
  ArrowsLeftRight,
  DeviceMobile,
  Eye,
  EyeSlash,
  ListNumbers,
  MagnifyingGlass,
  Moon,
  Shuffle,
  Sun,
} from '@phosphor-icons/react';
import { BrowseModal } from './components/BrowseModal';
import { DetailSheet } from './components/DetailSheet';
import { SwipeBar } from './components/SwipeBar';
import { WidgetSetupModal } from './components/WidgetSetupModal';
import { useJapaneseAudio } from './hooks/useJapaneseAudio';
import { type DatasetBundle, useStudyStore } from './hooks/useStudyStore';
import type {
  GrammarItem,
  KanjiItem,
  LevelFilter,
  TrackKey,
  VocabItem,
} from './types';

const LEVEL_OPTIONS: { key: LevelFilter; label: string }[] = [
  { key: 'ALL', label: 'N5–N3' },
  { key: 'N5', label: 'N5' },
  { key: 'N4', label: 'N4' },
  { key: 'N3', label: 'N3' },
];

export default function App() {
  const [data, setData] = useState<DatasetBundle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [detailTrack, setDetailTrack] = useState<TrackKey | null>(null);
  const [widgetModalOpen, setWidgetModalOpen] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);

  const { playingKey, play } = useJapaneseAudio();

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('./data/grammar.json').then((r) => {
        if (!r.ok) throw new Error('Không tải được grammar.json');
        return r.json() as Promise<GrammarItem[]>;
      }),
      fetch('./data/vocab.json').then((r) => {
        if (!r.ok) throw new Error('Không tải được vocab.json');
        return r.json() as Promise<VocabItem[]>;
      }),
      fetch('./data/kanji.json').then((r) => {
        if (!r.ok) throw new Error('Không tải được kanji.json');
        return r.json() as Promise<KanjiItem[]>;
      }),
    ])
      .then(([grammar, vocab, kanji]) => {
        if (!cancelled) {
          setData({ grammar, vocab, kanji });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Lỗi tải dữ liệu');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const store = useStudyStore(data);

  useEffect(() => {
    if (store.initialOpenTrack) {
      setDetailTrack(store.initialOpenTrack);
      store.clearInitialOpenTrack();
    }
  }, [store]);

  const gItem = store.currentItems.grammar;
  const vItem = store.currentItems.vocab;
  const kItem = store.currentItems.kanji;

  const gPos =
    store.pools.grammar.length > 0
      ? (store.state.tracks.grammar.index % store.pools.grammar.length) + 1
      : 0;
  const vPos =
    store.pools.vocab.length > 0
      ? (store.state.tracks.vocab.index % store.pools.vocab.length) + 1
      : 0;
  const kPos =
    store.pools.kanji.length > 0
      ? (store.state.tracks.kanji.index % store.pools.kanji.length) + 1
      : 0;

  return (
    <div className="safe-top safe-bottom mx-auto flex min-h-[100dvh] w-full max-w-[520px] flex-col justify-between px-4">
      {/* Top Bar */}
      <div>
        <header className="flex items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="font-jp flex h-9 w-9 items-center justify-center rounded-xl border text-sm font-extrabold tracking-tight"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              日課
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight">Nikka</h1>
                <span
                  className="rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    color: 'var(--accent)',
                  }}
                >
                  Hôm nay {store.state.todayCount}
                </span>
              </div>
              <p
                className="text-[11px]"
                style={{ color: 'var(--text-muted)' }}
              >
                Ngữ pháp · Từ vựng · Kanji N5–N3
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Tra cứu"
              onClick={() => setBrowseOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              <MagnifyingGlass size={16} weight="bold" />
            </button>

            <button
              type="button"
              aria-label="Đổi giao diện sáng tối"
              onClick={store.toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {store.state.theme === 'dark' ? (
                <Sun size={16} weight="bold" />
              ) : (
                <Moon size={16} weight="bold" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setWidgetModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-strong)',
                color: 'var(--text-primary)',
              }}
            >
              <DeviceMobile size={15} weight="bold" style={{ color: 'var(--accent)' }} />
              <span>Widget</span>
            </button>
          </div>
        </header>

        {/* Control Strip: Level Filter + Order + Furigana */}
        <div className="mb-3 flex items-center justify-between gap-1.5">
          <div
            className="inline-flex shrink-0 rounded-full border p-0.5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {LEVEL_OPTIONS.map((opt) => {
              const active = store.state.levelFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => store.setLevelFilter(opt.key)}
                  className="rounded-full px-2 py-1 font-mono text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent)' : 'transparent',
                    color: active ? '#FFFFFF' : 'var(--text-secondary)',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={store.toggleOrderMode}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {store.state.orderMode === 'shuffle' ? (
                <>
                  <Shuffle size={12} weight="bold" style={{ color: 'var(--accent)' }} />
                  <span>Ngẫu nhiên</span>
                </>
              ) : (
                <>
                  <ListNumbers size={12} weight="bold" style={{ color: 'var(--accent)' }} />
                  <span>Tuần tự</span>
                </>
              )}
            </button>

            <button
              type="button"
              aria-label="Ẩn hiện Furigana"
              onClick={store.toggleFurigana}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-hairline)',
                color: store.state.showFurigana
                  ? 'var(--text-primary)'
                  : 'var(--text-muted)',
              }}
            >
              {store.state.showFurigana ? (
                <Eye size={12} weight="bold" />
              ) : (
                <EyeSlash size={12} weight="bold" />
              )}
              <span>Furi</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 3 Stacked Bars */}
      <main className="flex flex-1 flex-col justify-center gap-3 py-1">
        {loadError && (
          <div
            className="rounded-2xl border p-5 text-center text-sm"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--accent)',
              color: 'var(--accent)',
            }}
          >
            {loadError}
          </div>
        )}

        {!data && !loadError && (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-[138px] animate-pulse rounded-2xl border"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            ))}
          </div>
        )}

        {data && gItem && vItem && kItem && (
          <>
            {/* BAR 1: GRAMMAR */}
            <SwipeBar
              track="grammar"
              label="Ngữ pháp"
              itemId={gItem.id}
              level={gItem.level}
              position={gPos}
              total={store.pools.grammar.length}
              learnedCount={store.state.tracks.grammar.learnedIds.length}
              isLearned={store.state.tracks.grammar.learnedIds.includes(gItem.id)}
              onNext={() => store.advanceTrack('grammar')}
              onPrev={() => store.prevTrack('grammar')}
              onOpenDetail={() => setDetailTrack('grammar')}
              onSpeak={() =>
                play(
                  `bar-g-${gItem.id}`,
                  null,
                  gItem.pattern.replace(/[～〜（）()\/／]/g, ' ')
                )
              }
              isSpeaking={playingKey === `bar-g-${gItem.id}`}
            >
              <div className="space-y-1">
                <h2 className="font-jp line-clamp-1 text-xl font-bold tracking-tight">
                  {gItem.pattern}
                </h2>
                <p
                  className="line-clamp-2 text-sm leading-snug"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {gItem.meaning || gItem.usage}
                </p>
              </div>
            </SwipeBar>

            {/* BAR 2: VOCAB */}
            <SwipeBar
              track="vocab"
              label="Từ vựng"
              itemId={vItem.id}
              level={vItem.level}
              position={vPos}
              total={store.pools.vocab.length}
              learnedCount={store.state.tracks.vocab.learnedIds.length}
              isLearned={store.state.tracks.vocab.learnedIds.includes(vItem.id)}
              onNext={() => store.advanceTrack('vocab')}
              onPrev={() => store.prevTrack('vocab')}
              onOpenDetail={() => setDetailTrack('vocab')}
              onSpeak={() =>
                play(`bar-v-${vItem.id}`, vItem.audio, vItem.reading || vItem.word)
              }
              isSpeaking={playingKey === `bar-v-${vItem.id}`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="font-jp text-2xl font-bold tracking-tight">
                    {vItem.word}
                  </h2>
                  {store.state.showFurigana &&
                    vItem.reading &&
                    vItem.reading !== vItem.word && (
                      <span
                        className="font-jp text-sm font-medium"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {vItem.reading}
                      </span>
                    )}
                  {vItem.pos && (
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10px] font-medium"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {vItem.pos}
                    </span>
                  )}
                </div>
                <p
                  className="line-clamp-2 text-sm leading-snug"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {vItem.meaning}
                </p>
              </div>
            </SwipeBar>

            {/* BAR 3: KANJI */}
            <SwipeBar
              track="kanji"
              label="Kanji"
              itemId={kItem.id}
              level={kItem.level}
              position={kPos}
              total={store.pools.kanji.length}
              learnedCount={store.state.tracks.kanji.learnedIds.length}
              isLearned={store.state.tracks.kanji.learnedIds.includes(kItem.id)}
              onNext={() => store.advanceTrack('kanji')}
              onPrev={() => store.prevTrack('kanji')}
              onOpenDetail={() => setDetailTrack('kanji')}
              onSpeak={() =>
                play(
                  `bar-k-${kItem.id}`,
                  null,
                  kItem.kun.split(';')[0]?.replace(/\./g, '') ||
                    kItem.on.split(';')[0] ||
                    kItem.kanji
                )
              }
              isSpeaking={playingKey === `bar-k-${kItem.id}`}
            >
              <div className="flex items-center gap-3.5">
                <div
                  className="font-jp flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border text-3xl font-bold"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-strong)',
                  }}
                >
                  {kItem.kanji}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="text-sm font-bold tracking-wide"
                      style={{ color: 'var(--accent)' }}
                    >
                      {kItem.hanviet}
                    </span>
                    <span
                      className="font-jp truncate text-xs"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {[kItem.on, kItem.kun].filter(Boolean).join(' · ')}
                    </span>
                  </div>
                  <p
                    className="line-clamp-2 text-sm leading-snug"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {kItem.meaning}
                  </p>
                </div>
              </div>
            </SwipeBar>
          </>
        )}
      </main>

      {/* Footer Hint + Sync Shortcut */}
      <footer className="flex items-center justify-between gap-2 pt-3 text-[11px]">
        <span
          className="inline-flex items-center gap-1.5"
          style={{ color: 'var(--text-muted)' }}
        >
          <ArrowsLeftRight size={13} weight="bold" />
          <span>Vuốt trái từng thanh để đổi · Chạm để xem chi tiết</span>
        </span>

        <a
          href={store.buildScriptableSyncUrl()}
          className="inline-flex shrink-0 items-center gap-1 font-semibold hover:underline"
          style={{ color: 'var(--accent)' }}
        >
          <ArrowsClockwise size={12} weight="bold" />
          <span>Đồng bộ iOS</span>
        </a>
      </footer>

      {/* Detail Bottom Sheet */}
      <DetailSheet
        track={detailTrack}
        grammarItem={gItem}
        vocabItem={vItem}
        kanjiItem={kItem}
        allVocab={data?.vocab ?? []}
        onClose={() => setDetailTrack(null)}
        onNext={(t) => store.advanceTrack(t)}
        onPrev={(t) => store.prevTrack(t)}
        onPlayAudio={play}
        playingKey={playingKey}
      />

      {/* iOS Scriptable Widget Setup Modal */}
      <WidgetSetupModal
        open={widgetModalOpen}
        onClose={() => setWidgetModalOpen(false)}
        syncUrl={store.buildScriptableSyncUrl()}
      />

      {/* Quick Browse & Search Modal */}
      <BrowseModal
        open={browseOpen}
        onClose={() => setBrowseOpen(false)}
        grammarPool={store.pools.grammar}
        vocabPool={store.pools.vocab}
        kanjiPool={store.pools.kanji}
        learnedGrammar={store.state.tracks.grammar.learnedIds}
        learnedVocab={store.state.tracks.vocab.learnedIds}
        learnedKanji={store.state.tracks.kanji.learnedIds}
        onJump={(track, id) => store.jumpToItem(track, id)}
      />
    </div>
  );
}
