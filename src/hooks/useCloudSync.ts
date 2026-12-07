import { useCallback, useEffect, useRef, useState } from 'react';
import type { CloudSyncConfig, SyncSnapshot } from '../types';

const CLOUD_SYNC_KEY = 'nikka_cloud_sync_v1';
const GIST_FILENAME = 'nikka-jlpt-sync.json';

function toBase64Utf8(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function fromBase64Utf8(b64: string): string {
  const bin = atob(b64.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSnapshotCode(snap: SyncSnapshot): string {
  return 'NIKKA1:' + toBase64Utf8(JSON.stringify(snap));
}

export function decodeSnapshotCode(raw: string): SyncSnapshot {
  const clean = raw.trim();
  const payload = clean.startsWith('NIKKA1:') ? clean.slice(7) : clean;
  const json = payload.startsWith('{') ? payload : fromBase64Utf8(payload);
  const parsed = JSON.parse(json) as SyncSnapshot;
  if (!parsed || !parsed.state || !parsed.state.tracks) {
    throw new Error('Mã đồng bộ không hợp lệ');
  }
  return parsed;
}

function loadCloudConfig(): CloudSyncConfig | null {
  try {
    const raw = localStorage.getItem(CLOUD_SYNC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>;
    if (!parsed.token || !parsed.gistId) return null;
    return {
      token: parsed.token,
      gistId: parsed.gistId,
      lastSyncedAt: parsed.lastSyncedAt ?? null,
    };
  } catch {
    return null;
  }
}

export function useCloudSync({
  lastModifiedAt,
  exportSnapshot,
  mergeSnapshot,
}: {
  lastModifiedAt: number;
  exportSnapshot: () => SyncSnapshot;
  mergeSnapshot: (incoming: SyncSnapshot) => SyncSnapshot;
}) {
  const [config, setConfig] = useState<CloudSyncConfig | null>(loadCloudConfig);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const initialPullDoneRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);

  const saveConfig = useCallback((cfg: CloudSyncConfig | null) => {
    setConfig(cfg);
    try {
      if (cfg) {
        localStorage.setItem(CLOUD_SYNC_KEY, JSON.stringify(cfg));
      } else {
        localStorage.removeItem(CLOUD_SYNC_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchGistSnapshot = useCallback(
    async (token: string, gistId: string): Promise<SyncSnapshot | null> => {
      const res = await fetch(`https://api.github.com/gists/${gistId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
        },
      });
      if (!res.ok) {
        throw new Error(`Không đọc được Gist (${res.status})`);
      }
      const data = await res.json();
      const file = data.files?.[GIST_FILENAME];
      if (!file) return null;
      let content = file.content as string;
      if (file.truncated && file.raw_url) {
        const rawRes = await fetch(file.raw_url);
        content = await rawRes.text();
      }
      return JSON.parse(content) as SyncSnapshot;
    },
    []
  );

  const patchGistSnapshot = useCallback(
    async (token: string, gistId: string, snap: SyncSnapshot) => {
      const res = await fetch(`https://api.github.com/gists/${gistId}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          files: {
            [GIST_FILENAME]: {
              content: JSON.stringify(snap),
            },
          },
        }),
      });
      if (!res.ok) {
        throw new Error(`Không ghi được Gist (${res.status})`);
      }
    },
    []
  );

  const syncWithConfig = useCallback(
    async (cfg: CloudSyncConfig) => {
      setSyncing(true);
      setSyncError(null);
      try {
        const remote = await fetchGistSnapshot(cfg.token, cfg.gistId);
        const merged = remote ? mergeSnapshot(remote) : exportSnapshot();
        await patchGistSnapshot(cfg.token, cfg.gistId, merged);
        const updatedCfg: CloudSyncConfig = {
          ...cfg,
          lastSyncedAt: Date.now(),
        };
        saveConfig(updatedCfg);
        return true;
      } catch (err) {
        setSyncError(
          err instanceof Error ? err.message : 'Lỗi đồng bộ Cloud'
        );
        return false;
      } finally {
        setSyncing(false);
      }
    },
    [exportSnapshot, fetchGistSnapshot, mergeSnapshot, patchGistSnapshot, saveConfig]
  );

  const syncNow = useCallback(async () => {
    if (!config) return false;
    return syncWithConfig(config);
  }, [config, syncWithConfig]);

  const connectWithToken = useCallback(
    async (rawToken: string, optionalGistId?: string) => {
      const token = rawToken.trim();
      if (!token) {
        setSyncError('Vui lòng nhập GitHub Token.');
        return false;
      }
      setSyncing(true);
      setSyncError(null);
      try {
        let gistId = optionalGistId?.trim() || '';
        if (!gistId) {
          // Search existing user gists for nikka-jlpt-sync.json first
          const listRes = await fetch(
            'https://api.github.com/gists?per_page=30',
            {
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github+json',
              },
            }
          );
          if (!listRes.ok) {
            throw new Error(
              listRes.status === 401
                ? 'Token không hợp lệ hoặc đã hết hạn.'
                : `Lỗi GitHub API (${listRes.status})`
            );
          }
          const gists = (await listRes.json()) as Array<{
            id: string;
            files?: Record<string, unknown>;
          }>;
          const existing = gists.find((g) => g.files && GIST_FILENAME in g.files);
          if (existing) {
            gistId = existing.id;
          } else {
            // Create new private secret Gist
            const snap = exportSnapshot();
            const createRes = await fetch('https://api.github.com/gists', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                Accept: 'application/vnd.github+json',
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                description: 'Nikka JLPT N5-N3 Sync Data (iPhone & iPad)',
                public: false,
                files: {
                  [GIST_FILENAME]: {
                    content: JSON.stringify(snap),
                  },
                },
              }),
            });
            if (!createRes.ok) {
              throw new Error(`Không tạo được Gist mới (${createRes.status})`);
            }
            const created = await createRes.json();
            gistId = created.id;
          }
        }

        const newCfg: CloudSyncConfig = {
          token,
          gistId,
          lastSyncedAt: Date.now(),
        };
        saveConfig(newCfg);
        await syncWithConfig(newCfg);
        return true;
      } catch (err) {
        setSyncError(
          err instanceof Error ? err.message : 'Không kết nối được Cloud'
        );
        return false;
      } finally {
        setSyncing(false);
      }
    },
    [exportSnapshot, saveConfig, syncWithConfig]
  );

  const disconnect = useCallback(() => {
    saveConfig(null);
    setSyncError(null);
  }, [saveConfig]);

  const buildPairingUrl = useCallback(() => {
    if (!config) return '';
    const b64 = toBase64Utf8(
      JSON.stringify({ token: config.token, gistId: config.gistId })
    );
    const base = window.location.origin + window.location.pathname;
    return `${base}#pair=${encodeURIComponent(b64)}`;
  }, [config]);

  // Check URL hash #pair=... on mount (sent from iPhone -> iPad)
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash || !hash.includes('pair=')) return;
    try {
      const m = hash.match(/pair=([^&]+)/);
      if (!m) return;
      const decoded = JSON.parse(fromBase64Utf8(decodeURIComponent(m[1]))) as {
        token?: string;
        gistId?: string;
      };
      if (decoded.token && decoded.gistId) {
        const cfg: CloudSyncConfig = {
          token: decoded.token,
          gistId: decoded.gistId,
          lastSyncedAt: null,
        };
        saveConfig(cfg);
        window.history.replaceState({}, '', window.location.pathname + window.location.search);
        syncWithConfig(cfg);
      }
    } catch {
      // ignore invalid hash
    }
  }, [saveConfig, syncWithConfig]);

  // Auto-pull once on app open when already configured
  useEffect(() => {
    if (!config || initialPullDoneRef.current) return;
    initialPullDoneRef.current = true;
    syncWithConfig(config);
  }, [config, syncWithConfig]);

  // Debounced auto-push 2.5s after local changes
  useEffect(() => {
    if (!config || lastModifiedAt === 0) return;
    if (pushTimerRef.current) {
      window.clearTimeout(pushTimerRef.current);
    }
    pushTimerRef.current = window.setTimeout(() => {
      patchGistSnapshot(config.token, config.gistId, exportSnapshot())
        .then(() => {
          saveConfig({ ...config, lastSyncedAt: Date.now() });
        })
        .catch(() => {});
    }, 2500);

    return () => {
      if (pushTimerRef.current) {
        window.clearTimeout(pushTimerRef.current);
      }
    };
  }, [config, exportSnapshot, lastModifiedAt, patchGistSnapshot, saveConfig]);

  return {
    config,
    syncing,
    syncError,
    connectWithToken,
    syncNow,
    disconnect,
    buildPairingUrl,
  };
}
