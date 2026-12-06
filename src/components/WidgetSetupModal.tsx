import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowsClockwise,
  Check,
  Copy,
  DeviceMobile,
  X,
} from '@phosphor-icons/react';

interface WidgetSetupModalProps {
  open: boolean;
  onClose: () => void;
  syncUrl: string;
}

export function WidgetSetupModal({
  open,
  onClose,
  syncUrl,
}: WidgetSetupModalProps) {
  const [scriptTemplate, setScriptTemplate] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || scriptTemplate) return;
    fetch('./scriptable/JLPTDailyWidget.js')
      .then((r) => r.text())
      .then((txt) => {
        const origin = window.location.origin + window.location.pathname.replace(/\/$/, '');
        const patched = txt
          .replace(
            /const APP_URL = ".*?";/,
            `const APP_URL = "${origin}/";`
          )
          .replace(
            /const DATA_URL = ".*?";/,
            `const DATA_URL = "${origin}/data/widget-pack.json";`
          );
        setScriptTemplate(patched);
      })
      .catch(() => {
        setScriptTemplate('// Không tải được mã mẫu Scriptable. Kiểm tra file scriptable/JLPTDailyWidget.js');
      });
  }, [open, scriptTemplate]);

  const handleCopy = async () => {
    if (!scriptTemplate) return;
    try {
      await navigator.clipboard.writeText(scriptTemplate);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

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
            className="absolute inset-0 bg-black/65 backdrop-blur-xs"
          />

          <motion.div
            initial={{ y: '100%', opacity: 0.8 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.8 }}
            transition={{ type: 'spring', stiffness: 360, damping: 34 }}
            className="relative z-10 flex max-h-[88dvh] w-full max-w-[540px] flex-col overflow-hidden rounded-t-2xl border sm:rounded-2xl"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-strong)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-center justify-between border-b px-5 py-3.5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div className="flex items-center gap-2">
                <DeviceMobile size={18} weight="bold" style={{ color: 'var(--accent)' }} />
                <h2 className="text-sm font-bold tracking-tight">
                  Widget màn hình chính iPhone (Scriptable)
                </h2>
              </div>
              <button
                type="button"
                aria-label="Đóng"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border transition-transform active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <X size={16} weight="bold" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <div
                className="rounded-xl border p-3.5"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <p className="text-xs font-semibold">
                  Đồng bộ 2 chiều giữa Web & Widget iOS
                </p>
                <p
                  className="mt-1 text-xs leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Trên Widget ngoài màn hình chính iPhone, mỗi thanh có nút{' '}
                  <strong className="font-semibold">Tiếp</strong> riêng. Bấm thanh nào thì chỉ
                  thanh đó lên thẻ mới; chạm vào nội dung thanh để mở chi tiết trên App.
                </p>

                <a
                  href={syncUrl}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-white transition-transform active:scale-98"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <ArrowsClockwise size={15} weight="bold" />
                  <span>Đồng bộ trạng thái hiện tại ra Widget iPhone</span>
                </a>
              </div>

              <div className="space-y-2.5 text-xs">
                <div
                  className="text-[11px] font-bold uppercase tracking-[0.08em]"
                  style={{ color: 'var(--text-muted)' }}
                >
                  4 bước cài đặt trên iPhone
                </div>
                <ol
                  className="space-y-2 pl-4 list-decimal leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <li>
                    Tải ứng dụng <strong style={{ color: 'var(--text-primary)' }}>Scriptable</strong> (miễn phí trên App Store).
                  </li>
                  <li>
                    Bấm nút <strong style={{ color: 'var(--text-primary)' }}>Copy mã Widget</strong> bên dưới, mở Scriptable → bấm dấu <strong style={{ color: 'var(--text-primary)' }}>+</strong> → dán mã → đặt tên script chính xác là{' '}
                    <code
                      className="rounded-md px-1.5 py-0.5 font-mono text-[11px]"
                      style={{
                        backgroundColor: 'var(--bg-elevated)',
                        color: 'var(--accent)',
                      }}
                    >
                      JLPTDailyWidget
                    </code>
                    .
                  </li>
                  <li>
                    Bấm nút Play (▶) trong Scriptable 1 lần để tự tải bộ dữ liệu N5–N3 (~400KB) về lưu offline trên iPhone.
                  </li>
                  <li>
                    Ra màn hình chính iPhone → nhấn giữ màn hình → <strong style={{ color: 'var(--text-primary)' }}>Thêm Widget</strong> → chọn <strong style={{ color: 'var(--text-primary)' }}>Scriptable (Cỡ Lớn hoặc Vừa)</strong> → giữ Widget để <strong style={{ color: 'var(--text-primary)' }}>Sửa tiện ích</strong> → chọn Script là <code className="font-mono">JLPTDailyWidget</code>.
                  </li>
                </ol>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span
                    className="text-[11px] font-bold uppercase tracking-[0.08em]"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    Mã nguồn Widget (tự điền URL hiện tại)
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-transform active:scale-95"
                    style={{
                      backgroundColor: copied
                        ? 'var(--accent)'
                        : 'var(--bg-elevated)',
                      borderColor: copied
                        ? 'var(--accent)'
                        : 'var(--border-strong)',
                      color: copied ? '#fff' : 'var(--text-primary)',
                    }}
                  >
                    {copied ? <Check size={13} weight="bold" /> : <Copy size={13} weight="bold" />}
                    <span>{copied ? 'Đã copy' : 'Copy mã Widget'}</span>
                  </button>
                </div>

                <pre
                  className="max-h-44 overflow-auto rounded-xl border p-3 font-mono text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: 'var(--bg-elevated)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {scriptTemplate || 'Đang tải mã nguồn...'}
                </pre>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
