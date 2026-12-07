import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowSquareOut,
  ArrowsClockwise,
  Check,
  ClipboardText,
  CloudCheck,
  CloudSlash,
  Copy,
  LinkSimple,
  SignOut,
  X,
} from '@phosphor-icons/react';
import type { CloudSyncConfig, SyncSnapshot } from '../types';
import { decodeSnapshotCode, encodeSnapshotCode } from '../hooks/useCloudSync';

interface SyncModalProps {
  open: boolean;
  onClose: () => void;
  config: CloudSyncConfig | null;
  syncing: boolean;
  syncError: string | null;
  onConnect: (token: string, gistId?: string) => Promise<boolean>;
  onSyncNow: () => Promise<boolean>;
  onDisconnect: () => void;
  pairingUrl: string;
  exportSnapshot: () => SyncSnapshot;
  mergeSnapshot: (incoming: SyncSnapshot) => SyncSnapshot;
}

export function SyncModal({
  open,
  onClose,
  config,
  syncing,
  syncError,
  onConnect,
  onSyncNow,
  onDisconnect,
  pairingUrl,
  exportSnapshot,
  mergeSnapshot,
}: SyncModalProps) {
  const [tokenInput, setTokenInput] = useState('');
  const [gistInput, setGistInput] = useState('');
  const [pasteCode, setPasteCode] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [localMsg, setLocalMsg] = useState<string | null>(null);

  const flashCopy = (key: string) => {
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCopyCode = async () => {
    try {
      const code = encodeSnapshotCode(exportSnapshot());
      await navigator.clipboard.writeText(code);
      flashCopy('code');
    } catch {
      setLocalMsg('Không copy được, hãy thử lại trên Safari.');
    }
  };

  const handleCopyPairUrl = async () => {
    if (!pairingUrl) return;
    try {
      await navigator.clipboard.writeText(pairingUrl);
      flashCopy('pair');
    } catch {
      setLocalMsg('Không copy được link ghép đôi.');
    }
  };

  const handleMergePasted = () => {
    setLocalMsg(null);
    if (!pasteCode.trim()) return;
    try {
      const snap = decodeSnapshotCode(pasteCode);
      mergeSnapshot(snap);
      setPasteCode('');
      setLocalMsg('Đã gộp dữ liệu iPhone ↔ iPad thành công!');
    } catch {
      setLocalMsg('Mã đồng bộ không đúng định dạng.');
    }
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalMsg(null);
    const ok = await onConnect(tokenInput, gistInput);
    if (ok) {
      setTokenInput('');
      setGistInput('');
      setLocalMsg('Đã kết nối Cloud và đồng bộ thành công!');
    }
  };

  const inputStyle = {
    backgroundColor: 'var(--bg-elevated)',
    borderColor: 'var(--border-hairline)',
    color: 'var(--text-primary)',
  };

  const lastSyncStr = config?.lastSyncedAt
    ? new Date(config.lastSyncedAt).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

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
            className="absolute inset-0 bg-black/45 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.85 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.85 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 flex max-h-[88dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-t-[26px] border sm:rounded-[26px]"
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
                {config ? (
                  <CloudCheck
                    size={19}
                    weight="duotone"
                    style={{ color: 'var(--mint)' }}
                  />
                ) : (
                  <CloudSlash
                    size={19}
                    weight="duotone"
                    style={{ color: 'var(--accent)' }}
                  />
                )}
                <h2 className="text-sm font-extrabold tracking-tight">
                  Đồng bộ iPhone ↔ iPad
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

            <div className="safe-bottom flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* SECTION 1: AUTO CLOUD SYNC (GITHUB SECRET GIST) */}
              <div
                className="space-y-3 rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold">
                      Cách 1: Đồng bộ tự động qua GitHub Cloud (miễn phí)
                    </h3>
                    <p
                      className="mt-0.5 text-[11px]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Tự đẩy &amp; gộp tiến độ học, thẻ tự tạo, thư mục và kỷ lục game giữa iPhone &amp; iPad.
                    </p>
                  </div>
                  {config && (
                    <span
                      className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                      style={{
                        backgroundColor: 'var(--mint-soft)',
                        color: 'var(--mint)',
                      }}
                    >
                      Đã bật{lastSyncStr ? ` · ${lastSyncStr}` : ''}
                    </span>
                  )}
                </div>

                {config ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={syncing}
                        onClick={onSyncNow}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold text-white transition-transform active:scale-95 disabled:opacity-60"
                        style={{ backgroundColor: 'var(--accent)' }}
                      >
                        <ArrowsClockwise
                          size={14}
                          weight="bold"
                          className={syncing ? 'animate-spin' : ''}
                        />
                        <span>{syncing ? 'Đang đồng bộ...' : 'Đồng bộ ngay'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyPairUrl}
                        className="inline-flex items-center justify-center gap-1.5 rounded-full border py-2.5 text-xs font-extrabold transition-transform active:scale-95"
                        style={{
                          backgroundColor:
                            copiedKey === 'pair'
                              ? 'var(--mint-soft)'
                              : 'var(--bg-card)',
                          borderColor:
                            copiedKey === 'pair'
                              ? 'var(--mint)'
                              : 'var(--border-strong)',
                          color:
                            copiedKey === 'pair'
                              ? 'var(--mint)'
                              : 'var(--text-primary)',
                        }}
                      >
                        {copiedKey === 'pair' ? (
                          <Check size={14} weight="bold" />
                        ) : (
                          <LinkSimple size={14} weight="bold" />
                        )}
                        <span>
                          {copiedKey === 'pair'
                            ? 'Đã copy link!'
                            : 'Copy link ghép iPad'}
                        </span>
                      </button>
                    </div>

                    <p
                      className="text-[11px] leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      Bấm <strong>Copy link ghép iPad</strong> rồi AirDrop / gửi tin nhắn sang iPad — mở link đó trên Safari iPad là tự kết nối cùng kho dữ liệu!
                    </p>

                    <div className="flex items-center justify-between pt-1">
                      <span
                        className="font-mono text-[10px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        Gist: {config.gistId.slice(0, 10)}…
                      </span>
                      <button
                        type="button"
                        onClick={onDisconnect}
                        className="inline-flex items-center gap-1 text-[11px] font-bold"
                        style={{ color: 'var(--coral)' }}
                      >
                        <SignOut size={12} weight="bold" />
                        <span>Ngắt kết nối</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleConnectSubmit} className="space-y-2.5">
                    <a
                      href="https://github.com/settings/tokens/new?scopes=gist&description=Nikka+JLPT+Sync"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-extrabold hover:underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      <span>1. Bấm vào đây tạo GitHub Token (chỉ tick quyền gist)</span>
                      <ArrowSquareOut size={13} weight="bold" />
                    </a>

                    <div>
                      <label className="mb-1 block text-[11px] font-extrabold">
                        2. Dán Token GitHub vào đây *
                      </label>
                      <input
                        type="password"
                        value={tokenInput}
                        onChange={(e) => setTokenInput(e.target.value)}
                        placeholder="ghp_... hoặc github_pat_..."
                        className="w-full rounded-xl border px-3 py-2 font-mono text-xs outline-none"
                        style={inputStyle}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-extrabold">
                        Gist ID (để trống nếu là máy đầu tiên)
                      </label>
                      <input
                        type="text"
                        value={gistInput}
                        onChange={(e) => setGistInput(e.target.value)}
                        placeholder="Tự động tìm hoặc tạo mới Gist bí mật"
                        className="w-full rounded-xl border px-3 py-2 font-mono text-xs outline-none"
                        style={inputStyle}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={syncing || !tokenInput.trim()}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-extrabold text-white transition-transform active:scale-95 disabled:opacity-50"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <CloudCheck size={15} weight="bold" />
                      <span>
                        {syncing ? 'Đang kết nối...' : 'Kết nối & Đồng bộ ngay'}
                      </span>
                    </button>
                  </form>
                )}

                {syncError && (
                  <p className="text-xs font-bold" style={{ color: 'var(--coral)' }}>
                    {syncError}
                  </p>
                )}
              </div>

              {/* SECTION 2: ZERO-SETUP UNIVERSAL CLIPBOARD SYNC */}
              <div
                className="space-y-3 rounded-2xl border p-4"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div>
                  <h3 className="text-xs font-extrabold">
                    Cách 2: Đồng bộ nhanh 1 chạm (không cần Token)
                  </h3>
                  <p
                    className="mt-0.5 text-[11px] leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    iPhone &amp; iPad dùng chung Apple ID tự đồng bộ khay nhớ tạm: bấm <strong>Copy mã</strong> trên iPhone rồi sang iPad bấm dán và <strong>Gộp dữ liệu</strong>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border py-2.5 text-xs font-extrabold transition-transform active:scale-95"
                  style={{
                    backgroundColor:
                      copiedKey === 'code' ? 'var(--mint-soft)' : 'var(--bg-card)',
                    borderColor:
                      copiedKey === 'code'
                        ? 'var(--mint)'
                        : 'var(--border-strong)',
                    color:
                      copiedKey === 'code' ? 'var(--mint)' : 'var(--text-primary)',
                  }}
                >
                  {copiedKey === 'code' ? (
                    <Check size={14} weight="bold" />
                  ) : (
                    <Copy size={14} weight="bold" />
                  )}
                  <span>
                    {copiedKey === 'code'
                      ? 'Đã copy mã đồng bộ!'
                      : 'Copy mã đồng bộ của máy này'}
                  </span>
                </button>

                <div className="space-y-2">
                  <label className="block text-[11px] font-extrabold">
                    Hoặc dán mã từ máy kia để gộp vào máy này
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={pasteCode}
                      onChange={(e) => setPasteCode(e.target.value)}
                      placeholder="Dán mã NIKKA1:... vào đây"
                      className="flex-1 rounded-full border px-3.5 py-2 font-mono text-xs outline-none"
                      style={inputStyle}
                    />
                    <button
                      type="button"
                      disabled={!pasteCode.trim()}
                      onClick={handleMergePasted}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-xs font-extrabold text-white transition-transform active:scale-95 disabled:opacity-45"
                      style={{ backgroundColor: 'var(--accent)' }}
                    >
                      <ClipboardText size={13} weight="bold" />
                      <span>Gộp</span>
                    </button>
                  </div>
                </div>

                {localMsg && (
                  <p
                    className="text-xs font-bold"
                    style={{
                      color: localMsg.includes('thành công')
                        ? 'var(--mint)'
                        : 'var(--coral)',
                    }}
                  >
                    {localMsg}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
