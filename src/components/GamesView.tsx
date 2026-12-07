import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowCounterClockwise,
  Cards,
  Check,
  Fire,
  FolderSimple,
  GameController,
  Lightning,
  Sparkle,
  SpeakerHigh,
  Timer,
  Trophy,
  X,
} from '@phosphor-icons/react';
import type {
  CardFolder,
  GameStats,
  GrammarItem,
  KanjiItem,
  TrackKey,
  VocabItem,
} from '../types';

type GameKind = 'quiz' | 'match' | 'flash3d';
type DeckScope = 'ALL' | 'N5' | 'N4' | 'N3' | 'LEARNED' | 'CUSTOM' | `folder:${string}`;

interface UnifiedCard {
  id: string;
  level: string;
  prompt: string;
  subPrompt: string;
  answer: string;
  extra: string;
  audio: string | null;
  speakText: string;
}

interface GamesViewProps {
  allCombined: {
    grammar: GrammarItem[];
    vocab: VocabItem[];
    kanji: KanjiItem[];
  };
  folders: CardFolder[];
  initialFolderId?: string | null;
  onClearInitialFolder?: () => void;
  learnedIds: Record<TrackKey, string[]>;
  gameStats: GameStats;
  onPlayAudio: (key: string, url: string | null | undefined, text: string) => void;
  onRecordMatchBest: (key: string, sec: number) => void;
  onRecordQuizResult: (correct: number) => void;
  onGoCreate: (track: TrackKey) => void;
}

function shuffleArr<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function toUnified(
  track: TrackKey,
  item: GrammarItem | VocabItem | KanjiItem
): UnifiedCard {
  if (track === 'grammar') {
    const g = item as GrammarItem;
    return {
      id: g.id,
      level: g.level,
      prompt: g.pattern,
      subPrompt: g.structure ? g.structure.split('\n')[0] : '',
      answer: g.meaning || g.usage,
      extra: g.examples[0] ? `${g.examples[0].jp} → ${g.examples[0].vi}` : '',
      audio: null,
      speakText: g.pattern.replace(/[～〜（）()\/／]/g, ' '),
    };
  }
  if (track === 'vocab') {
    const v = item as VocabItem;
    return {
      id: v.id,
      level: v.level,
      prompt: v.word,
      subPrompt: v.reading && v.reading !== v.word ? v.reading : v.pos,
      answer: v.meaning,
      extra: v.examples[0] ? `${v.examples[0].jp} — ${v.examples[0].vi}` : v.hanviet,
      audio: v.audio,
      speakText: v.reading || v.word,
    };
  }
  const k = item as KanjiItem;
  return {
    id: k.id,
    level: k.level,
    prompt: k.kanji,
    subPrompt: k.hanviet,
    answer: `${k.hanviet} · ${k.meaning}`,
    extra: [k.on ? `On: ${k.on}` : '', k.kun ? `Kun: ${k.kun}` : '']
      .filter(Boolean)
      .join(' | '),
    audio: null,
    speakText:
      k.kun.split(';')[0]?.replace(/\./g, '') || k.on.split(';')[0] || k.kanji,
  };
}

export function GamesView({
  allCombined,
  folders,
  initialFolderId,
  onClearInitialFolder,
  learnedIds,
  gameStats,
  onPlayAudio,
  onRecordMatchBest,
  onRecordQuizResult,
  onGoCreate,
}: GamesViewProps) {
  const [track, setTrack] = useState<TrackKey>('vocab');
  const [scope, setScope] = useState<DeckScope>('ALL');
  const [activeGame, setActiveGame] = useState<GameKind | null>(null);

  useEffect(() => {
    if (initialFolderId) {
      setScope(`folder:${initialFolderId}`);
      onClearInitialFolder?.();
    }
  }, [initialFolderId, onClearInitialFolder]);

  const isFolderScope = scope.startsWith('folder:');

  const deck = useMemo<UnifiedCard[]>(() => {
    if (scope.startsWith('folder:')) {
      const folderId = scope.slice(7);
      const folder = folders.find((f) => f.id === folderId);
      if (!folder) return [];
      const out: UnifiedCard[] = [];
      const gMap = new Map(allCombined.grammar.map((x) => [x.id, x]));
      const vMap = new Map(allCombined.vocab.map((x) => [x.id, x]));
      const kMap = new Map(allCombined.kanji.map((x) => [x.id, x]));
      for (const ref of folder.items) {
        if (ref.track === 'grammar' && gMap.has(ref.id)) {
          out.push(toUnified('grammar', gMap.get(ref.id)!));
        } else if (ref.track === 'vocab' && vMap.has(ref.id)) {
          out.push(toUnified('vocab', vMap.get(ref.id)!));
        } else if (ref.track === 'kanji' && kMap.has(ref.id)) {
          out.push(toUnified('kanji', kMap.get(ref.id)!));
        }
      }
      return out;
    }

    const raw: (GrammarItem | VocabItem | KanjiItem)[] = allCombined[track];
    const learnedSet = new Set(learnedIds[track]);
    let filtered: (GrammarItem | VocabItem | KanjiItem)[] = raw;
    if (scope === 'N5' || scope === 'N4' || scope === 'N3') {
      filtered = raw.filter((x) => x.level === scope);
    } else if (scope === 'CUSTOM') {
      filtered = raw.filter((x) => x.isCustom);
    } else if (scope === 'LEARNED') {
      filtered = raw.filter((x) => learnedSet.has(x.id));
    }
    return filtered.map((x) => toUnified(track, x));
  }, [allCombined, folders, learnedIds, scope, track]);

  const statsKey = isFolderScope ? scope : track;

  if (activeGame === 'quiz') {
    return (
      <QuizMode
        deck={deck}
        onExit={() => setActiveGame(null)}
        onPlayAudio={onPlayAudio}
        onFinish={onRecordQuizResult}
      />
    );
  }

  if (activeGame === 'match') {
    return (
      <MatchMode
        deck={deck}
        bestSec={gameStats.bestMatchSec[statsKey] ?? null}
        onExit={() => setActiveGame(null)}
        onWin={(sec) => onRecordMatchBest(statsKey, sec)}
      />
    );
  }

  if (activeGame === 'flash3d') {
    return (
      <Flash3DMode
        deck={deck}
        onExit={() => setActiveGame(null)}
        onPlayAudio={onPlayAudio}
      />
    );
  }

  const canQuizOrMatch = deck.length >= 4;
  const canFlash = deck.length >= 1;

  return (
    <div className="space-y-3 pb-24">
      {/* Cute Mascot Banner + Stats */}
      <div
        className="flex items-center gap-3 rounded-[22px] border p-3.5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <img
          src="./mascot.png"
          alt="Nikka Shiba mascot"
          className="h-14 w-14 shrink-0 rounded-2xl border object-cover"
          style={{ borderColor: 'var(--border-hairline)' }}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-extrabold tracking-tight">
              Phòng Game Quizlet
            </h2>
            <Sparkle size={14} weight="fill" style={{ color: 'var(--accent)' }} />
          </div>
          <p
            className="mt-0.5 text-xs"
            style={{ color: 'var(--text-secondary)' }}
          >
            Chọn bộ thẻ N5–N3 hoặc Thư mục riêng để chơi 3 mini-game!
          </p>
          <div className="mt-1.5 flex flex-wrap gap-2 text-[11px] font-bold">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5"
              style={{
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <Trophy size={11} weight="duotone" />
              Đúng {gameStats.totalCorrect} câu
            </span>
            {(gameStats.bestMatchSec[statsKey] ?? null) !== null && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono"
                style={{
                  backgroundColor: 'var(--mint-soft)',
                  color: 'var(--mint)',
                }}
              >
                <Timer size={11} weight="duotone" />
                Kỷ lục ghép: {gameStats.bestMatchSec[statsKey]!.toFixed(1)}s
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Deck Picker */}
      <div
        className="space-y-2.5 rounded-[22px] border p-3.5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold">Chọn bộ thẻ chơi</span>
          <span
            className="font-mono text-xs font-bold"
            style={{ color: 'var(--accent)' }}
          >
            {deck.length} thẻ sẵn sàng
          </span>
        </div>

        {!isFolderScope && (
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['vocab', 'Từ vựng'],
                ['grammar', 'Ngữ pháp'],
                ['kanji', 'Kanji'],
              ] as [TrackKey, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTrack(k)}
                className="rounded-full py-1.5 text-xs font-extrabold transition-all active:scale-95"
                style={{
                  backgroundColor:
                    track === k ? 'var(--accent)' : 'var(--bg-elevated)',
                  color: track === k ? '#FFFFFF' : 'var(--text-secondary)',
                }}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['ALL', 'Tất cả N5–N3'],
              ['N5', 'N5'],
              ['N4', 'N4'],
              ['N3', 'N3'],
              ['LEARNED', 'Đã học'],
              ['CUSTOM', 'Thẻ của tôi'],
            ] as [DeckScope, string][]
          ).map(([sc, lbl]) => (
            <button
              key={sc}
              type="button"
              onClick={() => setScope(sc)}
              className="rounded-full border px-2.5 py-1 text-[11px] font-bold transition-transform active:scale-95"
              style={{
                backgroundColor:
                  scope === sc ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                borderColor:
                  scope === sc ? 'var(--accent)' : 'var(--border-hairline)',
                color: scope === sc ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {lbl}
            </button>
          ))}

          {folders.map((folder) => {
            const fScope: DeckScope = `folder:${folder.id}`;
            const active = scope === fScope;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setScope(fScope)}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-transform active:scale-95"
                style={{
                  backgroundColor: active
                    ? 'var(--accent)'
                    : 'var(--bg-elevated)',
                  borderColor: active
                    ? 'var(--accent)'
                    : 'var(--border-hairline)',
                  color: active ? '#FFFFFF' : 'var(--text-secondary)',
                }}
              >
                <FolderSimple size={12} weight={active ? 'fill' : 'duotone'} />
                <span>{folder.name}</span>
                <span className="font-mono text-[10px] opacity-80">
                  ({folder.items.length})
                </span>
              </button>
            );
          })}
        </div>

        {!canQuizOrMatch && (
          <div
            className="flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <span style={{ color: 'var(--text-secondary)' }}>
              Cần ít nhất 4 thẻ để chơi Trắc nghiệm / Ghép thẻ.
            </span>
            <button
              type="button"
              onClick={() => onGoCreate(track)}
              className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              + Thêm thẻ
            </button>
          </div>
        )}
      </div>

      {/* 3 Quizlet-Style Game Cards */}
      <div className="space-y-2.5">
        <button
          type="button"
          disabled={!canQuizOrMatch}
          onClick={() => setActiveGame('quiz')}
          className="flex w-full items-center gap-3.5 rounded-[22px] border p-4 text-left transition-transform active:scale-[0.98] disabled:opacity-45"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <GameController size={26} weight="duotone" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold">Trắc nghiệm phản xạ</h3>
            <p
              className="mt-0.5 text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              10 câu hỏi 4 đáp án kiểu Quizlet Learn · Có ôn lại câu sai
            </p>
          </div>
        </button>

        <button
          type="button"
          disabled={!canQuizOrMatch}
          onClick={() => setActiveGame('match')}
          className="flex w-full items-center gap-3.5 rounded-[22px] border p-4 text-left transition-transform active:scale-[0.98] disabled:opacity-45"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--mint-soft)',
              color: 'var(--mint)',
            }}
          >
            <Lightning size={26} weight="duotone" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold">Ghép thẻ siêu tốc</h3>
            <p
              className="mt-0.5 text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              Ghép 6 cặp Nhật–Việt (12 ô) đua thời gian phá kỷ lục cá nhân
            </p>
          </div>
        </button>

        <button
          type="button"
          disabled={!canFlash}
          onClick={() => setActiveGame('flash3d')}
          className="flex w-full items-center gap-3.5 rounded-[22px] border p-4 text-left transition-transform active:scale-[0.98] disabled:opacity-45"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <Cards size={26} weight="duotone" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-extrabold">Lật thẻ 3D (Flashcards)</h3>
            <p
              className="mt-0.5 text-xs"
              style={{ color: 'var(--text-secondary)' }}
            >
              Chạm lật thẻ nổi 3D · Đánh dấu &quot;Đã thuộc&quot; hoặc &quot;Chưa nhớ&quot;
            </p>
          </div>
        </button>
      </div>
    </div>
  );
}

/* ==================== GAME 1: QUIZLET LEARN (TRẮC NGHIỆM) ==================== */
interface QuizQuestion {
  target: UnifiedCard;
  options: UnifiedCard[];
}

function buildQuizRound(cards: UnifiedCard[], count = 10): QuizQuestion[] {
  const chosen = shuffleArr(cards).slice(0, Math.min(count, cards.length));
  return chosen.map((target) => {
    const distractors = shuffleArr(
      cards.filter((c) => c.id !== target.id && c.answer !== target.answer)
    ).slice(0, 3);
    const options = shuffleArr([target, ...distractors]);
    return { target, options };
  });
}

function QuizMode({
  deck,
  onExit,
  onPlayAudio,
  onFinish,
}: {
  deck: UnifiedCard[];
  onExit: () => void;
  onPlayAudio: (key: string, url: string | null | undefined, text: string) => void;
  onFinish: (correct: number) => void;
}) {
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    buildQuizRound(deck)
  );
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCards, setWrongCards] = useState<UnifiedCard[]>([]);
  const [finished, setFinished] = useState(false);

  const q = questions[idx];

  const handleSelect = (opt: UnifiedCard) => {
    if (selectedId) return;
    setSelectedId(opt.id);
    const isCorrect = opt.id === q.target.id;
    if (isCorrect) {
      setCorrectCount((c) => c + 1);
      setStreak((s) => s + 1);
    } else {
      setStreak(0);
      setWrongCards((w) =>
        w.some((x) => x.id === q.target.id) ? w : [...w, q.target]
      );
    }
  };

  const handleNext = () => {
    if (idx + 1 >= questions.length) {
      setFinished(true);
      onFinish(correctCount);
    } else {
      setIdx((i) => i + 1);
      setSelectedId(null);
    }
  };

  const restartAll = (pool = deck) => {
    setQuestions(buildQuizRound(pool));
    setIdx(0);
    setSelectedId(null);
    setStreak(0);
    setCorrectCount(0);
    setWrongCards([]);
    setFinished(false);
  };

  if (finished) {
    return (
      <div
        className="space-y-4 rounded-[22px] border p-5 text-center"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <img
          src="./mascot.png"
          alt="Chúc mừng"
          className="mx-auto h-20 w-20 rounded-full border object-cover"
          style={{ borderColor: 'var(--accent)' }}
        />
        <div>
          <h3 className="text-lg font-extrabold">Hoàn thành vòng luyện tập!</h3>
          <p className="mt-1 text-sm font-bold" style={{ color: 'var(--accent)' }}>
            Đúng {correctCount} / {questions.length} câu
          </p>
        </div>
        <div className="flex flex-col gap-2 pt-1">
          {wrongCards.length >= 1 && (
            <button
              type="button"
              onClick={() => {
                const qs = wrongCards.map((target) => {
                  const distractors = shuffleArr(
                    deck.filter((c) => c.id !== target.id)
                  ).slice(0, 3);
                  return { target, options: shuffleArr([target, ...distractors]) };
                });
                setQuestions(qs);
                setIdx(0);
                setSelectedId(null);
                setStreak(0);
                setCorrectCount(0);
                setWrongCards([]);
                setFinished(false);
              }}
              className="rounded-full px-5 py-2.5 text-sm font-extrabold text-white"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              Ôn lại {wrongCards.length} câu sai
            </button>
          )}
          <button
            type="button"
            onClick={() => restartAll()}
            className="rounded-full border px-5 py-2.5 text-xs font-extrabold"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            Chơi vòng mới (10 câu khác)
          </button>
          <button
            type="button"
            onClick={onExit}
            className="py-1.5 text-xs font-bold"
            style={{ color: 'var(--text-secondary)' }}
          >
            Quay lại chọn game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-24">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <X size={13} weight="bold" />
          <span>Thoát</span>
        </button>

        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <Fire size={13} weight="duotone" />
            Chuỗi {streak}
          </span>
          <span className="font-mono text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
            {idx + 1}/{questions.length}
          </span>
        </div>
      </div>

      <motion.div
        key={q.target.id + idx}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-[22px] border p-5 text-center"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="mb-2 flex items-center justify-between">
          <span
            className="rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            {q.target.level}
          </span>
          <button
            type="button"
            aria-label="Nghe"
            onClick={() =>
              onPlayAudio(`quiz-${q.target.id}`, q.target.audio, q.target.speakText)
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--accent)',
            }}
          >
            <SpeakerHigh size={15} weight="duotone" />
          </button>
        </div>

        <h3 className="font-jp text-3xl font-bold tracking-tight">
          {q.target.prompt}
        </h3>
        {selectedId && q.target.subPrompt && (
          <p
            className="font-jp mt-1.5 text-sm font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            {q.target.subPrompt}
          </p>
        )}
      </motion.div>

      <div className="space-y-2">
        {q.options.map((opt) => {
          const isChosen = selectedId === opt.id;
          const isRight = opt.id === q.target.id;
          let bg = 'var(--bg-card)';
          let border = 'var(--border-hairline)';
          let txtColor = 'var(--text-primary)';

          if (selectedId) {
            if (isRight) {
              bg = 'var(--mint-soft)';
              border = 'var(--mint)';
              txtColor = 'var(--mint)';
            } else if (isChosen) {
              bg = 'var(--coral-soft)';
              border = 'var(--coral)';
              txtColor = 'var(--coral)';
            }
          }

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSelect(opt)}
              className="flex w-full items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-sm font-bold transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: bg,
                borderColor: border,
                color: txtColor,
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <span className="line-clamp-2">{opt.answer}</span>
              {selectedId && isRight && <Check size={16} weight="bold" />}
            </button>
          );
        })}
      </div>

      {selectedId && (
        <button
          type="button"
          onClick={handleNext}
          className="w-full rounded-full py-3 text-sm font-extrabold text-white transition-transform active:scale-95"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          {idx + 1 >= questions.length ? 'Xem kết quả' : 'Câu tiếp theo'}
        </button>
      )}
    </div>
  );
}

/* ==================== GAME 2: QUIZLET MATCH ==================== */
interface MatchTile {
  uid: string;
  pairId: string;
  side: 'jp' | 'vi';
  text: string;
}

function createMatchTiles(deck: UnifiedCard[]): MatchTile[] {
  const chosen = shuffleArr(deck).slice(0, Math.min(6, deck.length));
  const tiles: MatchTile[] = [];
  for (const c of chosen) {
    tiles.push({
      uid: `jp-${c.id}`,
      pairId: c.id,
      side: 'jp',
      text: c.subPrompt && c.subPrompt !== c.prompt ? `${c.prompt}\n(${c.subPrompt})` : c.prompt,
    });
    tiles.push({
      uid: `vi-${c.id}`,
      pairId: c.id,
      side: 'vi',
      text: c.answer,
    });
  }
  return shuffleArr(tiles);
}

function MatchMode({
  deck,
  bestSec,
  onExit,
  onWin,
}: {
  deck: UnifiedCard[];
  bestSec: number | null;
  onExit: () => void;
  onWin: (sec: number) => void;
}) {
  const [tiles, setTiles] = useState<MatchTile[]>(() => createMatchTiles(deck));
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<MatchTile | null>(null);
  const [wrongPair, setWrongPair] = useState<[string, string] | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [startTs, setStartTs] = useState<number>(() => Date.now());
  const [wonSec, setWonSec] = useState<number | null>(null);

  const totalPairs = tiles.length / 2;

  useEffect(() => {
    if (wonSec !== null) return;
    const id = setInterval(() => {
      setElapsedMs(Date.now() - startTs);
    }, 100);
    return () => clearInterval(id);
  }, [startTs, wonSec]);

  const handleTapTile = (tile: MatchTile) => {
    if (wonSec !== null || matchedIds.includes(tile.uid) || wrongPair) return;

    if (!selected) {
      setSelected(tile);
      return;
    }
    if (selected.uid === tile.uid) {
      setSelected(null);
      return;
    }

    if (selected.pairId === tile.pairId && selected.side !== tile.side) {
      const nextMatched = [...matchedIds, selected.uid, tile.uid];
      setMatchedIds(nextMatched);
      setSelected(null);
      if (nextMatched.length === tiles.length) {
        const finalSec = Number(((Date.now() - startTs) / 1000).toFixed(1));
        setWonSec(finalSec);
        onWin(finalSec);
      }
    } else {
      setWrongPair([selected.uid, tile.uid]);
      setTimeout(() => {
        setWrongPair(null);
        setSelected(null);
      }, 420);
    }
  };

  const restart = () => {
    setTiles(createMatchTiles(deck));
    setMatchedIds([]);
    setSelected(null);
    setWrongPair(null);
    setStartTs(Date.now());
    setElapsedMs(0);
    setWonSec(null);
  };

  if (wonSec !== null) {
    const isNewRecord = bestSec === null || wonSec <= bestSec;
    return (
      <div
        className="space-y-4 rounded-[22px] border p-5 text-center"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <img
          src="./mascot.png"
          alt="Thắng rồi"
          className="mx-auto h-20 w-20 rounded-full border object-cover"
          style={{ borderColor: 'var(--mint)' }}
        />
        <div>
          <h3 className="text-lg font-extrabold">Siêu tốc! Ghép xong hết rồi</h3>
          <p
            className="mt-1 font-mono text-2xl font-extrabold"
            style={{ color: 'var(--accent)' }}
          >
            {wonSec.toFixed(1)}s
          </p>
          {isNewRecord && (
            <span
              className="mt-1 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--mint-soft)',
                color: 'var(--mint)',
              }}
            >
              <Trophy size={13} weight="duotone" />
              Kỷ lục mới!
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={restart}
            className="rounded-full px-5 py-2.5 text-sm font-extrabold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Chơi ván mới
          </button>
          <button
            type="button"
            onClick={onExit}
            className="py-1.5 text-xs font-bold"
            style={{ color: 'var(--text-secondary)' }}
          >
            Quay lại chọn game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-24">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <X size={13} weight="bold" />
          <span>Thoát</span>
        </button>

        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-xs font-bold"
            style={{
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
          >
            <Timer size={13} weight="duotone" />
            {(elapsedMs / 1000).toFixed(1)}s
          </span>
          <span className="font-mono text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
            {matchedIds.length / 2}/{totalPairs} cặp
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {tiles.map((tile) => {
          const isMatched = matchedIds.includes(tile.uid);
          const isSelected = selected?.uid === tile.uid;
          const isWrong = wrongPair?.includes(tile.uid);

          if (isMatched) {
            return (
              <div
                key={tile.uid}
                className="flex min-h-[84px] items-center justify-center rounded-2xl border border-dashed opacity-25"
                style={{ borderColor: 'var(--mint)' }}
              >
                <Check size={18} weight="bold" style={{ color: 'var(--mint)' }} />
              </div>
            );
          }

          return (
            <motion.button
              key={tile.uid}
              type="button"
              animate={isWrong ? { x: [-4, 4, -3, 3, 0] } : { x: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => handleTapTile(tile)}
              className="flex min-h-[84px] items-center justify-center rounded-2xl border p-2 text-center transition-transform active:scale-95"
              style={{
                backgroundColor: isWrong
                  ? 'var(--coral-soft)'
                  : isSelected
                    ? 'var(--accent-soft)'
                    : 'var(--bg-card)',
                borderColor: isWrong
                  ? 'var(--coral)'
                  : isSelected
                    ? 'var(--accent)'
                    : 'var(--border-hairline)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <span
                className={`line-clamp-3 whitespace-pre-line text-xs font-bold leading-snug ${
                  tile.side === 'jp' ? 'font-jp text-[13px]' : ''
                }`}
              >
                {tile.text}
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== GAME 3: 3D SPATIAL FLASHCARDS ==================== */
function Flash3DMode({
  deck,
  onExit,
  onPlayAudio,
}: {
  deck: UnifiedCard[];
  onExit: () => void;
  onPlayAudio: (key: string, url: string | null | undefined, text: string) => void;
}) {
  const [queue, setQueue] = useState<UnifiedCard[]>(() =>
    shuffleArr(deck).slice(0, Math.min(20, deck.length))
  );
  const [flipped, setFlipped] = useState(false);
  const [mastered, setMastered] = useState(0);
  const initialTotal = useMemo(
    () => Math.min(20, deck.length),
    [deck.length]
  );

  const cur = queue[0];

  const handleMarkKnown = () => {
    setFlipped(false);
    setMastered((m) => m + 1);
    setQueue((q) => q.slice(1));
  };

  const handleReviewLater = () => {
    setFlipped(false);
    setQueue((q) => (q.length > 1 ? [...q.slice(1), q[0]] : q));
  };

  const restart = () => {
    setQueue(shuffleArr(deck).slice(0, Math.min(20, deck.length)));
    setFlipped(false);
    setMastered(0);
  };

  if (!cur) {
    return (
      <div
        className="space-y-4 rounded-[22px] border p-5 text-center"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <img
          src="./mascot.png"
          alt="Thuộc hết rồi"
          className="mx-auto h-20 w-20 rounded-full border object-cover"
          style={{ borderColor: 'var(--accent)' }}
        />
        <div>
          <h3 className="text-lg font-extrabold">Đã thuộc hết xấp thẻ!</h3>
          <p className="mt-1 text-xs" style={{ color: 'var(--text-secondary)' }}>
            Bạn vừa hoàn thành {initialTotal} thẻ lật 3D.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={restart}
            className="rounded-full px-5 py-2.5 text-sm font-extrabold text-white"
            style={{ backgroundColor: 'var(--accent)' }}
          >
            Lật bộ thẻ mới
          </button>
          <button
            type="button"
            onClick={onExit}
            className="py-1.5 text-xs font-bold"
            style={{ color: 'var(--text-secondary)' }}
          >
            Quay lại chọn game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-24">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <X size={13} weight="bold" />
          <span>Thoát</span>
        </button>
        <span className="font-mono text-xs font-bold" style={{ color: 'var(--accent)' }}>
          Đã thuộc {mastered}/{initialTotal} · Còn {queue.length}
        </span>
      </div>

      <div
        className="perspective-1000 cursor-pointer select-none"
        onClick={() => setFlipped((f) => !f)}
      >
        <motion.div
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          className="preserve-3d relative min-h-[250px] w-full"
        >
          <div
            className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-[24px] border p-5"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
              boxShadow: 'var(--shadow-float)',
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="rounded-lg px-2 py-0.5 font-mono text-xs font-bold"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                {cur.level}
              </span>
              <button
                type="button"
                aria-label="Phát âm"
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayAudio(`f3d-${cur.id}`, cur.audio, cur.speakText);
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--accent)',
                }}
              >
                <SpeakerHigh size={16} weight="duotone" />
              </button>
            </div>

            <div className="my-auto text-center">
              <h3 className="font-jp text-4xl font-bold tracking-tight">
                {cur.prompt}
              </h3>
            </div>

            <p
              className="text-center text-[11px] font-bold"
              style={{ color: 'var(--text-muted)' }}
            >
              Chạm vào thẻ để lật xem nghĩa
            </p>
          </div>

          <div
            className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-[24px] border p-5"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--accent)',
              boxShadow: 'var(--shadow-float)',
            }}
          >
            <div className="flex items-center justify-between">
              <span
                className="text-xs font-extrabold uppercase tracking-wider"
                style={{ color: 'var(--accent)' }}
              >
                Đáp án
              </span>
              {cur.subPrompt && (
                <span className="font-jp text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
                  {cur.subPrompt}
                </span>
              )}
            </div>

            <div className="my-auto space-y-2 text-center">
              <p className="text-xl font-extrabold leading-snug">{cur.answer}</p>
              {cur.extra && (
                <p
                  className="font-jp line-clamp-3 text-xs leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {cur.extra}
                </p>
              )}
            </div>

            <p
              className="text-center text-[11px] font-bold"
              style={{ color: 'var(--text-muted)' }}
            >
              Chạm để lật lại mặt trước
            </p>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleReviewLater}
          className="inline-flex items-center justify-center gap-1.5 rounded-full border py-3 text-xs font-extrabold transition-transform active:scale-95"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-strong)',
            color: 'var(--text-primary)',
          }}
        >
          <ArrowCounterClockwise size={15} weight="bold" />
          <span>Chưa nhớ</span>
        </button>

        <button
          type="button"
          onClick={handleMarkKnown}
          className="inline-flex items-center justify-center gap-1.5 rounded-full py-3 text-xs font-extrabold text-white transition-transform active:scale-95"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <Check size={15} weight="bold" />
          <span>Đã thuộc!</span>
        </button>
      </div>
    </div>
  );
}
