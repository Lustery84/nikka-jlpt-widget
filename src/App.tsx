import { useEffect, useState } from 'react';
import {
  ArrowsClockwise,
  BookOpen,
  ClockCounterClockwise,
  CloudArrowUp,
  CloudCheck,
  DeviceMobile,
  Eye,
  EyeSlash,
  GameController,
  ListNumbers,
  MagnifyingGlass,
  Moon,
  PlusCircle,
  Shuffle,
  Sparkle,
  Sun,
} from '@phosphor-icons/react';
import { AddCardView } from './components/AddCardModal';
import { BrowseModal, type BrowseStatusFilter } from './components/BrowseModal';
import { DetailSheet } from './components/DetailSheet';
import {
  FolderPickerSheet,
  type FolderPickerTarget,
} from './components/FolderPickerSheet';
import { GamesView } from './components/GamesView';
import { SwipeBar } from './components/SwipeBar';
import { SyncModal } from './components/SyncModal';
import { WidgetSetupModal } from './components/WidgetSetupModal';
import { useCloudSync } from './hooks/useCloudSync';
import { useJapaneseAudio } from './hooks/useJapaneseAudio';
import { type DatasetBundle, useStudyStore } from './hooks/useStudyStore';
import type {
  AppTab,
  GrammarItem,
  KanjiItem,
  TrackKey,
  VocabItem,
} from './types';

function makeFolderTarget(
  track: TrackKey,
  item: GrammarItem | VocabItem | KanjiItem
): FolderPickerTarget {
  if (track === 'grammar') {
    const g = item as GrammarItem;
    return {
      ref: { track, id: g.id },
      label: 'Ngữ pháp',
      primary: g.pattern,
      secondary: g.meaning,
    };
  }
  if (track === 'vocab') {
    const v = item as VocabItem;
    return {
      ref: { track, id: v.id },
      label: 'Từ vựng',
      primary: v.reading && v.reading !== v.word ? `${v.word} (${v.reading})` : v.word,
      secondary: v.meaning,
    };
  }
  const k = item as KanjiItem;
  return {
    ref: { track, id: k.id },
    label: 'Kanji',
    primary: `${k.kanji} · ${k.hanviet}`,
    secondary: k.meaning,
  };
}

export default function App() {
  const [data, setData] = useState<DatasetBundle | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('study');
  const [detailTrack, setDetailTrack] = useState<TrackKey | null>(null);
  const [inspectedCard, setInspectedCard] = useState<{
    track: TrackKey;
    item: GrammarItem | VocabItem | KanjiItem;
  } | null>(null);
  const [widgetModalOpen, setWidgetModalOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [browseStatus, setBrowseStatus] =
    useState<BrowseStatusFilter>('learned');
  const [addInitialTrack, setAddInitialTrack] = useState<TrackKey>('vocab');
  const [folderPickerTarget, setFolderPickerTarget] =
    useState<FolderPickerTarget | null>(null);
  const [initialGameFolderId, setInitialGameFolderId] = useState<string | null>(
    null
  );
  const [editingTarget, setEditingTarget] = useState<{
    track: TrackKey;
    item: GrammarItem | VocabItem | KanjiItem;
  } | null>(null);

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
  const cloudSync = useCloudSync({
    lastModifiedAt: store.lastModifiedAt,
    exportSnapshot: store.exportSyncSnapshot,
    mergeSnapshot: store.mergeSyncSnapshot,
  });

  useEffect(() => {
    if (store.initialOpenTrack) {
      setActiveTab('study');
      setInspectedCard(null);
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

  const totalLearnedAll =
    store.state.tracks.grammar.learnedIds.length +
    store.state.tracks.vocab.learnedIds.length +
    store.state.tracks.kanji.learnedIds.length;

  const openAddForTrack = (t: TrackKey) => {
    setEditingTarget(null);
    setAddInitialTrack(t);
    setActiveTab('create');
  };

  const openBrowseWithStatus = (status: BrowseStatusFilter) => {
    setBrowseStatus(status);
    setBrowseOpen(true);
  };

  // Resolve DetailSheet props (supports both bar tap and inspecting a card from Learned History)
  const effectiveDetailTrack = inspectedCard ? inspectedCard.track : detailTrack;
  const detailGrammar =
    inspectedCard?.track === 'grammar'
      ? (inspectedCard.item as GrammarItem)
      : effectiveDetailTrack === 'grammar'
        ? gItem
        : null;
  const detailVocab =
    inspectedCard?.track === 'vocab'
      ? (inspectedCard.item as VocabItem)
      : effectiveDetailTrack === 'vocab'
        ? vItem
        : null;
  const detailKanji =
    inspectedCard?.track === 'kanji'
      ? (inspectedCard.item as KanjiItem)
      : effectiveDetailTrack === 'kanji'
        ? kItem
        : null;
  const detailActiveItem =
    effectiveDetailTrack === 'grammar'
      ? detailGrammar
      : effectiveDetailTrack === 'vocab'
        ? detailVocab
        : effectiveDetailTrack === 'kanji'
          ? detailKanji
          : null;

  return (
    <div className="safe-top mx-auto flex min-h-[100dvh] w-full max-w-[520px] flex-col px-4 pb-24">
      {/* Cute Top Header */}
      <header className="flex items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-2.5">
          <img
            src="./mascot.png"
            alt="Nikka Shiba mascot"
            className="h-10 w-10 rounded-2xl border object-cover"
            style={{
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-card)',
            }}
          />
          <div>
            <div className="flex items-center gap-1.5">
              <h1 className="text-base font-extrabold tracking-tight">Nikka</h1>
              <button
                type="button"
                onClick={() => openBrowseWithStatus('learned')}
                title="Xem lịch sử các thẻ đã học"
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold transition-transform active:scale-95"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <Sparkle size={10} weight="fill" />
                <span>Đã học {totalLearnedAll}</span>
              </button>
            </div>
            <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
              Hôm nay {store.state.todayCount} · iPhone &amp; iPad
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Tra cứu và ôn đã học"
            title="Đã học & Tra cứu"
            onClick={() => openBrowseWithStatus('all')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-90"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <MagnifyingGlass size={15} weight="bold" />
          </button>

          <button
            type="button"
            aria-label="Đồng bộ iPhone và iPad"
            title="Đồng bộ iPhone & iPad"
            onClick={() => setSyncModalOpen(true)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-90"
            style={{
              backgroundColor: cloudSync.config
                ? 'var(--mint-soft)'
                : 'var(--bg-card)',
              borderColor: cloudSync.config
                ? 'var(--mint)'
                : 'var(--border-hairline)',
              color: cloudSync.config ? 'var(--mint)' : 'var(--accent)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {cloudSync.config ? (
              <CloudCheck size={16} weight="duotone" />
            ) : (
              <CloudArrowUp size={16} weight="duotone" />
            )}
          </button>

          <button
            type="button"
            aria-label="Đổi giao diện sáng tối"
            onClick={store.toggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-90"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            {store.state.theme === 'dark' ? (
              <Sun size={15} weight="duotone" />
            ) : (
              <Moon size={15} weight="duotone" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setWidgetModalOpen(true)}
            className="inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-extrabold transition-transform active:scale-95"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              color: 'var(--text-primary)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <DeviceMobile size={14} weight="duotone" style={{ color: 'var(--accent)' }} />
            <span>Widget</span>
          </button>
        </div>
      </header>

      {/* TAB 1: STUDY 3 INDEPENDENT BARS */}
      {activeTab === 'study' && (
        <>
          <div className="mb-2.5 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={store.toggleOrderMode}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-transform active:scale-95"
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
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-transform active:scale-95"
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

              <button
                type="button"
                onClick={() => openBrowseWithStatus('learned')}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-transform active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--accent)',
                }}
              >
                <ClockCounterClockwise size={12} weight="bold" />
                <span>Ôn đã học</span>
              </button>
            </div>

            <a
              href={store.buildScriptableSyncUrl()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent)',
              }}
            >
              <ArrowsClockwise size={12} weight="bold" />
              <span>Widget</span>
            </a>
          </div>

          <main className="flex flex-1 flex-col justify-start gap-2.5">
            {loadError && (
              <div
                className="rounded-[22px] border p-5 text-center text-sm font-bold"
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
              <div className="space-y-2.5">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-[156px] animate-pulse rounded-[22px] border"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                ))}
              </div>
            )}

            {data && (
              <>
                {/* BAR 1: GRAMMAR */}
                <SwipeBar
                  track="grammar"
                  label="Ngữ pháp"
                  itemId={gItem?.id ?? 'empty-g'}
                  itemLevel={gItem?.level ?? ''}
                  isCustomItem={gItem?.isCustom}
                  levelFilter={store.state.tracks.grammar.levelFilter}
                  customCount={store.customCards.grammar.length}
                  folders={store.folders}
                  savedFolderCount={
                    gItem ? store.getFoldersForCard('grammar', gItem.id).length : 0
                  }
                  position={gPos}
                  total={store.pools.grammar.length}
                  learnedCount={store.state.tracks.grammar.learnedIds.length}
                  isLearned={
                    gItem
                      ? store.state.tracks.grammar.learnedIds.includes(gItem.id)
                      : false
                  }
                  isEmpty={!gItem}
                  onChangeLevel={(lvl) => store.setTrackLevelFilter('grammar', lvl)}
                  onNext={() => store.advanceTrack('grammar')}
                  onPrev={() => store.prevTrack('grammar')}
                  onOpenDetail={() => {
                    setInspectedCard(null);
                    setDetailTrack('grammar');
                  }}
                  onOpenAdd={() => openAddForTrack('grammar')}
                  onAddToFolder={() =>
                    gItem && setFolderPickerTarget(makeFolderTarget('grammar', gItem))
                  }
                  onSpeak={
                    gItem
                      ? () =>
                          play(
                            `bar-g-${gItem.id}`,
                            null,
                            gItem.pattern.replace(/[～〜（）()\/／]/g, ' ')
                          )
                      : undefined
                  }
                  isSpeaking={gItem ? playingKey === `bar-g-${gItem.id}` : false}
                >
                  {gItem && (
                    <div className="space-y-0.5">
                      <h2 className="font-jp line-clamp-1 text-lg font-bold tracking-tight">
                        {gItem.pattern}
                      </h2>
                      <p
                        className="line-clamp-2 text-xs leading-snug font-semibold"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {gItem.meaning || gItem.usage}
                      </p>
                    </div>
                  )}
                </SwipeBar>

                {/* BAR 2: VOCAB */}
                <SwipeBar
                  track="vocab"
                  label="Từ vựng"
                  itemId={vItem?.id ?? 'empty-v'}
                  itemLevel={vItem?.level ?? ''}
                  isCustomItem={vItem?.isCustom}
                  levelFilter={store.state.tracks.vocab.levelFilter}
                  customCount={store.customCards.vocab.length}
                  folders={store.folders}
                  savedFolderCount={
                    vItem ? store.getFoldersForCard('vocab', vItem.id).length : 0
                  }
                  position={vPos}
                  total={store.pools.vocab.length}
                  learnedCount={store.state.tracks.vocab.learnedIds.length}
                  isLearned={
                    vItem
                      ? store.state.tracks.vocab.learnedIds.includes(vItem.id)
                      : false
                  }
                  isEmpty={!vItem}
                  onChangeLevel={(lvl) => store.setTrackLevelFilter('vocab', lvl)}
                  onNext={() => store.advanceTrack('vocab')}
                  onPrev={() => store.prevTrack('vocab')}
                  onOpenDetail={() => {
                    setInspectedCard(null);
                    setDetailTrack('vocab');
                  }}
                  onOpenAdd={() => openAddForTrack('vocab')}
                  onAddToFolder={() =>
                    vItem && setFolderPickerTarget(makeFolderTarget('vocab', vItem))
                  }
                  onSpeak={
                    vItem
                      ? () =>
                          play(
                            `bar-v-${vItem.id}`,
                            vItem.audio,
                            vItem.reading || vItem.word
                          )
                      : undefined
                  }
                  isSpeaking={vItem ? playingKey === `bar-v-${vItem.id}` : false}
                >
                  {vItem && (
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <h2 className="font-jp text-xl font-bold tracking-tight">
                          {vItem.word}
                        </h2>
                        {store.state.showFurigana &&
                          vItem.reading &&
                          vItem.reading !== vItem.word && (
                            <span
                              className="font-jp text-xs font-bold"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {vItem.reading}
                            </span>
                          )}
                        {vItem.pos && (
                          <span
                            className="rounded-lg px-1.5 py-0.5 text-[10px] font-bold"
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
                        className="line-clamp-2 text-xs leading-snug font-semibold"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {vItem.meaning}
                      </p>
                    </div>
                  )}
                </SwipeBar>

                {/* BAR 3: KANJI */}
                <SwipeBar
                  track="kanji"
                  label="Kanji"
                  itemId={kItem?.id ?? 'empty-k'}
                  itemLevel={kItem?.level ?? ''}
                  isCustomItem={kItem?.isCustom}
                  levelFilter={store.state.tracks.kanji.levelFilter}
                  customCount={store.customCards.kanji.length}
                  folders={store.folders}
                  savedFolderCount={
                    kItem ? store.getFoldersForCard('kanji', kItem.id).length : 0
                  }
                  position={kPos}
                  total={store.pools.kanji.length}
                  learnedCount={store.state.tracks.kanji.learnedIds.length}
                  isLearned={
                    kItem
                      ? store.state.tracks.kanji.learnedIds.includes(kItem.id)
                      : false
                  }
                  isEmpty={!kItem}
                  onChangeLevel={(lvl) => store.setTrackLevelFilter('kanji', lvl)}
                  onNext={() => store.advanceTrack('kanji')}
                  onPrev={() => store.prevTrack('kanji')}
                  onOpenDetail={() => {
                    setInspectedCard(null);
                    setDetailTrack('kanji');
                  }}
                  onOpenAdd={() => openAddForTrack('kanji')}
                  onAddToFolder={() =>
                    kItem && setFolderPickerTarget(makeFolderTarget('kanji', kItem))
                  }
                  onSpeak={
                    kItem
                      ? () =>
                          play(
                            `bar-k-${kItem.id}`,
                            null,
                            kItem.kun.split(';')[0]?.replace(/\./g, '') ||
                              kItem.on.split(';')[0] ||
                              kItem.kanji
                          )
                      : undefined
                  }
                  isSpeaking={kItem ? playingKey === `bar-k-${kItem.id}` : false}
                >
                  {kItem && (
                    <div className="flex items-center gap-3">
                      <div
                        className="font-jp flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border text-3xl font-bold"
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
                            className="text-xs font-extrabold tracking-wide"
                            style={{ color: 'var(--accent)' }}
                          >
                            {kItem.hanviet}
                          </span>
                          <span
                            className="font-jp truncate text-[11px] font-semibold"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {[kItem.on, kItem.kun].filter(Boolean).join(' · ')}
                          </span>
                        </div>
                        <p
                          className="line-clamp-2 text-xs leading-snug font-semibold"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {kItem.meaning}
                        </p>
                      </div>
                    </div>
                  )}
                </SwipeBar>
              </>
            )}
          </main>
        </>
      )}

      {/* TAB 2: QUIZLET GAMES */}
      {activeTab === 'games' && (
        <GamesView
          allCombined={store.allCombined}
          folders={store.folders}
          initialFolderId={initialGameFolderId}
          onClearInitialFolder={() => setInitialGameFolderId(null)}
          learnedIds={{
            grammar: store.state.tracks.grammar.learnedIds,
            vocab: store.state.tracks.vocab.learnedIds,
            kanji: store.state.tracks.kanji.learnedIds,
          }}
          gameStats={store.gameStats}
          onPlayAudio={play}
          onRecordMatchBest={store.recordMatchBest}
          onRecordQuizResult={store.recordQuizResult}
          onGoCreate={openAddForTrack}
        />
      )}

      {/* TAB 3: ADD CARDS & MANAGE FOLDERS */}
      {activeTab === 'create' && (
        <AddCardView
          allCombined={store.allCombined}
          customCards={store.customCards}
          folders={store.folders}
          editingTarget={editingTarget}
          initialTrack={addInitialTrack}
          onClearEditing={() => setEditingTarget(null)}
          onAdd={store.addCustomCard}
          onUpdate={store.updateCustomCard}
          onDelete={store.deleteCustomCard}
          onImport={store.importBackupBundle}
          onCreateFolder={store.createFolder}
          onRenameFolder={store.renameFolder}
          onDeleteFolder={store.deleteFolder}
          onToggleCardInFolder={store.toggleCardInFolder}
          onJumpToCustomBar={(t) => {
            store.setTrackLevelFilter(t, 'CUSTOM');
            setActiveTab('study');
          }}
          onPlayFolderGame={(folderId) => {
            setInitialGameFolderId(folderId);
            setActiveTab('games');
          }}
        />
      )}

      {/* Floating Bottom Navigation Dock */}
      <nav
        aria-label="Điều hướng chính"
        className="fixed bottom-3 left-1/2 z-40 w-[calc(100%-24px)] max-w-[496px] -translate-x-1/2 rounded-full border p-1.5 backdrop-blur-md"
        style={{
          backgroundColor: 'var(--bg-dock)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-float)',
        }}
      >
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { key: 'study', label: 'Học 3 thanh', Icon: BookOpen },
              { key: 'games', label: 'Game Quizlet', Icon: GameController },
              { key: 'create', label: 'Thẻ & Thư mục', Icon: PlusCircle },
            ] as const
          ).map(({ key, label, Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key !== 'create') setEditingTarget(null);
                  setActiveTab(key);
                }}
                className="flex items-center justify-center gap-1 rounded-full py-2.5 text-[11px] font-extrabold transition-all active:scale-95"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? '#FFFFFF' : 'var(--text-secondary)',
                }}
              >
                <Icon size={15} weight={active ? 'fill' : 'duotone'} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Detail Bottom Sheet */}
      <DetailSheet
        track={effectiveDetailTrack}
        grammarItem={detailGrammar}
        vocabItem={detailVocab}
        kanjiItem={detailKanji}
        allVocab={store.allCombined.vocab}
        onClose={() => {
          setDetailTrack(null);
          setInspectedCard(null);
        }}
        onNext={(t) => {
          setInspectedCard(null);
          store.advanceTrack(t);
        }}
        onPrev={(t) => {
          setInspectedCard(null);
          store.prevTrack(t);
        }}
        onEditCustom={(t, item) => {
          setInspectedCard(null);
          setEditingTarget({ track: t, item });
          setActiveTab('create');
        }}
        onDeleteCustom={(t, id) => {
          setInspectedCard(null);
          store.deleteCustomCard(t, id);
        }}
        onAddToFolder={(t, item) =>
          setFolderPickerTarget(makeFolderTarget(t, item))
        }
        savedFolderCount={
          effectiveDetailTrack && detailActiveItem
            ? store.getFoldersForCard(effectiveDetailTrack, detailActiveItem.id)
                .length
            : 0
        }
        onPlayAudio={play}
        playingKey={playingKey}
      />

      {/* Quick Folder Picker Sheet */}
      <FolderPickerSheet
        target={folderPickerTarget}
        folders={store.folders}
        onClose={() => setFolderPickerTarget(null)}
        onToggleCard={store.toggleCardInFolder}
        onCreateFolder={store.createFolder}
      />

      {/* iPhone <-> iPad Sync Modal */}
      <SyncModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        config={cloudSync.config}
        syncing={cloudSync.syncing}
        syncError={cloudSync.syncError}
        onConnect={cloudSync.connectWithToken}
        onSyncNow={cloudSync.syncNow}
        onDisconnect={cloudSync.disconnect}
        pairingUrl={cloudSync.buildPairingUrl()}
        exportSnapshot={store.exportSyncSnapshot}
        mergeSnapshot={store.mergeSyncSnapshot}
      />

      {/* iOS Scriptable Widget Setup Modal */}
      <WidgetSetupModal
        open={widgetModalOpen}
        onClose={() => setWidgetModalOpen(false)}
        syncUrl={store.buildScriptableSyncUrl()}
      />

      {/* Learned History & Quick Browse Modal */}
      <BrowseModal
        open={browseOpen}
        initialStatus={browseStatus}
        onClose={() => setBrowseOpen(false)}
        allCombined={store.allCombined}
        learnedGrammar={store.state.tracks.grammar.learnedIds}
        learnedVocab={store.state.tracks.vocab.learnedIds}
        learnedKanji={store.state.tracks.kanji.learnedIds}
        onInspectItem={(t, item) => {
          setDetailTrack(null);
          setInspectedCard({ track: t, item });
        }}
        onJump={(track, id) => {
          store.jumpToItem(track, id);
          setActiveTab('study');
        }}
        onToggleLearned={store.toggleLearned}
        onAddToFolder={(t, item) =>
          setFolderPickerTarget(makeFolderTarget(t, item))
        }
        onPlayAudio={play}
        playingKey={playingKey}
      />
    </div>
  );
}
