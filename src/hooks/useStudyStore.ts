import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CardFolder,
  CustomCardsBundle,
  FolderCardRef,
  GameStats,
  GrammarItem,
  KanjiItem,
  OrderMode,
  StudyState,
  SyncSnapshot,
  TrackKey,
  TrackLevelFilter,
  VocabItem,
} from '../types';

const STORAGE_KEY = 'nikka_jlpt_state_v2';
const LEGACY_STORAGE_KEY = 'nikka_jlpt_state_v1';
const CUSTOM_CARDS_KEY = 'nikka_custom_cards_v1';
const FOLDERS_KEY = 'nikka_folders_v1';
const GAME_STATS_KEY = 'nikka_game_stats_v1';
const LAST_MODIFIED_KEY = 'nikka_last_modified_v1';

function getLocalToday(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildOrderedIndices(
  length: number,
  mode: OrderMode,
  seed: number
): number[] {
  const arr = Array.from({ length }, (_, i) => i);
  if (mode === 'seq' || length <= 1) return arr;
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

const DEFAULT_STATE: StudyState = {
  orderMode: 'seq',
  showFurigana: true,
  theme: 'light',
  todayDate: getLocalToday(),
  todayCount: 0,
  tracks: {
    grammar: {
      levelFilter: 'ALL',
      index: 0,
      learnedIds: [],
      history: [],
      seed: 104729,
    },
    vocab: {
      levelFilter: 'ALL',
      index: 0,
      learnedIds: [],
      history: [],
      seed: 224737,
    },
    kanji: {
      levelFilter: 'ALL',
      index: 0,
      learnedIds: [],
      history: [],
      seed: 350377,
    },
  },
};

const DEFAULT_CUSTOM_CARDS: CustomCardsBundle = {
  grammar: [],
  vocab: [],
  kanji: [],
};

const DEFAULT_GAME_STATS: GameStats = {
  bestMatchSec: { grammar: null, vocab: null, kanji: null },
  quizPlayed: 0,
  totalCorrect: 0,
};

function isValidLevelFilter(v: unknown): v is TrackLevelFilter {
  if (typeof v !== 'string') return false;
  return (
    v === 'ALL' ||
    v === 'N5' ||
    v === 'N4' ||
    v === 'N3' ||
    v === 'LEARNED' ||
    v === 'CUSTOM' ||
    v.startsWith('folder:')
  );
}

function loadInitialState(): StudyState {
  const today = getLocalToday();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudyState>;
      return {
        orderMode: parsed.orderMode ?? 'seq',
        showFurigana: parsed.showFurigana ?? true,
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        todayDate: today,
        todayCount: parsed.todayDate === today ? (parsed.todayCount ?? 0) : 0,
        tracks: {
          grammar: {
            ...DEFAULT_STATE.tracks.grammar,
            ...(parsed.tracks?.grammar ?? {}),
          },
          vocab: {
            ...DEFAULT_STATE.tracks.vocab,
            ...(parsed.tracks?.vocab ?? {}),
          },
          kanji: {
            ...DEFAULT_STATE.tracks.kanji,
            ...(parsed.tracks?.kanji ?? {}),
          },
        },
      };
    }

    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      const lvl: TrackLevelFilter = isValidLevelFilter(legacy.levelFilter)
        ? legacy.levelFilter
        : 'ALL';
      return {
        orderMode: legacy.orderMode ?? 'seq',
        showFurigana: legacy.showFurigana ?? true,
        theme: 'light',
        todayDate: today,
        todayCount: legacy.todayDate === today ? (legacy.todayCount ?? 0) : 0,
        tracks: {
          grammar: {
            ...DEFAULT_STATE.tracks.grammar,
            ...(legacy.tracks?.grammar ?? {}),
            levelFilter: lvl,
          },
          vocab: {
            ...DEFAULT_STATE.tracks.vocab,
            ...(legacy.tracks?.vocab ?? {}),
            levelFilter: lvl,
          },
          kanji: {
            ...DEFAULT_STATE.tracks.kanji,
            ...(legacy.tracks?.kanji ?? {}),
            levelFilter: lvl,
          },
        },
      };
    }
    return DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

function loadCustomCards(): CustomCardsBundle {
  try {
    const raw = localStorage.getItem(CUSTOM_CARDS_KEY);
    if (!raw) return DEFAULT_CUSTOM_CARDS;
    const parsed = JSON.parse(raw) as Partial<CustomCardsBundle>;
    return {
      grammar: Array.isArray(parsed.grammar) ? parsed.grammar : [],
      vocab: Array.isArray(parsed.vocab) ? parsed.vocab : [],
      kanji: Array.isArray(parsed.kanji) ? parsed.kanji : [],
    };
  } catch {
    return DEFAULT_CUSTOM_CARDS;
  }
}

function loadFolders(): CardFolder[] {
  try {
    const raw = localStorage.getItem(FOLDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadGameStats(): GameStats {
  try {
    const raw = localStorage.getItem(GAME_STATS_KEY);
    if (!raw) return DEFAULT_GAME_STATS;
    const parsed = JSON.parse(raw) as Partial<GameStats>;
    return {
      bestMatchSec: {
        grammar: parsed.bestMatchSec?.grammar ?? null,
        vocab: parsed.bestMatchSec?.vocab ?? null,
        kanji: parsed.bestMatchSec?.kanji ?? null,
        ...(parsed.bestMatchSec ?? {}),
      },
      quizPlayed: parsed.quizPlayed ?? 0,
      totalCorrect: parsed.totalCorrect ?? 0,
    };
  } catch {
    return DEFAULT_GAME_STATS;
  }
}

function loadLastModified(): number {
  try {
    const v = Number(localStorage.getItem(LAST_MODIFIED_KEY));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch {
    return 0;
  }
}

export interface DatasetBundle {
  grammar: GrammarItem[];
  vocab: VocabItem[];
  kanji: KanjiItem[];
}

export function useStudyStore(data: DatasetBundle | null) {
  const [state, setState] = useState<StudyState>(loadInitialState);
  const [customCards, setCustomCards] = useState<CustomCardsBundle>(loadCustomCards);
  const [folders, setFolders] = useState<CardFolder[]>(loadFolders);
  const [gameStats, setGameStats] = useState<GameStats>(loadGameStats);
  const [lastModifiedAt, setLastModifiedAt] = useState<number>(loadLastModified);
  const [initialOpenTrack, setInitialOpenTrack] = useState<TrackKey | null>(null);
  const [urlSynced, setUrlSynced] = useState(false);

  // Skip bumping lastModifiedAt when applying a remote merge
  const suppressDirtyRef = useRef(false);
  const mountedRef = useRef(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      localStorage.setItem(CUSTOM_CARDS_KEY, JSON.stringify(customCards));
      localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
      localStorage.setItem(GAME_STATS_KEY, JSON.stringify(gameStats));
    } catch {
      // ignore
    }

    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (suppressDirtyRef.current) {
      suppressDirtyRef.current = false;
      return;
    }
    const now = Date.now();
    setLastModifiedAt(now);
    try {
      localStorage.setItem(LAST_MODIFIED_KEY, String(now));
    } catch {
      // ignore
    }
  }, [state, customCards, folders, gameStats]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', '#131118');
    } else {
      root.classList.remove('dark');
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', '#FFF7FA');
    }
  }, [state.theme]);

  const allCombined = useMemo(() => {
    return {
      grammar: [...customCards.grammar, ...(data?.grammar ?? [])],
      vocab: [...customCards.vocab, ...(data?.vocab ?? [])],
      kanji: [...customCards.kanji, ...(data?.kanji ?? [])],
    };
  }, [data, customCards]);

  // Build independent filtered pools per track (including LEARNED & folder:<id>)
  const pools = useMemo(() => {
    const filterByLevel = <T extends { id: string; level: string; isCustom?: boolean }>(
      track: TrackKey,
      customArr: T[],
      baseArr: T[],
      lvl: TrackLevelFilter,
      learnedIds: string[]
    ): T[] => {
      if (lvl === 'CUSTOM') return customArr;
      if (lvl === 'LEARNED') {
        const map = new Map<string, T>();
        for (const item of [...customArr, ...baseArr]) {
          map.set(item.id, item);
        }
        // Reverse order so most recently learned card appears first
        return [...learnedIds]
          .reverse()
          .map((id) => map.get(id))
          .filter((x): x is T => Boolean(x));
      }
      if (lvl.startsWith('folder:')) {
        const folderId = lvl.slice(7);
        const folder = folders.find((f) => f.id === folderId);
        if (!folder) return [];
        const idsInOrder = folder.items
          .filter((r) => r.track === track)
          .map((r) => r.id);
        const map = new Map<string, T>();
        for (const item of [...customArr, ...baseArr]) {
          map.set(item.id, item);
        }
        return idsInOrder
          .map((id) => map.get(id))
          .filter((x): x is T => Boolean(x));
      }
      if (lvl === 'ALL') return [...customArr, ...baseArr];
      return [
        ...customArr.filter((x) => x.level === lvl),
        ...baseArr.filter((x) => x.level === lvl),
      ];
    };

    return {
      grammar: filterByLevel(
        'grammar',
        customCards.grammar,
        data?.grammar ?? [],
        state.tracks.grammar.levelFilter,
        state.tracks.grammar.learnedIds
      ),
      vocab: filterByLevel(
        'vocab',
        customCards.vocab,
        data?.vocab ?? [],
        state.tracks.vocab.levelFilter,
        state.tracks.vocab.learnedIds
      ),
      kanji: filterByLevel(
        'kanji',
        customCards.kanji,
        data?.kanji ?? [],
        state.tracks.kanji.levelFilter,
        state.tracks.kanji.learnedIds
      ),
    };
  }, [
    data,
    customCards,
    folders,
    state.tracks.grammar.levelFilter,
    state.tracks.grammar.learnedIds,
    state.tracks.vocab.levelFilter,
    state.tracks.vocab.learnedIds,
    state.tracks.kanji.levelFilter,
    state.tracks.kanji.learnedIds,
  ]);

  const orders = useMemo(() => {
    return {
      grammar: buildOrderedIndices(
        pools.grammar.length,
        state.orderMode,
        state.tracks.grammar.seed
      ),
      vocab: buildOrderedIndices(
        pools.vocab.length,
        state.orderMode,
        state.tracks.vocab.seed
      ),
      kanji: buildOrderedIndices(
        pools.kanji.length,
        state.orderMode,
        state.tracks.kanji.seed
      ),
    };
  }, [
    pools.grammar.length,
    pools.vocab.length,
    pools.kanji.length,
    state.orderMode,
    state.tracks.grammar.seed,
    state.tracks.vocab.seed,
    state.tracks.kanji.seed,
  ]);

  useEffect(() => {
    if (!data || urlSynced) return;
    setUrlSynced(true);

    const params = new URLSearchParams(window.location.search);
    const openParam = params.get('open') as TrackKey | null;
    const lvlParam = params.get('lvl');
    const glvlParam = params.get('glvl');
    const vlvlParam = params.get('vlvl');
    const klvlParam = params.get('klvl');
    const modeParam = params.get('mode') as OrderMode | null;
    const gParam = params.get('g');
    const vParam = params.get('v');
    const kParam = params.get('k');
    const gsParam = params.get('gs');
    const vsParam = params.get('vs');
    const ksParam = params.get('ks');

    const hasIncoming =
      openParam ||
      lvlParam ||
      glvlParam ||
      vlvlParam ||
      klvlParam ||
      modeParam ||
      gParam ||
      vParam ||
      kParam;
    if (!hasIncoming) return;

    setState((prev) => {
      const next = { ...prev, tracks: { ...prev.tracks } };
      if (modeParam && ['seq', 'shuffle'].includes(modeParam)) {
        next.orderMode = modeParam;
      }

      const resolveLvl = (specific: string | null, cur: TrackLevelFilter) => {
        if (isValidLevelFilter(specific)) return specific;
        if (isValidLevelFilter(lvlParam)) return lvlParam;
        return cur;
      };

      next.tracks.grammar = {
        ...next.tracks.grammar,
        levelFilter: resolveLvl(glvlParam, next.tracks.grammar.levelFilter),
        index:
          gParam !== null && !Number.isNaN(Number(gParam))
            ? Math.max(0, Number(gParam))
            : next.tracks.grammar.index,
        seed:
          gsParam && !Number.isNaN(Number(gsParam))
            ? Number(gsParam)
            : next.tracks.grammar.seed,
      };
      next.tracks.vocab = {
        ...next.tracks.vocab,
        levelFilter: resolveLvl(vlvlParam, next.tracks.vocab.levelFilter),
        index:
          vParam !== null && !Number.isNaN(Number(vParam))
            ? Math.max(0, Number(vParam))
            : next.tracks.vocab.index,
        seed:
          vsParam && !Number.isNaN(Number(vsParam))
            ? Number(vsParam)
            : next.tracks.vocab.seed,
      };
      next.tracks.kanji = {
        ...next.tracks.kanji,
        levelFilter: resolveLvl(klvlParam, next.tracks.kanji.levelFilter),
        index:
          kParam !== null && !Number.isNaN(Number(kParam))
            ? Math.max(0, Number(kParam))
            : next.tracks.kanji.index,
        seed:
          ksParam && !Number.isNaN(Number(ksParam))
            ? Number(ksParam)
            : next.tracks.kanji.seed,
      };
      return next;
    });

    if (openParam && ['grammar', 'vocab', 'kanji'].includes(openParam)) {
      setInitialOpenTrack(openParam);
    }

    window.history.replaceState({}, '', window.location.pathname);
  }, [data, urlSynced]);

  const currentItems = useMemo(() => {
    const pick = <T,>(pool: T[], order: number[], rawIdx: number): T | null => {
      if (!pool.length || !order.length) return null;
      const safeIdx = ((rawIdx % order.length) + order.length) % order.length;
      return pool[order[safeIdx]] ?? null;
    };

    return {
      grammar: pick(
        pools.grammar,
        orders.grammar,
        state.tracks.grammar.index
      ),
      vocab: pick(pools.vocab, orders.vocab, state.tracks.vocab.index),
      kanji: pick(pools.kanji, orders.kanji, state.tracks.kanji.index),
    };
  }, [pools, orders, state.tracks]);

  const advanceTrack = useCallback(
    (track: TrackKey) => {
      const today = getLocalToday();
      setState((prev) => {
        const poolLen = pools[track].length || 1;
        const tState = prev.tracks[track];
        const curPos = ((tState.index % poolLen) + poolLen) % poolLen;
        const curOrder = orders[track];
        const curItem = pools[track][curOrder[curPos]];
        // Keep learnedIds ordered chronologically (most recently learned at the end)
        const nextLearned = curItem
          ? [...tState.learnedIds.filter((id) => id !== curItem.id), curItem.id]
          : tState.learnedIds;
        const nextIdx = (curPos + 1) % poolLen;
        const nextHistory = [...tState.history.slice(-49), curPos];

        return {
          ...prev,
          todayDate: today,
          todayCount: (prev.todayDate === today ? prev.todayCount : 0) + 1,
          tracks: {
            ...prev.tracks,
            [track]: {
              ...tState,
              index: nextIdx,
              learnedIds: nextLearned,
              history: nextHistory,
            },
          },
        };
      });
    },
    [orders, pools]
  );

  const prevTrack = useCallback(
    (track: TrackKey) => {
      setState((prev) => {
        const poolLen = pools[track].length || 1;
        const tState = prev.tracks[track];
        const hist = tState.history;
        const prevPos =
          hist.length > 0
            ? hist[hist.length - 1]
            : (((tState.index - 1) % poolLen) + poolLen) % poolLen;
        return {
          ...prev,
          tracks: {
            ...prev.tracks,
            [track]: {
              ...tState,
              index: prevPos,
              history: hist.slice(0, -1),
            },
          },
        };
      });
    },
    [pools]
  );

  const toggleLearned = useCallback((track: TrackKey, itemId: string) => {
    setState((prev) => {
      const tState = prev.tracks[track];
      const exists = tState.learnedIds.includes(itemId);
      const nextLearned = exists
        ? tState.learnedIds.filter((x) => x !== itemId)
        : [...tState.learnedIds, itemId];
      return {
        ...prev,
        tracks: {
          ...prev.tracks,
          [track]: {
            ...tState,
            learnedIds: nextLearned,
          },
        },
      };
    });
  }, []);

  const jumpToItem = useCallback(
    (track: TrackKey, itemId: string) => {
      const pool = pools[track];
      const rawPoolIdx = pool.findIndex((x) => x.id === itemId);
      if (rawPoolIdx !== -1) {
        const orderPos = orders[track].indexOf(rawPoolIdx);
        const targetIdx = orderPos !== -1 ? orderPos : rawPoolIdx;
        setState((prev) => ({
          ...prev,
          tracks: {
            ...prev.tracks,
            [track]: {
              ...prev.tracks[track],
              index: targetIdx,
            },
          },
        }));
        return;
      }
      // If item isn't in current filtered pool, switch that track to ALL and jump there
      const fullPool = allCombined[track];
      const fullIdx = fullPool.findIndex((x) => x.id === itemId);
      if (fullIdx === -1) return;
      setState((prev) => {
        const fullOrder = buildOrderedIndices(
          fullPool.length,
          prev.orderMode,
          prev.tracks[track].seed
        );
        const orderPos = fullOrder.indexOf(fullIdx);
        return {
          ...prev,
          tracks: {
            ...prev.tracks,
            [track]: {
              ...prev.tracks[track],
              levelFilter: 'ALL',
              index: orderPos !== -1 ? orderPos : fullIdx,
            },
          },
        };
      });
    },
    [allCombined, orders, pools]
  );

  const setTrackLevelFilter = useCallback(
    (track: TrackKey, lvl: TrackLevelFilter) => {
      setState((prev) => ({
        ...prev,
        tracks: {
          ...prev.tracks,
          [track]: {
            ...prev.tracks[track],
            levelFilter: lvl,
            index: 0,
            history: [],
          },
        },
      }));
    },
    []
  );

  const toggleOrderMode = useCallback(() => {
    setState((prev) => {
      const nextMode: OrderMode = prev.orderMode === 'seq' ? 'shuffle' : 'seq';
      return {
        ...prev,
        orderMode: nextMode,
        tracks: {
          grammar: {
            ...prev.tracks.grammar,
            index: 0,
            history: [],
            seed:
              nextMode === 'shuffle'
                ? Math.floor(Math.random() * 900000) + 100000
                : prev.tracks.grammar.seed,
          },
          vocab: {
            ...prev.tracks.vocab,
            index: 0,
            history: [],
            seed:
              nextMode === 'shuffle'
                ? Math.floor(Math.random() * 900000) + 100000
                : prev.tracks.vocab.seed,
          },
          kanji: {
            ...prev.tracks.kanji,
            index: 0,
            history: [],
            seed:
              nextMode === 'shuffle'
                ? Math.floor(Math.random() * 900000) + 100000
                : prev.tracks.kanji.seed,
          },
        },
      };
    });
  }, []);

  const toggleFurigana = useCallback(() => {
    setState((prev) => ({ ...prev, showFurigana: !prev.showFurigana }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'light' ? 'dark' : 'light',
    }));
  }, []);

  // Folder CRUD
  const createFolder = useCallback(
    (name: string, initialCard?: FolderCardRef) => {
      const clean = name.trim();
      if (!clean) return '';
      const id = `f_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const folder: CardFolder = {
        id,
        name: clean,
        createdAt: Date.now(),
        items: initialCard ? [initialCard] : [],
      };
      setFolders((prev) => [folder, ...prev]);
      return id;
    },
    []
  );

  const renameFolder = useCallback((folderId: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setFolders((prev) =>
      prev.map((f) => (f.id === folderId ? { ...f, name: clean } : f))
    );
  }, []);

  const deleteFolder = useCallback((folderId: string) => {
    setFolders((prev) => prev.filter((f) => f.id !== folderId));
    const targetFilter: TrackLevelFilter = `folder:${folderId}`;
    setState((prev) => ({
      ...prev,
      tracks: {
        grammar:
          prev.tracks.grammar.levelFilter === targetFilter
            ? { ...prev.tracks.grammar, levelFilter: 'ALL', index: 0, history: [] }
            : prev.tracks.grammar,
        vocab:
          prev.tracks.vocab.levelFilter === targetFilter
            ? { ...prev.tracks.vocab, levelFilter: 'ALL', index: 0, history: [] }
            : prev.tracks.vocab,
        kanji:
          prev.tracks.kanji.levelFilter === targetFilter
            ? { ...prev.tracks.kanji, levelFilter: 'ALL', index: 0, history: [] }
            : prev.tracks.kanji,
      },
    }));
  }, []);

  const toggleCardInFolder = useCallback(
    (folderId: string, ref: FolderCardRef) => {
      setFolders((prev) =>
        prev.map((f) => {
          if (f.id !== folderId) return f;
          const exists = f.items.some(
            (it) => it.track === ref.track && it.id === ref.id
          );
          return {
            ...f,
            items: exists
              ? f.items.filter((it) => !(it.track === ref.track && it.id === ref.id))
              : [ref, ...f.items],
          };
        })
      );
    },
    []
  );

  const getFoldersForCard = useCallback(
    (track: TrackKey, id: string) => {
      return folders.filter((f) =>
        f.items.some((it) => it.track === track && it.id === id)
      );
    },
    [folders]
  );

  const addCustomCard = useCallback(
    (
      track: TrackKey,
      card: Omit<GrammarItem, 'id'> | Omit<VocabItem, 'id'> | Omit<KanjiItem, 'id'>,
      folderId?: string
    ) => {
      const id = `C-${track[0].toUpperCase()}-${Date.now()}`;
      setCustomCards((prev) => ({
        ...prev,
        [track]: [{ ...card, id, isCustom: true }, ...prev[track]],
      }));
      if (folderId) {
        setFolders((prev) =>
          prev.map((f) =>
            f.id === folderId
              ? { ...f, items: [{ track, id }, ...f.items] }
              : f
          )
        );
      }
      setState((prev) => ({
        ...prev,
        tracks: {
          ...prev.tracks,
          [track]: {
            ...prev.tracks[track],
            index: 0,
            history: [],
          },
        },
      }));
      return id;
    },
    []
  );

  const updateCustomCard = useCallback(
    (track: TrackKey, updated: GrammarItem | VocabItem | KanjiItem) => {
      setCustomCards((prev) => ({
        ...prev,
        [track]: prev[track].map((x) =>
          x.id === updated.id ? { ...updated, isCustom: true } : x
        ),
      }));
    },
    []
  );

  const deleteCustomCard = useCallback((track: TrackKey, id: string) => {
    setCustomCards((prev) => ({
      ...prev,
      [track]: prev[track].filter((x) => x.id !== id),
    }));
    setFolders((prev) =>
      prev.map((f) => ({
        ...f,
        items: f.items.filter((it) => !(it.track === track && it.id === id)),
      }))
    );
    setState((prev) => ({
      ...prev,
      tracks: {
        ...prev.tracks,
        [track]: {
          ...prev.tracks[track],
          index: 0,
          learnedIds: prev.tracks[track].learnedIds.filter((lid) => lid !== id),
        },
      },
    }));
  }, []);

  const importBackupBundle = useCallback(
    (bundle: {
      grammar?: GrammarItem[];
      vocab?: VocabItem[];
      kanji?: KanjiItem[];
      folders?: CardFolder[];
    }) => {
      setCustomCards((prev) => {
        const mergeUnique = <T extends { id: string }>(cur: T[], incoming: T[]) => {
          const existing = new Set(cur.map((x) => x.id));
          const filtered = (incoming || [])
            .filter((x) => x && x.id && !existing.has(x.id))
            .map((x) => ({ ...x, isCustom: true }));
          return [...filtered, ...cur];
        };
        return {
          grammar: mergeUnique(prev.grammar, bundle.grammar ?? []),
          vocab: mergeUnique(prev.vocab, bundle.vocab ?? []),
          kanji: mergeUnique(prev.kanji, bundle.kanji ?? []),
        };
      });
      if (Array.isArray(bundle.folders)) {
        setFolders((prev) => {
          const existing = new Set(prev.map((f) => f.id));
          const incoming = bundle.folders!.filter((f) => f && f.id && !existing.has(f.id));
          return [...incoming, ...prev];
        });
      }
    },
    []
  );

  const recordMatchBest = useCallback((key: string, seconds: number) => {
    setGameStats((prev) => {
      const oldBest = prev.bestMatchSec[key] ?? null;
      const nextBest =
        oldBest === null || seconds < oldBest ? seconds : oldBest;
      return {
        ...prev,
        bestMatchSec: {
          ...prev.bestMatchSec,
          [key]: nextBest,
        },
      };
    });
  }, []);

  const recordQuizResult = useCallback((correct: number) => {
    setGameStats((prev) => ({
      ...prev,
      quizPlayed: prev.quizPlayed + 1,
      totalCorrect: prev.totalCorrect + correct,
    }));
  }, []);

  // Export & Smart Conflict-Free Merge for iPhone <-> iPad Sync
  const exportSyncSnapshot = useCallback((): SyncSnapshot => {
    return {
      version: 1,
      updatedAt: lastModifiedAt || Date.now(),
      state,
      customCards,
      folders,
      gameStats,
    };
  }, [customCards, folders, gameStats, lastModifiedAt, state]);

  const mergeSyncSnapshot = useCallback(
    (incoming: SyncSnapshot): SyncSnapshot => {
      const localUpdated = lastModifiedAt;
      const incomingNewer = (incoming.updatedAt || 0) > localUpdated;

      const mergeIdUnion = (localIds: string[], remoteIds: string[]) => {
        const seen = new Set(localIds);
        const out = [...localIds];
        for (const id of remoteIds || []) {
          if (!seen.has(id)) {
            seen.add(id);
            out.push(id);
          }
        }
        return out;
      };

      const mergeCards = <T extends { id: string }>(
        localArr: T[],
        remoteArr: T[]
      ): T[] => {
        const map = new Map<string, T>();
        for (const item of localArr) map.set(item.id, item);
        for (const item of remoteArr || []) {
          if (!map.has(item.id) || incomingNewer) {
            map.set(item.id, { ...item, isCustom: true });
          }
        }
        return Array.from(map.values());
      };

      const mergeFolders = (
        localF: CardFolder[],
        remoteF: CardFolder[]
      ): CardFolder[] => {
        const map = new Map<string, CardFolder>();
        for (const f of localF) map.set(f.id, f);
        for (const rf of remoteF || []) {
          const lf = map.get(rf.id);
          if (!lf) {
            map.set(rf.id, rf);
          } else {
            const itemMap = new Map<string, FolderCardRef>();
            for (const it of lf.items) itemMap.set(`${it.track}:${it.id}`, it);
            for (const it of rf.items || []) itemMap.set(`${it.track}:${it.id}`, it);
            map.set(rf.id, {
              ...lf,
              name: incomingNewer ? rf.name : lf.name,
              items: Array.from(itemMap.values()),
            });
          }
        }
        return Array.from(map.values());
      };

      const today = getLocalToday();
      const mergedState: StudyState = {
        orderMode: incomingNewer ? incoming.state.orderMode : state.orderMode,
        showFurigana: state.showFurigana,
        theme: state.theme,
        todayDate: today,
        todayCount: Math.max(
          state.todayDate === today ? state.todayCount : 0,
          incoming.state.todayDate === today ? incoming.state.todayCount : 0
        ),
        tracks: {
          grammar: {
            ...(incomingNewer ? incoming.state.tracks.grammar : state.tracks.grammar),
            learnedIds: mergeIdUnion(
              state.tracks.grammar.learnedIds,
              incoming.state.tracks.grammar?.learnedIds ?? []
            ),
          },
          vocab: {
            ...(incomingNewer ? incoming.state.tracks.vocab : state.tracks.vocab),
            learnedIds: mergeIdUnion(
              state.tracks.vocab.learnedIds,
              incoming.state.tracks.vocab?.learnedIds ?? []
            ),
          },
          kanji: {
            ...(incomingNewer ? incoming.state.tracks.kanji : state.tracks.kanji),
            learnedIds: mergeIdUnion(
              state.tracks.kanji.learnedIds,
              incoming.state.tracks.kanji?.learnedIds ?? []
            ),
          },
        },
      };

      const mergedCustom: CustomCardsBundle = {
        grammar: mergeCards(customCards.grammar, incoming.customCards?.grammar ?? []),
        vocab: mergeCards(customCards.vocab, incoming.customCards?.vocab ?? []),
        kanji: mergeCards(customCards.kanji, incoming.customCards?.kanji ?? []),
      };

      const mergedFolders = mergeFolders(folders, incoming.folders ?? []);

      const mergedBest: Record<string, number | null> = {
        ...gameStats.bestMatchSec,
      };
      for (const [k, v] of Object.entries(incoming.gameStats?.bestMatchSec ?? {})) {
        if (typeof v === 'number') {
          const cur = mergedBest[k];
          mergedBest[k] = cur === null || cur === undefined || v < cur ? v : cur;
        }
      }
      const mergedStats: GameStats = {
        bestMatchSec: mergedBest,
        quizPlayed: Math.max(gameStats.quizPlayed, incoming.gameStats?.quizPlayed ?? 0),
        totalCorrect: Math.max(
          gameStats.totalCorrect,
          incoming.gameStats?.totalCorrect ?? 0
        ),
      };

      const mergedTs = Math.max(localUpdated, incoming.updatedAt || 0, Date.now());
      suppressDirtyRef.current = true;
      setState(mergedState);
      setCustomCards(mergedCustom);
      setFolders(mergedFolders);
      setGameStats(mergedStats);
      setLastModifiedAt(mergedTs);
      try {
        localStorage.setItem(LAST_MODIFIED_KEY, String(mergedTs));
      } catch {
        // ignore
      }

      return {
        version: 1,
        updatedAt: mergedTs,
        state: mergedState,
        customCards: mergedCustom,
        folders: mergedFolders,
        gameStats: mergedStats,
      };
    },
    [customCards, folders, gameStats, lastModifiedAt, state]
  );

  const buildScriptableSyncUrl = useCallback(() => {
    const mapWidgetLvl = (l: TrackLevelFilter) =>
      l === 'CUSTOM' || l === 'LEARNED' || l.startsWith('folder:') ? 'ALL' : l;
    const q = new URLSearchParams({
      sync: '1',
      glvl: mapWidgetLvl(state.tracks.grammar.levelFilter),
      vlvl: mapWidgetLvl(state.tracks.vocab.levelFilter),
      klvl: mapWidgetLvl(state.tracks.kanji.levelFilter),
      mode: state.orderMode,
      g: String(state.tracks.grammar.index),
      v: String(state.tracks.vocab.index),
      k: String(state.tracks.kanji.index),
      gs: String(state.tracks.grammar.seed),
      vs: String(state.tracks.vocab.seed),
      ks: String(state.tracks.kanji.seed),
      today: String(state.todayCount),
    });
    return `scriptable:///run/JLPTDailyWidget?${q.toString()}`;
  }, [state]);

  return {
    state,
    customCards,
    folders,
    gameStats,
    lastModifiedAt,
    allCombined,
    pools,
    currentItems,
    initialOpenTrack,
    clearInitialOpenTrack: () => setInitialOpenTrack(null),
    advanceTrack,
    prevTrack,
    toggleLearned,
    jumpToItem,
    setTrackLevelFilter,
    toggleOrderMode,
    toggleFurigana,
    toggleTheme,
    createFolder,
    renameFolder,
    deleteFolder,
    toggleCardInFolder,
    getFoldersForCard,
    addCustomCard,
    updateCustomCard,
    deleteCustomCard,
    importBackupBundle,
    recordMatchBest,
    recordQuizResult,
    exportSyncSnapshot,
    mergeSyncSnapshot,
    buildScriptableSyncUrl,
  };
}
