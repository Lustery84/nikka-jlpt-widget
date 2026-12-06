// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: red; icon-glyph: book-open;

/**
 * Nikka — JLPT N5-N3 Daily 3-Bar Home Screen Widget for iOS (Scriptable)
 * Script name in Scriptable MUST be: JLPTDailyWidget
 *
 * 3 independent bars on your iPhone Home Screen:
 *   1) Ngữ pháp (N5-N3)   [Tap bar -> open detail | Tap "Tiếp ›" -> advance Grammar only]
 *   2) Từ vựng  (N5-N3)   [Tap bar -> open detail | Tap "Tiếp ›" -> advance Vocab only]
 *   3) Kanji    (N5-N3)   [Tap bar -> open detail | Tap "Tiếp ›" -> advance Kanji only]
 */

const SCRIPT_NAME = "JLPTDailyWidget";
const APP_URL = "https://lustery84.github.io/nikka-jlpt-widget/";
const DATA_URL = "https://lustery84.github.io/nikka-jlpt-widget/data/widget-pack.json";

const FOLDER_NAME = "nikka-jlpt";
const DATA_FILE = "widget-pack.json";
const STATE_FILE = "state.json";

function monoFont(size, bold) {
  if (bold) {
    return typeof Font.boldMonospacedSystemFont === "function"
      ? Font.boldMonospacedSystemFont(size)
      : Font.boldSystemFont(size);
  }
  return typeof Font.regularMonospacedSystemFont === "function"
    ? Font.regularMonospacedSystemFont(size)
    : Font.systemFont(size);
}

// ---------- Deterministic PRNG (matches Web App useStudyStore.ts) ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildOrderedIndices(length, mode, seed) {
  const arr = [];
  for (let i = 0; i < length; i++) arr.push(i);
  if (mode === "seq" || length <= 1) return arr;
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function getLocalToday() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getFileManager() {
  try {
    return FileManager.iCloud();
  } catch (e) {
    return FileManager.local();
  }
}

function defaultState() {
  return {
    lvl: "ALL",
    mode: "seq",
    todayDate: getLocalToday(),
    todayCount: 0,
    g: 0,
    v: 0,
    k: 0,
    gs: 104729,
    vs: 224737,
    ks: 350377,
  };
}

async function readJsonFile(fm, path) {
  if (!fm.fileExists(path)) return null;
  try {
    if (fm.isFileStoredIniCloud && fm.isFileStoredIniCloud(path) && !fm.isFileDownloaded(path)) {
      await fm.downloadFileFromiCloud(path);
    }
    const raw = fm.readString(path);
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

async function loadState(fm, dir) {
  const statePath = fm.joinPath(dir, STATE_FILE);
  const saved = await readJsonFile(fm, statePath);
  const today = getLocalToday();
  const base = defaultState();
  if (!saved) return base;
  return {
    lvl: ["ALL", "N5", "N4", "N3"].includes(saved.lvl) ? saved.lvl : "ALL",
    mode: ["seq", "shuffle"].includes(saved.mode) ? saved.mode : "seq",
    todayDate: today,
    todayCount: saved.todayDate === today ? (Number(saved.todayCount) || 0) : 0,
    g: Number(saved.g) || 0,
    v: Number(saved.v) || 0,
    k: Number(saved.k) || 0,
    gs: Number(saved.gs) || base.gs,
    vs: Number(saved.vs) || base.vs,
    ks: Number(saved.ks) || base.ks,
  };
}

function saveState(fm, dir, state) {
  const statePath = fm.joinPath(dir, STATE_FILE);
  fm.writeString(statePath, JSON.stringify(state));
}

async function ensurePack(fm, dir, forceDownload) {
  const dataPath = fm.joinPath(dir, DATA_FILE);
  if (!forceDownload) {
    const localPack = await readJsonFile(fm, dataPath);
    if (localPack && localPack.g && localPack.v && localPack.k) {
      return localPack;
    }
  }
  if (DATA_URL.includes("YOUR_HOSTED_URL")) {
    return null;
  }
  try {
    const req = new Request(DATA_URL);
    req.timeoutInterval = 25;
    const raw = await req.loadString();
    const parsed = JSON.parse(raw);
    if (parsed && parsed.g && parsed.v && parsed.k) {
      fm.writeString(dataPath, raw);
      return parsed;
    }
  } catch (e) {
    return null;
  }
  return null;
}

function filterPool(list, lvl) {
  if (lvl === "ALL") return list;
  return list.filter((row) => row[1] === lvl);
}

function pickItem(pool, mode, idx, seed) {
  if (!pool || pool.length === 0) return null;
  const order = buildOrderedIndices(pool.length, mode, seed);
  const safeIdx = ((idx % order.length) + order.length) % order.length;
  return {
    item: pool[order[safeIdx]],
    pos: safeIdx + 1,
    total: pool.length,
  };
}

function buildAppOpenUrl(openTrack, state) {
  if (APP_URL.includes("YOUR_HOSTED_URL")) {
    return `scriptable:///run/${SCRIPT_NAME}?detail=${openTrack}`;
  }
  const qs = [
    `open=${encodeURIComponent(openTrack)}`,
    `lvl=${encodeURIComponent(state.lvl)}`,
    `mode=${encodeURIComponent(state.mode)}`,
    `g=${state.g}`,
    `v=${state.v}`,
    `k=${state.k}`,
    `gs=${state.gs}`,
    `vs=${state.vs}`,
    `ks=${state.ks}`,
  ].join("&");
  const sep = APP_URL.includes("?") ? "&" : "?";
  return `${APP_URL}${sep}${qs}`;
}

function buildNextUrl(track) {
  return `scriptable:///run/${SCRIPT_NAME}?next=${track}`;
}

function addBar(parent, opts) {
  const {
    track,
    label,
    level,
    pos,
    total,
    primary,
    secondary,
    compact,
    state,
  } = opts;

  const row = parent.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  row.backgroundColor = new Color("#161A22");
  row.cornerRadius = 12;
  row.setPadding(compact ? 6 : 9, 10, compact ? 6 : 9, 8);

  // Left Hanko vermilion accent bar
  const tick = row.addStack();
  tick.size = new Size(3.5, compact ? 28 : 38);
  tick.backgroundColor = new Color("#E03E2D");
  tick.cornerRadius = 2;

  row.addSpacer(8);

  // Middle tappable content -> opens detail in Web App (or quick detail alert)
  const content = row.addStack();
  content.layoutVertically();
  content.url = buildAppOpenUrl(track, state);

  const metaRow = content.addStack();
  metaRow.layoutHorizontally();
  metaRow.centerAlignContent();

  const lbl = metaRow.addText(String(label || "").toUpperCase());
  lbl.font = Font.boldSystemFont(9);
  lbl.textColor = new Color("#98A2B3");

  metaRow.addSpacer(5);

  const lvBadge = metaRow.addText(String(level || ""));
  lvBadge.font = monoFont(9, true);
  lvBadge.textColor = new Color("#E03E2D");

  metaRow.addSpacer(5);

  const cnt = metaRow.addText(`${pos}/${total}`);
  cnt.font = monoFont(9, false);
  cnt.textColor = new Color("#667085");

  content.addSpacer(compact ? 1 : 2);

  const mainTxt = content.addText(String(primary || ""));
  mainTxt.font = Font.boldSystemFont(compact ? 13 : 15);
  mainTxt.textColor = new Color("#F3F5F8");
  mainTxt.lineLimit = 1;

  if (!compact && secondary) {
    content.addSpacer(1);
    const subTxt = content.addText(String(secondary));
    subTxt.font = Font.systemFont(11);
    subTxt.textColor = new Color("#98A2B3");
    subTxt.lineLimit = 1;
  }

  row.addSpacer();

  // Right independent advance button -> advances ONLY this bar
  const btn = row.addStack();
  btn.layoutHorizontally();
  btn.centerAlignContent();
  btn.backgroundColor = new Color("#E03E2D");
  btn.cornerRadius = 9;
  btn.setPadding(compact ? 5 : 7, compact ? 8 : 10, compact ? 5 : 7, compact ? 8 : 10);
  btn.url = buildNextUrl(track);

  const btnTxt = btn.addText("Tiếp ›");
  btnTxt.font = Font.boldSystemFont(compact ? 10 : 11);
  btnTxt.textColor = Color.white();
}

function buildWidget(pack, state, familyOverride) {
  const widget = new ListWidget();
  widget.backgroundColor = new Color("#0B0D10");
  const family = familyOverride || config.widgetFamily;
  const isMedium = family === "medium";
  const isSmall = family === "small";
  widget.setPadding(isMedium ? 10 : 12, 12, isMedium ? 10 : 12, 12);

  if (!pack) {
    const t = widget.addText("Chưa có dữ liệu N5–N3");
    t.font = Font.boldSystemFont(14);
    t.textColor = Color.white();
    widget.addSpacer(4);
    const sub = widget.addText(
      "Mở Scriptable → chạy script JLPTDailyWidget 1 lần để tải dữ liệu, hoặc chép widget-pack.json vào iCloud/Scriptable/nikka-jlpt/"
    );
    sub.font = Font.systemFont(11);
    sub.textColor = new Color("#98A2B3");
    return widget;
  }

  const gPool = filterPool(pack.g, state.lvl);
  const vPool = filterPool(pack.v, state.lvl);
  const kPool = filterPool(pack.k, state.lvl);

  const gPick = pickItem(gPool, state.mode, state.g, state.gs);
  const vPick = pickItem(vPool, state.mode, state.v, state.vs);
  const kPick = pickItem(kPool, state.mode, state.k, state.ks);

  if (isSmall) {
    const h = widget.addText(`日課 · ${state.lvl === "ALL" ? "N5-N3" : state.lvl}`);
    h.font = Font.boldSystemFont(11);
    h.textColor = new Color("#E03E2D");
    widget.addSpacer(6);
    if (gPick) {
      const t1 = widget.addText(`NP: ${gPick.item[2]}`);
      t1.font = Font.semiboldSystemFont(12);
      t1.textColor = Color.white();
      t1.lineLimit = 1;
    }
    widget.addSpacer(4);
    if (vPick) {
      const t2 = widget.addText(`TV: ${vPick.item[2]} (${vPick.item[3]})`);
      t2.font = Font.semiboldSystemFont(12);
      t2.textColor = Color.white();
      t2.lineLimit = 1;
    }
    widget.addSpacer(4);
    if (kPick) {
      const t3 = widget.addText(`KJ: ${kPick.item[2]} · ${kPick.item[3]}`);
      t3.font = Font.semiboldSystemFont(12);
      t3.textColor = Color.white();
      t3.lineLimit = 1;
    }
    return widget;
  }

  // Header row (shown on Large; kept ultra-slim on Medium)
  if (!isMedium) {
    const hdr = widget.addStack();
    hdr.layoutHorizontally();
    hdr.centerAlignContent();

    const brand = hdr.addText("日課 NIKKA");
    brand.font = Font.boldSystemFont(11);
    brand.textColor = new Color("#F3F5F8");

    hdr.addSpacer(6);

    const lvlTag = hdr.addText(
      `${state.lvl === "ALL" ? "N5→N3" : state.lvl} · ${state.mode === "shuffle" ? "Ngẫu nhiên" : "Tuần tự"}`
    );
    lvlTag.font = Font.mediumSystemFont(10);
    lvlTag.textColor = new Color("#98A2B3");

    hdr.addSpacer();

    const todayTag = hdr.addText(`Hôm nay ${state.todayCount}`);
    todayTag.font = monoFont(10, true);
    todayTag.textColor = new Color("#E03E2D");

    widget.addSpacer(8);
  }

  // Bar 1: Grammar  [id, level, pattern, meaning]
  if (gPick) {
    const g = gPick.item;
    addBar(widget, {
      track: "grammar",
      label: "Ngữ pháp",
      level: g[1],
      pos: gPick.pos,
      total: gPick.total,
      primary: g[2],
      secondary: g[3],
      compact: isMedium,
      state,
    });
  }

  widget.addSpacer(isMedium ? 5 : 8);

  // Bar 2: Vocab  [id, level, word, reading, meaning, pos]
  if (vPick) {
    const v = vPick.item;
    const primary = v[3] && v[3] !== v[2] ? `${v[2]}  (${v[3]})` : v[2];
    addBar(widget, {
      track: "vocab",
      label: "Từ vựng",
      level: v[1],
      pos: vPick.pos,
      total: vPick.total,
      primary,
      secondary: v[4],
      compact: isMedium,
      state,
    });
  }

  widget.addSpacer(isMedium ? 5 : 8);

  // Bar 3: Kanji  [id, level, kanji, hanviet, on, kun, meaning]
  if (kPick) {
    const k = kPick.item;
    const readings = [k[4], k[5]].filter(Boolean).join(" · ");
    addBar(widget, {
      track: "kanji",
      label: "Kanji",
      level: k[1],
      pos: kPick.pos,
      total: kPick.total,
      primary: `${k[2]}  ${k[3]}`,
      secondary: `${k[6]}${readings ? ` (${readings})` : ""}`,
      compact: isMedium,
      state,
    });
  }

  return widget;
}

async function run() {
  const fm = getFileManager();
  const dir = fm.joinPath(fm.documentsDirectory(), FOLDER_NAME);
  if (!fm.fileExists(dir)) {
    fm.createDirectory(dir, true);
  }

  const state = await loadState(fm, dir);
  const pack = await ensurePack(fm, dir, false);
  const qp = args.queryParameters || {};

  // Handle URL sync from Web App
  if (qp.sync === "1") {
    if (["ALL", "N5", "N4", "N3"].includes(qp.lvl)) state.lvl = qp.lvl;
    if (["seq", "shuffle"].includes(qp.mode)) state.mode = qp.mode;
    if (qp.g !== undefined) state.g = Math.max(0, Number(qp.g) || 0);
    if (qp.v !== undefined) state.v = Math.max(0, Number(qp.v) || 0);
    if (qp.k !== undefined) state.k = Math.max(0, Number(qp.k) || 0);
    if (qp.gs !== undefined) state.gs = Number(qp.gs) || state.gs;
    if (qp.vs !== undefined) state.vs = Number(qp.vs) || state.vs;
    if (qp.ks !== undefined) state.ks = Number(qp.ks) || state.ks;
    if (qp.today !== undefined) state.todayCount = Number(qp.today) || state.todayCount;
    saveState(fm, dir, state);

    const w = buildWidget(pack, state);
    Script.setWidget(w);
    if (!config.runsInWidget) {
      const a = new Alert();
      a.title = "Đã đồng bộ Widget Nikka";
      a.message = "Cả 3 thanh trên màn hình chính đã cập nhật đúng vị trí từ Web App.";
      a.addAction("Xem trước Widget");
      a.addCancelAction("Xong");
      const res = await a.presentAlert();
      if (res === 0) await w.presentLarge();
    }
    Script.complete();
    return;
  }

  // Handle independent per-bar advance from Home Screen widget tap
  if (qp.next && ["grammar", "vocab", "kanji"].includes(qp.next) && pack) {
    if (qp.next === "grammar") {
      const len = filterPool(pack.g, state.lvl).length || 1;
      state.g = (state.g + 1) % len;
    } else if (qp.next === "vocab") {
      const len = filterPool(pack.v, state.lvl).length || 1;
      state.v = (state.v + 1) % len;
    } else if (qp.next === "kanji") {
      const len = filterPool(pack.k, state.lvl).length || 1;
      state.k = (state.k + 1) % len;
    }
    state.todayCount += 1;
    saveState(fm, dir, state);

    const w = buildWidget(pack, state);
    Script.setWidget(w);
    try {
      if (typeof App !== "undefined" && App.close) App.close();
    } catch (e) {}
    Script.complete();
    return;
  }

  // Fallback detail popup if APP_URL isn't hosted yet
  if (qp.detail && pack && !config.runsInWidget) {
    const a = new Alert();
    if (qp.detail === "grammar") {
      const pick = pickItem(filterPool(pack.g, state.lvl), state.mode, state.g, state.gs);
      if (pick) {
        a.title = `Ngữ pháp (${pick.item[1]})`;
        a.message = `${pick.item[2]}\n\n${pick.item[3]}`;
      }
    } else if (qp.detail === "vocab") {
      const pick = pickItem(filterPool(pack.v, state.lvl), state.mode, state.v, state.vs);
      if (pick) {
        a.title = `Từ vựng (${pick.item[1]})`;
        a.message = `${pick.item[2]} (${pick.item[3]})\n${pick.item[5]}\n\n${pick.item[4]}`;
      }
    } else if (qp.detail === "kanji") {
      const pick = pickItem(filterPool(pack.k, state.lvl), state.mode, state.k, state.ks);
      if (pick) {
        a.title = `Kanji ${pick.item[2]} · ${pick.item[3]}`;
        a.message = `Nghĩa: ${pick.item[6]}\nOn: ${pick.item[4] || "—"}\nKun: ${pick.item[5] || "—"}`;
      }
    }
    a.addAction("Đổi thanh mới");
    a.addCancelAction("Đóng");
    const choice = await a.presentAlert();
    if (choice === 0) {
      if (qp.detail === "grammar") state.g += 1;
      if (qp.detail === "vocab") state.v += 1;
      if (qp.detail === "kanji") state.k += 1;
      state.todayCount += 1;
      saveState(fm, dir, state);
      Script.setWidget(buildWidget(pack, state));
    }
    Script.complete();
    return;
  }

  const widget = buildWidget(pack, state);
  Script.setWidget(widget);

  // Interactive control menu when user opens Scriptable directly
  if (!config.runsInWidget) {
    const menu = new Alert();
    menu.title = "Nikka JLPT Widget";
    menu.message = pack
      ? `Dữ liệu: ${pack.g.length} ngữ pháp · ${pack.v.length} từ vựng · ${pack.k.length} Kanji\nChế độ: ${state.lvl} · ${state.mode === "shuffle" ? "Ngẫu nhiên" : "Tuần tự"}`
      : "Chưa có dữ liệu widget-pack.json";

    menu.addAction("Xem trước Widget Lớn (khuyên dùng)");
    menu.addAction("Xem trước Widget Vừa");
    menu.addAction(`Đổi cấp độ (hiện: ${state.lvl})`);
    menu.addAction(`Đổi thứ tự (hiện: ${state.mode === "shuffle" ? "Ngẫu nhiên" : "Tuần tự"})`);
    menu.addAction("Tải lại dữ liệu từ Web App");
    menu.addCancelAction("Đóng");

    const idx = await menu.presentSheet();
    if (idx === 0) {
      await widget.presentLarge();
    } else if (idx === 1) {
      const med = buildWidget(pack, state, "medium");
      await med.presentMedium();
    } else if (idx === 2) {
      const lvls = ["ALL", "N5", "N4", "N3"];
      state.lvl = lvls[(lvls.indexOf(state.lvl) + 1) % lvls.length];
      state.g = 0;
      state.v = 0;
      state.k = 0;
      saveState(fm, dir, state);
      const refreshed = buildWidget(pack, state);
      Script.setWidget(refreshed);
      await refreshed.presentLarge();
    } else if (idx === 3) {
      state.mode = state.mode === "seq" ? "shuffle" : "seq";
      if (state.mode === "shuffle") {
        state.gs = Math.floor(Math.random() * 900000) + 100000;
        state.vs = Math.floor(Math.random() * 900000) + 100000;
        state.ks = Math.floor(Math.random() * 900000) + 100000;
      }
      state.g = 0;
      state.v = 0;
      state.k = 0;
      saveState(fm, dir, state);
      const refreshed = buildWidget(pack, state);
      Script.setWidget(refreshed);
      await refreshed.presentLarge();
    } else if (idx === 4) {
      const updated = await ensurePack(fm, dir, true);
      const refreshed = buildWidget(updated, state);
      Script.setWidget(refreshed);
      await refreshed.presentLarge();
    }
  }

  Script.complete();
}

await run();
