export type JlptLevel = 'N5' | 'N4' | 'N3';
export type LevelFilter = 'ALL' | JlptLevel;
export type OrderMode = 'seq' | 'shuffle';
export type TrackKey = 'grammar' | 'vocab' | 'kanji';
export type ThemeMode = 'dark' | 'light';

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
}

export interface KanjiItem {
  id: string;
  level: JlptLevel;
  kanji: string;
  hanviet: string;
  on: string;
  kun: string;
  meaning: string;
}

export interface TrackProgress {
  index: number;
  learnedIds: string[];
  history: number[];
  seed: number;
}

export interface StudyState {
  levelFilter: LevelFilter;
  orderMode: OrderMode;
  showFurigana: boolean;
  theme: ThemeMode;
  todayDate: string;
  todayCount: number;
  tracks: Record<TrackKey, TrackProgress>;
}
