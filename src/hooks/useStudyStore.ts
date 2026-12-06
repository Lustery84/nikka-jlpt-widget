import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  GrammarItem,
  KanjiItem,
  LevelFilter,
  OrderMode,
  StudyState,
  TrackKey,
  VocabItem,
} from '../types';

const STORAGE_KEY = 'nikka_jlpt_state_v1';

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
  levelFilter: 'ALL',
  orderMode: 'seq',
  showFurigana: true,
  theme: 'dark',
  todayDate: getLocalToday(),
  todayCount: 0,
  tracks: {
    grammar: { index: 0, learnedIds: [], history: [], seed: 104729 },
    vocab: { index: 0, learnedIds: [], history: [], seed: 224737 },
    kanji: { index: 0, learnedIds: [], history: [], seed: 350377 },
  },
};

function loadInitialState(): StudyState {
  const today = getLocalToday();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    const merged: StudyState = {
      levelFilter: parsed.levelFilter ?? 'ALL',
      orderMode: parsed.orderMode ?? 'seq',
      showFurigana: parsed.showFurigana ?? true,
      theme: parsed.theme ?? 'dark',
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
    return merged;
  } catch {
    return DEFAULT_STATE;
  }
}

export interface DatasetBundle {
  grammar: GrammarItem[];
  vocab: VocabItem[];
  kanji: KanjiItem[];
}

export function useStudyStore(data: DatasetBundle | null) {
  const [state, setState] = useState<StudyState>(loadInitialState);
  const [initialOpenTrack, setInitialOpenTrack] = useState<TrackKey | null>(null);
  const [urlSynced, setUrlSynced] = useState(false);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota issues
    }
  }, [state]);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'light') {
      root.classList.add('light');
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', '#F5F6F8');
    } else {
      root.classList.remove('light');
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', '#0B0D10');
    }
  }, [state.theme]);

  // Build filtered pools
  const pools = useMemo(() => {
    if (!data) {
      return {
        grammar: [] as GrammarItem[],
        vocab: [] as VocabItem[],
        kanji: [] as KanjiItem[],
      };
    }
    const filterFn = <T extends { level: string }>(arr: T[]) =>
      state.levelFilter === 'ALL'
        ? arr
        : arr.filter((x) => x.level === state.levelFilter);

    return {
      grammar: filterFn(data.grammar),
      vocab: filterFn(data.vocab),
      kanji: filterFn(data.kanji),
    };
  }, [data, state.levelFilter]);

  // Build ordered index permutations for each track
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

  // Apply incoming URL sync params from Scriptable widget once data is loaded
  useEffect(() => {
    if (!data || urlSynced) return;
    setUrlSynced(true);

    const params = new URLSearchParams(window.location.search);
    const openParam = params.get('open') as TrackKey | null;
    const lvlParam = params.get('lvl') as LevelFilter | null;
    const modeParam = params.get('mode') as OrderMode | null;
    const gParam = params.get('g');
    const vParam = params.get('v');
    const kParam = params.get('k');
    const gsParam = params.get('gs');
    const vsParam = params.get('vs');
    const ksParam = params.get('ks');

    const hasIncoming =
      openParam || lvlParam || modeParam || gParam || vParam || kParam;
    if (!hasIncoming) return;

    setState((prev) => {
      const next = { ...prev, tracks: { ...prev.tracks } };
      if (lvlParam && ['ALL', 'N5', 'N4', 'N3'].includes(lvlParam)) {
        next.levelFilter = lvlParam;
      }
      if (modeParam && ['seq', 'shuffle'].includes(modeParam)) {
        next.orderMode = modeParam;
      }
      if (gParam !== null && !Number.isNaN(Number(gParam))) {
        next.tracks.grammar = {
          ...next.tracks.grammar,
          index: Math.max(0, Number(gParam)),
          seed:
            gsParam && !Number.isNaN(Number(gsParam))
              ? Number(gsParam)
              : next.tracks.grammar.seed,
        };
      }
      if (vParam !== null && !Number.isNaN(Number(vParam))) {
        next.tracks.vocab = {
          ...next.tracks.vocab,
          index: Math.max(0, Number(vParam)),
          seed:
            vsParam && !Number.isNaN(Number(vsParam))
              ? Number(vsParam)
              : next.tracks.vocab.seed,
        };
      }
      if (kParam !== null && !Number.isNaN(Number(kParam))) {
        next.tracks.kanji = {
          ...next.tracks.kanji,
          index: Math.max(0, Number(kParam)),
          seed:
            ksParam && !Number.isNaN(Number(ksParam))
              ? Number(ksParam)
              : next.tracks.kanji.seed,
        };
      }
      return next;
    });

    if (openParam && ['grammar', 'vocab', 'kanji'].includes(openParam)) {
      setInitialOpenTrack(openParam);
    }

    // Clean query string without reloading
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
        const nextLearned =
          curItem && !tState.learnedIds.includes(curItem.id)
            ? [...tState.learnedIds, curItem.id]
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

  const jumpToItem = useCallback(
    (track: TrackKey, itemId: string) => {
      const pool = pools[track];
      const rawPoolIdx = pool.findIndex((x) => x.id === itemId);
      if (rawPoolIdx === -1) return;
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
    },
    [orders, pools]
  );

  const setLevelFilter = useCallback((lvl: LevelFilter) => {
    setState((prev) => ({
      ...prev,
      levelFilter: lvl,
      tracks: {
        grammar: { ...prev.tracks.grammar, index: 0, history: [] },
        vocab: { ...prev.tracks.vocab, index: 0, history: [] },
        kanji: { ...prev.tracks.kanji, index: 0, history: [] },
      },
    }));
  }, []);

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

  const reshuffleAll = useCallback(() => {
    setState((prev) => ({
      ...prev,
      orderMode: 'shuffle',
      tracks: {
        grammar: {
          ...prev.tracks.grammar,
          index: 0,
          history: [],
          seed: Math.floor(Math.random() * 900000) + 100000,
        },
        vocab: {
          ...prev.tracks.vocab,
          index: 0,
          history: [],
          seed: Math.floor(Math.random() * 900000) + 100000,
        },
        kanji: {
          ...prev.tracks.kanji,
          index: 0,
          history: [],
          seed: Math.floor(Math.random() * 900000) + 100000,
        },
      },
    }));
  }, []);

  const toggleFurigana = useCallback(() => {
    setState((prev) => ({ ...prev, showFurigana: !prev.showFurigana }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const resetProgress = useCallback(() => {
    setState((prev) => ({
      ...DEFAULT_STATE,
      theme: prev.theme,
      todayDate: getLocalToday(),
    }));
  }, []);

  const buildScriptableSyncUrl = useCallback(() => {
    const q = new URLSearchParams({
      sync: '1',
      lvl: state.levelFilter,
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
    pools,
    currentItems,
    initialOpenTrack,
    clearInitialOpenTrack: () => setInitialOpenTrack(null),
    advanceTrack,
    prevTrack,
    jumpToItem,
    setLevelFilter,
    toggleOrderMode,
    reshuffleAll,
    toggleFurigana,
    toggleTheme,
    resetProgress,
    buildScriptableSyncUrl,
  };
}
