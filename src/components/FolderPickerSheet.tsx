import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  FolderPlus,
  FolderSimple,
  Plus,
  X,
} from '@phosphor-icons/react';
import type { CardFolder, FolderCardRef, TrackKey } from '../types';

export interface FolderPickerTarget {
  ref: FolderCardRef;
  label: string;
  primary: string;
  secondary: string;
}

interface FolderPickerSheetProps {
  target: FolderPickerTarget | null;
  folders: CardFolder[];
  onClose: () => void;
  onToggleCard: (folderId: string, ref: FolderCardRef) => void;
  onCreateFolder: (name: string, initialCard?: FolderCardRef) => string;
}

const TRACK_NAME: Record<TrackKey, string> = {
  grammar: 'Ngữ pháp',
  vocab: 'Từ vựng',
  kanji: 'Kanji',
};

export function FolderPickerSheet({
  target,
  folders,
  onClose,
  onToggleCard,
  onCreateFolder,
}: FolderPickerSheetProps) {
  const [newName, setNewName] = useState('');

  const handleCreateAndAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || !newName.trim()) return;
    onCreateFolder(newName.trim(), target.ref);
    setNewName('');
  };

  return (
    <AnimatePresence>
      {target && (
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
            className="relative z-10 flex max-h-[82dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-[26px] border sm:rounded-[26px]"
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
                <FolderPlus
                  size={18}
                  weight="duotone"
                  style={{ color: 'var(--accent)' }}
                />
                <h2 className="text-sm font-extrabold tracking-tight">
                  Lưu thẻ vào thư mục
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

            {/* Target Card Preview */}
            <div className="border-b px-5 py-3" style={{ borderColor: 'var(--border-hairline)' }}>
              <div
                className="rounded-2xl border px-3.5 py-2.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="rounded-lg px-1.5 py-0.5 text-[10px] font-extrabold"
                    style={{
                      backgroundColor: 'var(--accent-soft)',
                      color: 'var(--accent)',
                    }}
                  >
                    {TRACK_NAME[target.ref.track]}
                  </span>
                  <span className="font-jp truncate text-sm font-bold">
                    {target.primary}
                  </span>
                </div>
                {target.secondary && (
                  <p
                    className="mt-0.5 truncate text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {target.secondary}
                  </p>
                )}
              </div>
            </div>

            {/* Inline Create New Folder & Save */}
            <form
              onSubmit={handleCreateAndAdd}
              className="flex items-center gap-2 border-b px-5 py-3"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Tên thư mục mới (VD: Ôn thi tuần này)..."
                className="flex-1 rounded-full border px-3.5 py-2 text-xs font-semibold outline-none"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="submit"
                disabled={!newName.trim()}
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-xs font-extrabold text-white transition-transform active:scale-95 disabled:opacity-45"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <Plus size={13} weight="bold" />
                <span>Tạo &amp; lưu</span>
              </button>
            </form>

            {/* Folder List */}
            <div className="safe-bottom flex-1 space-y-2 overflow-y-auto px-5 py-3">
              {folders.length === 0 ? (
                <p
                  className="py-6 text-center text-xs font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Chưa có thư mục nào. Gõ tên ở ô trên rồi bấm &quot;Tạo &amp; lưu&quot; nhé!
                </p>
              ) : (
                folders.map((folder) => {
                  const hasCard = folder.items.some(
                    (it) =>
                      it.track === target.ref.track && it.id === target.ref.id
                  );
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => onToggleCard(folder.id, target.ref)}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-transform active:scale-[0.98]"
                      style={{
                        backgroundColor: hasCard
                          ? 'var(--accent-soft)'
                          : 'var(--bg-elevated)',
                        borderColor: hasCard
                          ? 'var(--accent)'
                          : 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <FolderSimple
                          size={18}
                          weight={hasCard ? 'fill' : 'duotone'}
                          style={{
                            color: hasCard
                              ? 'var(--accent)'
                              : 'var(--text-secondary)',
                          }}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-extrabold">
                            {folder.name}
                          </p>
                          <p
                            className="font-mono text-[10px] font-semibold"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {folder.items.length} thẻ
                          </p>
                        </div>
                      </div>

                      <span
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border"
                        style={{
                          backgroundColor: hasCard
                            ? 'var(--accent)'
                            : 'var(--bg-card)',
                          borderColor: hasCard
                            ? 'var(--accent)'
                            : 'var(--border-strong)',
                          color: '#FFFFFF',
                        }}
                      >
                        {hasCard && <Check size={12} weight="bold" />}
                      </span>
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
