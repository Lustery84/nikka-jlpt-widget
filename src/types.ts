export type JlptLevel = 'N5' | 'N4' | 'N3';
export type TrackLevelFilter =
  | 'ALL'
  | JlptLevel
  | 'LEARNED'
  | 'CUSTOM'
  | `folder:${string}`;
export type OrderMode = 'seq' | 'shuffle';
export type TrackKey = 'grammar' | 'vocab' | 'kanji';
export type ThemeMode = 'light' | 'dark';
export type AppTab = 'study' | 'games' | 'create';

export interface GrammarExample {
  jp: string;
  vi: string;
}

export interface GrammarItem {
  id: string;
  level: JlptLevel;
  pattern: string;
  title: string;
  meaning: string;
  structure: string;
  usage: string;
  note: string;
  examples: GrammarExample[];
  tags: string[];
  url: string;
  isCustom?: boolean;
}

export interface VocabExample {
  jp: string;
  reading: string;
  vi: string;
  audio: string | null;
}

export interface VocabItem {
  id: string;
  level: JlptLevel;
  word: string;
  reading: string;
  pos: string;
  meaning: string;
  hanviet: string;
  audio: string | null;
  examples: VocabExample[];
  isCustom?: boolean;
}

export interface KanjiItem {
  id: string;
  level: JlptLevel;
  kanji: string;
  hanviet: string;
  on: string;
  kun: string;
  meaning: string;
  isCustom?: boolean;
}

export interface CustomCardsBundle {
  grammar: GrammarItem[];
  vocab: VocabItem[];
  kanji: KanjiItem[];
}

export interface FolderCardRef {
  track: TrackKey;
  id: string;
}

export interface CardFolder {
  id: string;
  name: string;
  createdAt: number;
  items: FolderCardRef[];
}

export interface GameStats {
  bestMatchSec: Record<string, number | null>;
  quizPlayed: number;
  totalCorrect: number;
}

export interface TrackProgress {
  levelFilter: TrackLevelFilter;
  index: number;
  learnedIds: string[];
  history: number[];
  seed: number;
}

export interface StudyState {
  orderMode: OrderMode;
  showFurigana: boolean;
  theme: ThemeMode;
  todayDate: string;
  todayCount: number;
  tracks: Record<TrackKey, TrackProgress>;
}

export interface SyncSnapshot {
  version: 1;
  updatedAt: number;
  state: StudyState;
  customCards: CustomCardsBundle;
  folders: CardFolder[];
  gameStats: GameStats;
}

export interface CloudSyncConfig {
  token: string;
  gistId: string;
  lastSyncedAt: number | null;
}
