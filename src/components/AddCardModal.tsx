import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  CaretDown,
  CaretUp,
  Check,
  DownloadSimple,
  FolderPlus,
  FolderSimple,
  GameController,
  PencilSimple,
  Plus,
  Sparkle,
  Trash,
  UploadSimple,
  X,
} from '@phosphor-icons/react';
import type {
  CardFolder,
  CustomCardsBundle,
  FolderCardRef,
  GrammarItem,
  JlptLevel,
  KanjiItem,
  TrackKey,
  VocabItem,
} from '../types';

interface AddCardViewProps {
  allCombined: {
    grammar: GrammarItem[];
    vocab: VocabItem[];
    kanji: KanjiItem[];
  };
  customCards: CustomCardsBundle;
  folders: CardFolder[];
  editingTarget: {
    track: TrackKey;
    item: GrammarItem | VocabItem | KanjiItem;
  } | null;
  initialTrack?: TrackKey;
  onClearEditing: () => void;
  onAdd: (
    track: TrackKey,
    card: Omit<GrammarItem, 'id'> | Omit<VocabItem, 'id'> | Omit<KanjiItem, 'id'>,
    folderId?: string
  ) => void;
  onUpdate: (
    track: TrackKey,
    card: GrammarItem | VocabItem | KanjiItem
  ) => void;
  onDelete: (track: TrackKey, id: string) => void;
  onImport: (bundle: {
    grammar?: GrammarItem[];
    vocab?: VocabItem[];
    kanji?: KanjiItem[];
    folders?: CardFolder[];
  }) => void;
  onCreateFolder: (name: string) => string;
  onRenameFolder: (folderId: string, name: string) => void;
  onDeleteFolder: (folderId: string) => void;
  onToggleCardInFolder: (folderId: string, ref: FolderCardRef) => void;
  onJumpToCustomBar: (track: TrackKey) => void;
  onPlayFolderGame: (folderId: string) => void;
}

const TRACK_BADGE: Record<TrackKey, string> = {
  grammar: 'NP',
  vocab: 'TV',
  kanji: 'KJ',
};

export function AddCardView({
  allCombined,
  customCards,
  folders,
  editingTarget,
  initialTrack = 'vocab',
  onClearEditing,
  onAdd,
  onUpdate,
  onDelete,
  onImport,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onToggleCardInFolder,
  onJumpToCustomBar,
  onPlayFolderGame,
}: AddCardViewProps) {
  const [subMode, setSubMode] = useState<'form' | 'list' | 'folders'>('form');
  const [track, setTrack] = useState<TrackKey>(initialTrack);
  const [level, setLevel] = useState<JlptLevel>('N5');
  const [targetFolderId, setTargetFolderId] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Folder manager states
  const [newFolderName, setNewFolderName] = useState('');
  const [expandedFolderId, setExpandedFolderId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renamingText, setRenamingText] = useState('');

  // Grammar fields
  const [gPattern, setGPattern] = useState('');
  const [gMeaning, setGMeaning] = useState('');
  const [gStructure, setGStructure] = useState('');
  const [gUsage, setGUsage] = useState('');
  const [gExJp, setGExJp] = useState('');
  const [gExVi, setGExVi] = useState('');

  // Vocab fields
  const [vWord, setVWord] = useState('');
  const [vReading, setVReading] = useState('');
  const [vPos, setVPos] = useState('Danh từ');
  const [vHanviet, setVHanviet] = useState('');
  const [vMeaning, setVMeaning] = useState('');
  const [vExJp, setVExJp] = useState('');
  const [vExVi, setVExVi] = useState('');

  // Kanji fields
  const [kChar, setKChar] = useState('');
  const [kHanviet, setKHanviet] = useState('');
  const [kOn, setKOn] = useState('');
  const [kKun, setKKun] = useState('');
  const [kMeaning, setKMeaning] = useState('');

  const itemLookup = useMemo(() => {
    const map = new Map<
      string,
      { level: string; primary: string; secondary: string }
    >();
    for (const g of allCombined.grammar) {
      map.set(`grammar:${g.id}`, {
        level: g.level,
        primary: g.pattern,
        secondary: g.meaning,
      });
    }
    for (const v of allCombined.vocab) {
      map.set(`vocab:${v.id}`, {
        level: v.level,
        primary: v.reading && v.reading !== v.word ? `${v.word} (${v.reading})` : v.word,
        secondary: v.meaning,
      });
    }
    for (const k of allCombined.kanji) {
      map.set(`kanji:${k.id}`, {
        level: k.level,
        primary: `${k.kanji} · ${k.hanviet}`,
        secondary: k.meaning,
      });
    }
    return map;
  }, [allCombined]);

  const resetFields = () => {
    setGPattern('');
    setGMeaning('');
    setGStructure('');
    setGUsage('');
    setGExJp('');
    setGExVi('');
    setVWord('');
    setVReading('');
    setVPos('Danh từ');
    setVHanviet('');
    setVMeaning('');
    setVExJp('');
    setVExVi('');
    setKChar('');
    setKHanviet('');
    setKOn('');
    setKKun('');
    setKMeaning('');
    setErrorMsg(null);
  };

  useEffect(() => {
    if (!editingTarget) return;
    setSubMode('form');
    setTrack(editingTarget.track);
    setLevel(editingTarget.item.level);
    setErrorMsg(null);

    if (editingTarget.track === 'grammar') {
      const it = editingTarget.item as GrammarItem;
      setGPattern(it.pattern);
      setGMeaning(it.meaning);
      setGStructure(it.structure);
      setGUsage(it.usage);
      setGExJp(it.examples[0]?.jp ?? '');
      setGExVi(it.examples[0]?.vi ?? '');
    } else if (editingTarget.track === 'vocab') {
      const it = editingTarget.item as VocabItem;
      setVWord(it.word);
      setVReading(it.reading);
      setVPos(it.pos || 'Danh từ');
      setVHanviet(it.hanviet);
      setVMeaning(it.meaning);
      setVExJp(it.examples[0]?.jp ?? '');
      setVExVi(it.examples[0]?.vi ?? '');
    } else {
      const it = editingTarget.item as KanjiItem;
      setKChar(it.kanji);
      setKHanviet(it.hanviet);
      setKOn(it.on);
      setKKun(it.kun);
      setKMeaning(it.meaning);
    }
  }, [editingTarget]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (track === 'grammar') {
      if (!gPattern.trim() || !gMeaning.trim()) {
        setErrorMsg('Vui lòng nhập mẫu ngữ pháp và nghĩa tiếng Việt.');
        return;
      }
      const payload: Omit<GrammarItem, 'id'> = {
        level,
        pattern: gPattern.trim(),
        title: gPattern.trim(),
        meaning: gMeaning.trim(),
        structure: gStructure.trim(),
        usage: gUsage.trim(),
        note: '',
        examples: gExJp.trim()
          ? [{ jp: gExJp.trim(), vi: gExVi.trim() }]
          : [],
        tags: ['Tự tạo'],
        url: '',
        isCustom: true,
      };
      if (editingTarget && editingTarget.track === 'grammar') {
        onUpdate('grammar', { ...payload, id: editingTarget.item.id });
        onClearEditing();
        showToast('Đã cập nhật thẻ ngữ pháp!');
      } else {
        onAdd('grammar', payload, targetFolderId || undefined);
        showToast('Đã thêm thẻ ngữ pháp mới!');
      }
      resetFields();
      return;
    }

    if (track === 'vocab') {
      if (!vWord.trim() || !vMeaning.trim()) {
        setErrorMsg('Vui lòng nhập từ tiếng Nhật và nghĩa tiếng Việt.');
        return;
      }
      const payload: Omit<VocabItem, 'id'> = {
        level,
        word: vWord.trim(),
        reading: vReading.trim() || vWord.trim(),
        pos: vPos.trim(),
        meaning: vMeaning.trim(),
        hanviet: vHanviet.trim().toUpperCase(),
        audio: null,
        examples: vExJp.trim()
          ? [
              {
                jp: vExJp.trim(),
                reading: '',
                vi: vExVi.trim(),
                audio: null,
              },
            ]
          : [],
        isCustom: true,
      };
      if (editingTarget && editingTarget.track === 'vocab') {
        onUpdate('vocab', { ...payload, id: editingTarget.item.id });
        onClearEditing();
        showToast('Đã cập nhật thẻ từ vựng!');
      } else {
        onAdd('vocab', payload, targetFolderId || undefined);
        showToast('Đã thêm thẻ từ vựng mới!');
      }
      resetFields();
      return;
    }

    if (!kChar.trim() || !kHanviet.trim() || !kMeaning.trim()) {
      setErrorMsg('Vui lòng nhập chữ Hán, âm Hán Việt và nghĩa.');
      return;
    }
    const payload: Omit<KanjiItem, 'id'> = {
      level,
      kanji: kChar.trim(),
      hanviet: kHanviet.trim().toUpperCase(),
      on: kOn.trim(),
      kun: kKun.trim(),
      meaning: kMeaning.trim(),
      isCustom: true,
    };
    if (editingTarget && editingTarget.track === 'kanji') {
      onUpdate('kanji', { ...payload, id: editingTarget.item.id });
      onClearEditing();
      showToast('Đã cập nhật thẻ Kanji!');
    } else {
      onAdd('kanji', payload, targetFolderId || undefined);
      showToast('Đã thêm thẻ Kanji mới!');
    }
    resetFields();
  };

  const handleExport = () => {
    const blob = new Blob(
      [JSON.stringify({ ...customCards, folders }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nikka-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        onImport(parsed);
        showToast('Đã nhập dữ liệu từ file JSON!');
      } catch {
        setErrorMsg('File JSON không hợp lệ.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateFolderSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    const id = onCreateFolder(newFolderName.trim());
    setNewFolderName('');
    if (id) setExpandedFolderId(id);
  };

  const totalCustom =
    customCards.grammar.length +
    customCards.vocab.length +
    customCards.kanji.length;

  const listItems =
    track === 'grammar'
      ? customCards.grammar.map((g) => ({
          id: g.id,
          level: g.level,
          primary: g.pattern,
          secondary: g.meaning,
          raw: g,
        }))
      : track === 'vocab'
        ? customCards.vocab.map((v) => ({
            id: v.id,
            level: v.level,
            primary: v.reading && v.reading !== v.word ? `${v.word} (${v.reading})` : v.word,
            secondary: v.meaning,
            raw: v,
          }))
        : customCards.kanji.map((k) => ({
            id: k.id,
            level: k.level,
            primary: `${k.kanji} · ${k.hanviet}`,
            secondary: k.meaning,
            raw: k,
          }));

  const inputStyle = {
    backgroundColor: 'var(--bg-elevated)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-primary)',
  };

  return (
    <div className="space-y-3 pb-24">
      {/* Top 3-Tab Switcher: Thêm thẻ | Kho của tôi | Thư mục */}
      <div
        className="rounded-[22px] border p-1.5"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={() => setSubMode('form')}
            className="rounded-full py-2 text-xs font-extrabold transition-colors"
            style={{
              backgroundColor:
                subMode === 'form' ? 'var(--accent)' : 'transparent',
              color: subMode === 'form' ? '#FFFFFF' : 'var(--text-secondary)',
            }}
          >
            {editingTarget ? 'Sửa thẻ' : 'Thêm thẻ'}
          </button>
          <button
            type="button"
            onClick={() => setSubMode('list')}
            className="rounded-full py-2 text-xs font-extrabold transition-colors"
            style={{
              backgroundColor:
                subMode === 'list' ? 'var(--accent)' : 'transparent',
              color: subMode === 'list' ? '#FFFFFF' : 'var(--text-secondary)',
            }}
          >
            Kho của tôi ({totalCustom})
          </button>
          <button
            type="button"
            onClick={() => setSubMode('folders')}
            className="rounded-full py-2 text-xs font-extrabold transition-colors"
            style={{
              backgroundColor:
                subMode === 'folders' ? 'var(--accent)' : 'transparent',
              color: subMode === 'folders' ? '#FFFFFF' : 'var(--text-secondary)',
            }}
          >
            Thư mục ({folders.length})
          </button>
        </div>
      </div>

      {/* Track Selector (only shown in Form and My List) */}
      {subMode !== 'folders' && (
        <div
          className="grid grid-cols-3 gap-1.5 rounded-full border p-1"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          {(
            [
              ['vocab', `Từ vựng (${customCards.vocab.length})`],
              ['grammar', `Ngữ pháp (${customCards.grammar.length})`],
              ['kanji', `Kanji (${customCards.kanji.length})`],
            ] as [TrackKey, string][]
          ).map(([k, lbl]) => {
            const active = track === k;
            return (
              <button
                key={k}
                type="button"
                disabled={!!editingTarget}
                onClick={() => {
                  setTrack(k);
                  setErrorMsg(null);
                }}
                className="rounded-full px-2 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-70"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                  color: active ? '#FFFFFF' : 'var(--text-secondary)',
                }}
              >
                {lbl}
              </button>
            );
          })}
        </div>
      )}

      {toast && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold"
          style={{
            backgroundColor: 'var(--mint-soft)',
            borderColor: 'var(--mint)',
            color: 'var(--mint)',
          }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Check size={14} weight="bold" />
            {toast}
          </span>
          <button
            type="button"
            onClick={() => onJumpToCustomBar(track)}
            className="rounded-full px-2.5 py-1 text-[11px] font-extrabold text-white"
            style={{ backgroundColor: 'var(--mint)' }}
          >
            Xem ở thanh học
          </button>
        </motion.div>
      )}

      {/* SUB-TAB 1: CREATE / EDIT FORM */}
      {subMode === 'form' && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3.5 rounded-[22px] border p-4"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-extrabold">
                Cấp độ thẻ
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['N5', 'N4', 'N3'] as JlptLevel[]).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => setLevel(lv)}
                    className="rounded-full border py-1.5 font-mono text-xs font-bold transition-transform active:scale-95"
                    style={{
                      backgroundColor:
                        level === lv ? 'var(--accent)' : 'var(--bg-elevated)',
                      borderColor:
                        level === lv ? 'var(--accent)' : 'var(--border-hairline)',
                      color: level === lv ? '#FFFFFF' : 'var(--text-primary)',
                    }}
                  >
                    {lv}
                  </button>
                ))}
              </div>
            </div>

            {!editingTarget && folders.length > 0 && (
              <div>
                <label className="mb-1.5 block text-xs font-extrabold">
                  Lưu thêm vào thư mục (tuỳ chọn)
                </label>
                <select
                  value={targetFolderId}
                  onChange={(e) => setTargetFolderId(e.target.value)}
                  className="w-full rounded-full border px-3 py-1.5 text-xs font-bold outline-none"
                  style={inputStyle}
                >
                  <option value="">Không chọn thư mục</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.items.length})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {track === 'vocab' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Từ tiếng Nhật *
                  </label>
                  <input
                    type="text"
                    value={vWord}
                    onChange={(e) => setVWord(e.target.value)}
                    placeholder="VD: 桜 / ねこ"
                    className="font-jp w-full rounded-xl border px-3 py-2 text-sm outline-none"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Cách đọc (Kana)
                  </label>
                  <input
                    type="text"
                    value={vReading}
                    onChange={(e) => setVReading(e.target.value)}
                    placeholder="VD: さくら"
                    className="font-jp w-full rounded-xl border px-3 py-2 text-sm outline-none"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Từ loại
                  </label>
                  <input
                    type="text"
                    value={vPos}
                    onChange={(e) => setVPos(e.target.value)}
                    placeholder="Danh từ / Động từ"
                    className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Âm Hán Việt
                  </label>
                  <input
                    type="text"
                    value={vHanviet}
                    onChange={(e) => setVHanviet(e.target.value)}
                    placeholder="VD: ANH"
                    className="w-full rounded-xl border px-3 py-2 text-sm uppercase outline-none"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold">
                  Nghĩa tiếng Việt *
                </label>
                <input
                  type="text"
                  value={vMeaning}
                  onChange={(e) => setVMeaning(e.target.value)}
                  placeholder="VD: hoa anh đào"
                  className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Ví dụ tiếng Nhật
                  </label>
                  <input
                    type="text"
                    value={vExJp}
                    onChange={(e) => setVExJp(e.target.value)}
                    placeholder="桜がきれいです。"
                    className="font-jp w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Dịch ví dụ
                  </label>
                  <input
                    type="text"
                    value={vExVi}
                    onChange={(e) => setVExVi(e.target.value)}
                    placeholder="Hoa anh đào thật đẹp."
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={inputStyle}
                  />
                </div>
              </div>
            </>
          )}

          {track === 'grammar' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-extrabold">
                  Mẫu ngữ pháp *
                </label>
                <input
                  type="text"
                  value={gPattern}
                  onChange={(e) => setGPattern(e.target.value)}
                  placeholder="VD: ～てみる"
                  className="font-jp w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold">
                  Ý nghĩa tiếng Việt *
                </label>
                <input
                  type="text"
                  value={gMeaning}
                  onChange={(e) => setGMeaning(e.target.value)}
                  placeholder="VD: Thử làm gì đó..."
                  className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold">
                  Cấu trúc kết hợp
                </label>
                <input
                  type="text"
                  value={gStructure}
                  onChange={(e) => setGStructure(e.target.value)}
                  placeholder="VD: Vて + みる"
                  className="font-jp w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={inputStyle}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold">
                  Cách dùng chi tiết
                </label>
                <textarea
                  rows={2}
                  value={gUsage}
                  onChange={(e) => setGUsage(e.target.value)}
                  placeholder="Ghi chú cách sử dụng hoặc phân biệt..."
                  className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  style={inputStyle}
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Ví dụ tiếng Nhật
                  </label>
                  <input
                    type="text"
                    value={gExJp}
                    onChange={(e) => setGExJp(e.target.value)}
                    placeholder="食べてみます。"
                    className="font-jp w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Dịch ví dụ
                  </label>
                  <input
                    type="text"
                    value={gExVi}
                    onChange={(e) => setGExVi(e.target.value)}
                    placeholder="Tôi ăn thử xem sao."
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={inputStyle}
                  />
                </div>
              </div>
            </>
          )}

          {track === 'kanji' && (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Chữ Hán (Kanji) *
                  </label>
                  <input
                    type="text"
                    value={kChar}
                    onChange={(e) => setKChar(e.target.value)}
                    placeholder="VD: 桜"
                    className="font-jp w-full rounded-xl border px-3 py-2 text-lg font-bold outline-none"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Âm Hán Việt *
                  </label>
                  <input
                    type="text"
                    value={kHanviet}
                    onChange={(e) => setKHanviet(e.target.value)}
                    placeholder="VD: ANH"
                    className="w-full rounded-xl border px-3 py-2 text-sm uppercase outline-none"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Âm Onyomi
                  </label>
                  <input
                    type="text"
                    value={kOn}
                    onChange={(e) => setKOn(e.target.value)}
                    placeholder="VD: オウ"
                    className="font-jp w-full rounded-xl border px-3 py-2 text-sm outline-none"
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-extrabold">
                    Âm Kunyomi
                  </label>
                  <input
                    type="text"
                    value={kKun}
                    onChange={(e) => setKKun(e.target.value)}
                    placeholder="VD: さくら"
                    className="font-jp w-full rounded-xl border px-3 py-2 text-sm outline-none"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-extrabold">
                  Nghĩa tiếng Việt *
                </label>
                <input
                  type="text"
                  value={kMeaning}
                  onChange={(e) => setKMeaning(e.target.value)}
                  placeholder="VD: hoa anh đào"
                  className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                  style={inputStyle}
                />
              </div>
            </>
          )}

          {errorMsg && (
            <p className="text-xs font-bold" style={{ color: 'var(--coral)' }}>
              {errorMsg}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            {editingTarget && (
              <button
                type="button"
                onClick={() => {
                  onClearEditing();
                  resetFields();
                }}
                className="rounded-full border px-4 py-2.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                Hủy sửa
              </button>
            )}
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-sm font-extrabold text-white transition-transform active:scale-95"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus size={16} weight="bold" />
              <span>
                {editingTarget ? 'Lưu thay đổi' : 'Lưu vào kho thẻ của tôi'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* SUB-TAB 2: MY CUSTOM CARDS LIST */}
      {subMode === 'list' && (
        <div
          className="space-y-3 rounded-[22px] border p-4"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-card)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold">
              Danh sách thẻ tự tạo ({listItems.length})
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExport}
                disabled={totalCustom === 0 && folders.length === 0}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <DownloadSimple size={13} weight="bold" />
                <span>Xuất</span>
              </button>
              <label
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <UploadSimple size={13} weight="bold" />
                <span>Nhập</span>
                <input
                  type="file"
                  accept="application/json"
                  onChange={handleImportFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {listItems.length === 0 ? (
            <div
              className="rounded-2xl border py-8 text-center"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <Sparkle
                size={24}
                weight="duotone"
                className="mx-auto mb-2"
                style={{ color: 'var(--accent)' }}
              />
              <p className="text-xs font-bold">Chưa có thẻ nào trong mục này</p>
              <p
                className="mt-0.5 text-[11px]"
                style={{ color: 'var(--text-secondary)' }}
              >
                Chuyển sang tab &quot;Thêm thẻ&quot; để tự tạo thẻ học riêng!
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {listItems.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="rounded-lg px-1.5 py-0.5 font-mono text-[10px] font-bold"
                        style={{
                          backgroundColor: 'var(--accent-soft)',
                          color: 'var(--accent)',
                        }}
                      >
                        {it.level}
                      </span>
                      <span className="font-jp truncate text-sm font-bold">
                        {it.primary}
                      </span>
                    </div>
                    <p
                      className="mt-0.5 truncate text-xs"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {it.secondary}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Sửa"
                      onClick={() => {
                        setSubMode('form');
                        setLevel(it.raw.level);
                        if (track === 'grammar') {
                          const g = it.raw as GrammarItem;
                          setGPattern(g.pattern);
                          setGMeaning(g.meaning);
                          setGStructure(g.structure);
                          setGUsage(g.usage);
                          setGExJp(g.examples[0]?.jp ?? '');
                          setGExVi(g.examples[0]?.vi ?? '');
                        } else if (track === 'vocab') {
                          const v = it.raw as VocabItem;
                          setVWord(v.word);
                          setVReading(v.reading);
                          setVPos(v.pos);
                          setVHanviet(v.hanviet);
                          setVMeaning(v.meaning);
                          setVExJp(v.examples[0]?.jp ?? '');
                          setVExVi(v.examples[0]?.vi ?? '');
                        } else {
                          const k = it.raw as KanjiItem;
                          setKChar(k.kanji);
                          setKHanviet(k.hanviet);
                          setKOn(k.on);
                          setKKun(k.kun);
                          setKMeaning(k.meaning);
                        }
                      }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border"
                      style={{
                        backgroundColor: 'var(--bg-card)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--accent)',
                      }}
                    >
                      <PencilSimple size={14} weight="bold" />
                    </button>
                    <button
                      type="button"
                      aria-label="Xóa"
                      onClick={() => onDelete(track, it.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border"
                      style={{
                        backgroundColor: 'var(--coral-soft)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--coral)',
                      }}
                    >
                      <Trash size={14} weight="bold" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: FOLDERS MANAGER */}
      {subMode === 'folders' && (
        <div className="space-y-3">
          {/* Create Folder Card */}
          <form
            onSubmit={handleCreateFolderSubmit}
            className="flex items-center gap-2 rounded-[22px] border p-3"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-hairline)',
              boxShadow: 'var(--shadow-card)',
            }}
          >
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Tên thư mục mới (VD: Khó nhớ, Đi làm)..."
              className="flex-1 rounded-full border px-3.5 py-2 text-xs font-semibold outline-none"
              style={inputStyle}
            />
            <button
              type="submit"
              disabled={!newFolderName.trim()}
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-4 py-2 text-xs font-extrabold text-white transition-transform active:scale-95 disabled:opacity-45"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <FolderPlus size={14} weight="bold" />
              <span>Tạo</span>
            </button>
          </form>

          {folders.length === 0 ? (
            <div
              className="rounded-[22px] border py-10 text-center"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-hairline)',
                boxShadow: 'var(--shadow-card)',
              }}
            >
              <FolderSimple
                size={28}
                weight="duotone"
                className="mx-auto mb-2"
                style={{ color: 'var(--accent)' }}
              />
              <p className="text-xs font-extrabold">Chưa có thư mục nào</p>
              <p
                className="mt-1 px-6 text-[11px]"
                style={{ color: 'var(--text-secondary)' }}
              >
                Tạo thư mục ở trên hoặc bấm dấu <strong>+</strong> ngay trên mỗi thẻ để gom bài cần ôn!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {folders.map((folder) => {
                const isExpanded = expandedFolderId === folder.id;
                const isRenaming = renamingId === folder.id;
                return (
                  <div
                    key={folder.id}
                    className="overflow-hidden rounded-[22px] border"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: 'var(--border-hairline)',
                      boxShadow: 'var(--shadow-card)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 px-4 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedFolderId(isExpanded ? null : folder.id)
                        }
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <FolderSimple
                          size={20}
                          weight="duotone"
                          style={{ color: 'var(--accent)' }}
                        />
                        <div className="min-w-0 flex-1">
                          {isRenaming ? (
                            <input
                              type="text"
                              value={renamingText}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => setRenamingText(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  onRenameFolder(folder.id, renamingText);
                                  setRenamingId(null);
                                }
                              }}
                              className="w-full rounded-lg border px-2 py-0.5 text-xs font-bold outline-none"
                              style={inputStyle}
                            />
                          ) : (
                            <p className="truncate text-sm font-extrabold">
                              {folder.name}
                            </p>
                          )}
                          <p
                            className="font-mono text-[10.5px] font-semibold"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {folder.items.length} thẻ đã lưu
                          </p>
                        </div>
                        {isExpanded ? (
                          <CaretUp size={14} weight="bold" />
                        ) : (
                          <CaretDown size={14} weight="bold" />
                        )}
                      </button>

                      <div className="flex items-center gap-1">
                        {isRenaming ? (
                          <button
                            type="button"
                            onClick={() => {
                              onRenameFolder(folder.id, renamingText);
                              setRenamingId(null);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white"
                            style={{ backgroundColor: 'var(--mint)' }}
                          >
                            <Check size={14} weight="bold" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label="Đổi tên"
                            onClick={() => {
                              setRenamingId(folder.id);
                              setRenamingText(folder.name);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full border"
                            style={{
                              backgroundColor: 'var(--bg-elevated)',
                              borderColor: 'var(--border-hairline)',
                              color: 'var(--accent)',
                            }}
                          >
                            <PencilSimple size={14} weight="bold" />
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label="Xóa thư mục"
                          onClick={() => onDeleteFolder(folder.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border"
                          style={{
                            backgroundColor: 'var(--coral-soft)',
                            borderColor: 'var(--border-hairline)',
                            color: 'var(--coral)',
                          }}
                        >
                          <Trash size={14} weight="bold" />
                        </button>
                      </div>
                    </div>

                    {isExpanded && (
                      <div
                        className="space-y-2 border-t px-4 py-3"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-hairline)',
                        }}
                      >
                        {folder.items.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onPlayFolderGame(folder.id)}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-xs font-extrabold text-white transition-transform active:scale-95"
                            style={{ backgroundColor: 'var(--accent)' }}
                          >
                            <GameController size={15} weight="duotone" />
                            <span>Chơi Game Quizlet với thư mục này</span>
                          </button>
                        )}

                        {folder.items.length === 0 ? (
                          <p
                            className="py-2 text-center text-xs"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            Thư mục trống. Bấm dấu <strong>+</strong> ở bất kỳ thẻ nào để thêm vào đây!
                          </p>
                        ) : (
                          <div className="space-y-1.5">
                            {folder.items.map((ref) => {
                              const info = itemLookup.get(`${ref.track}:${ref.id}`);
                              if (!info) return null;
                              return (
                                <div
                                  key={`${ref.track}-${ref.id}`}
                                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                                  style={{
                                    backgroundColor: 'var(--bg-card)',
                                    borderColor: 'var(--border-hairline)',
                                  }}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className="rounded-md px-1.5 py-0.5 font-mono text-[9.5px] font-bold"
                                        style={{
                                          backgroundColor: 'var(--accent-soft)',
                                          color: 'var(--accent)',
                                        }}
                                      >
                                        {TRACK_BADGE[ref.track]}·{info.level}
                                      </span>
                                      <span className="font-jp truncate text-xs font-bold">
                                        {info.primary}
                                      </span>
                                    </div>
                                    <p
                                      className="mt-0.5 truncate text-[11px]"
                                      style={{ color: 'var(--text-secondary)' }}
                                    >
                                      {info.secondary}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    aria-label="Gỡ khỏi thư mục"
                                    onClick={() =>
                                      onToggleCardInFolder(folder.id, ref)
                                    }
                                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border"
                                    style={{
                                      backgroundColor: 'var(--bg-elevated)',
                                      borderColor: 'var(--border-hairline)',
                                      color: 'var(--text-secondary)',
                                    }}
                                  >
                                    <X size={11} weight="bold" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
