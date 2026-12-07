// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: pink; icon-glyph: book-open;

/**
 * Nikka — JLPT N5-N3 Daily 3-Bar Home Screen Widget for iOS (Scriptable)
 * Script name in Scriptable MUST be: JLPTDailyWidget
 * Supports independent level filters (glvl, vlvl, klvl) per bar!
 */

const SCRIPT_NAME = "JLPTDailyWidget";
const APP_URL = "https://lustery84.github.io/nikka-jlpt-widget/";
const DATA_URL = "https://lustery84.github.io/nikka-jlpt-widget/data/widget-pack.json";

const FOLDER_NAME = "nikka-jlpt";
const DATA_FILE = "widget-pack.json";
const STATE_FILE = "state.json";
const VIEW_FILE = "current-view.json";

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
  return FileManager.local();
}

function defaultState() {
  return {
    glvl: "ALL",
    vlvl: "ALL",
    klvl: "ALL",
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

function readJsonLocal(fm, path) {
  if (!fm.fileExists(path)) return null;
  try {
    return JSON.parse(fm.readString(path));
  } catch (e) {
    return null;
  }
}

function loadState(fm, dir) {
  const statePath = fm.joinPath(dir, STATE_FILE);
  const saved = readJsonLocal(fm, statePath);
  const today = getLocalToday();
  const base = defaultState();
  if (!saved) return base;
  const valid = (v, fb) => (["ALL", "N5", "N4", "N3"].includes(v) ? v : fb);
  const fallbackLvl = valid(saved.lvl, "ALL");
  return {
    glvl: valid(saved.glvl, fallbackLvl),
    vlvl: valid(saved.vlvl, fallbackLvl),
    klvl: valid(saved.klvl, fallbackLvl),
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
  fm.writeString(fm.joinPath(dir, STATE_FILE), JSON.stringify(state));
}

async function ensurePack(fm, dir, forceDownload) {
  const dataPath = fm.joinPath(dir, DATA_FILE);
  if (!forceDownload) {
    const localPack = readJsonLocal(fm, dataPath);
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

function computeViewSnapshot(pack, state) {
  if (!pack) return null;
  const gPick = pickItem(filterPool(pack.g, state.glvl), state.mode, state.g, state.gs);
  const vPick = pickItem(filterPool(pack.v, state.vlvl), state.mode, state.v, state.vs);
  const kPick = pickItem(filterPool(pack.k, state.klvl), state.mode, state.k, state.ks);

  const g = gPick ? gPick.item : null;
  const v = vPick ? vPick.item : null;
  const k = kPick ? kPick.item : null;

  return {
    state,
    g: g
      ? { level: g[1], pos: gPick.pos, total: gPick.total, primary: g[2], secondary: g[3] }
      : null,
    v: v
      ? {
          level: v[1],
          pos: vPick.pos,
          total: vPick.total,
          primary: v[3] && v[3] !== v[2] ? `${v[2]}  (${v[3]})` : v[2],
          secondary: v[4],
        }
      : null,
    k: k
      ? {
          level: k[1],
          pos: kPick.pos,
          total: kPick.total,
          primary: `${k[2]}  ${k[3]}`,
          secondary: (() => {
            const r = [k[4], k[5]].filter(Boolean).join(" · ");
            return `${k[6]}${r ? ` (${r})` : ""}`;
          })(),
        }
      : null,
  };
}

function saveViewSnapshot(fm, dir, view) {
  if (!view) return;
  fm.writeString(fm.joinPath(dir, VIEW_FILE), JSON.stringify(view));
}

function buildAppOpenUrl(openTrack, state) {
  if (APP_URL.includes("YOUR_HOSTED_URL")) {
    return `scriptable:///run/${SCRIPT_NAME}?detail=${openTrack}`;
  }
  const qs = [
    `open=${encodeURIComponent(openTrack)}`,
    `glvl=${encodeURIComponent(state.glvl)}`,
    `vlvl=${encodeURIComponent(state.vlvl)}`,
    `klvl=${encodeURIComponent(state.klvl)}`,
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
  row.backgroundColor = new Color("#1D1924");
  row.cornerRadius = 14;
  row.setPadding(compact ? 6 : 9, 10, compact ? 6 : 9, 8);

  // Left Sakura Berry accent bar
  const tick = row.addStack();
  tick.size = new Size(4, compact ? 28 : 38);
  tick.backgroundColor = new Color("#F26493");
  tick.cornerRadius = 2;

  row.addSpacer(8);

  const content = row.addStack();
  content.layoutVertically();
  content.url = buildAppOpenUrl(track, state);

  const metaRow = content.addStack();
  metaRow.layoutHorizontally();
  metaRow.centerAlignContent();

  const lbl = metaRow.addText(String(label || "").toUpperCase());
  lbl.font = Font.boldSystemFont(9);
  lbl.textColor = new Color("#B8A3B1");

  metaRow.addSpacer(5);

  const lvBadge = metaRow.addText(String(level || ""));
  lvBadge.font = monoFont(9, true);
  lvBadge.textColor = new Color("#F26493");

  metaRow.addSpacer(5);

  const cnt = metaRow.addText(`${pos}/${total}`);
  cnt.font = monoFont(9, false);
  cnt.textColor = new Color("#826E7C");

  content.addSpacer(compact ? 1 : 2);

  const mainTxt = content.addText(String(primary || ""));
  mainTxt.font = Font.boldSystemFont(compact ? 13 : 15);
  mainTxt.textColor = new Color("#FDF7FA");
  mainTxt.lineLimit = 1;

  if (!compact && secondary) {
    content.addSpacer(1);
    const subTxt = content.addText(String(secondary));
    subTxt.font = Font.systemFont(11);
    subTxt.textColor = new Color("#B8A3B1");
    subTxt.lineLimit = 1;
  }

  row.addSpacer();

  const btn = row.addStack();
  btn.layoutHorizontally();
  btn.centerAlignContent();
  btn.backgroundColor = new Color("#F26493");
  btn.cornerRadius = 10;
  btn.setPadding(compact ? 5 : 7, compact ? 8 : 10, compact ? 5 : 7, compact ? 8 : 10);
  btn.url = buildNextUrl(track);

  const btnTxt = btn.addText("Tiếp ›");
  btnTxt.font = Font.boldSystemFont(compact ? 10 : 11);
  btnTxt.textColor = Color.white();
}

function buildWidgetFromView(view, familyOverride) {
  const widget = new ListWidget();
  widget.backgroundColor = new Color("#131118");
  const family = familyOverride || config.widgetFamily || "large";
  const isMedium = family === "medium";
  const isSmall = family === "small";
  widget.setPadding(isMedium ? 10 : 12, 12, isMedium ? 10 : 12, 12);

  if (!view || (!view.g && !view.v && !view.k)) {
    const t = widget.addText("Nikka: Chưa tải dữ liệu");
    t.font = Font.boldSystemFont(14);
    t.textColor = Color.white();
    widget.addSpacer(4);
    const sub = widget.addText(
      "Mở app Scriptable → bấm chạy JLPTDailyWidget (nút ▶) 1 lần để tải dữ liệu N5–N3."
    );
    sub.font = Font.systemFont(11);
    sub.textColor = new Color("#B8A3B1");
    return widget;
  }

  const state = view.state || defaultState();

  if (isSmall) {
    const h = widget.addText(`日課 NIKKA`);
    h.font = Font.boldSystemFont(11);
    h.textColor = new Color("#F26493");
    widget.addSpacer(6);
    if (view.g) {
      const t1 = widget.addText(`NP: ${view.g.primary}`);
      t1.font = Font.semiboldSystemFont(12);
      t1.textColor = Color.white();
      t1.lineLimit = 1;
    }
    widget.addSpacer(4);
    if (view.v) {
      const t2 = widget.addText(`TV: ${view.v.primary}`);
      t2.font = Font.semiboldSystemFont(12);
      t2.textColor = Color.white();
      t2.lineLimit = 1;
    }
    widget.addSpacer(4);
    if (view.k) {
      const t3 = widget.addText(`KJ: ${view.k.primary}`);
      t3.font = Font.semiboldSystemFont(12);
      t3.textColor = Color.white();
      t3.lineLimit = 1;
    }
    return widget;
  }

  if (!isMedium) {
    const hdr = widget.addStack();
    hdr.layoutHorizontally();
    hdr.centerAlignContent();

    const brand = hdr.addText("日課 NIKKA");
    brand.font = Font.boldSystemFont(11);
    brand.textColor = new Color("#FDF7FA");

    hdr.addSpacer(6);

    const lvlTag = hdr.addText(
      `${state.glvl}/${state.vlvl}/${state.klvl} · ${state.mode === "shuffle" ? "Ngẫu nhiên" : "Tuần tự"}`
    );
    lvlTag.font = Font.mediumSystemFont(10);
    lvlTag.textColor = new Color("#B8A3B1");

    hdr.addSpacer();

    const todayTag = hdr.addText(`Hôm nay ${state.todayCount}`);
    todayTag.font = monoFont(10, true);
    todayTag.textColor = new Color("#F26493");

    widget.addSpacer(8);
  }

  if (view.g) {
    addBar(widget, {
      track: "grammar",
      label: "Ngữ pháp",
      ...view.g,
      compact: isMedium,
      state,
    });
  }

  widget.addSpacer(isMedium ? 5 : 8);

  if (view.v) {
    addBar(widget, {
      track: "vocab",
      label: "Từ vựng",
      ...view.v,
      compact: isMedium,
      state,
    });
  }

  widget.addSpacer(isMedium ? 5 : 8);

  if (view.k) {
    addBar(widget, {
      track: "kanji",
      label: "Kanji",
      ...view.k,
      compact: isMedium,
      state,
    });
  }

  return widget;
}

function buildErrorWidget(err) {
  const w = new ListWidget();
  w.backgroundColor = new Color("#131118");
  w.setPadding(12, 12, 12, 12);
  const t = w.addText("Lỗi Widget Nikka");
  t.font = Font.boldSystemFont(13);
  t.textColor = new Color("#F26493");
  w.addSpacer(4);
  const m = w.addText(String(err && err.message ? err.message : err));
  m.font = Font.systemFont(11);
  m.textColor = Color.white();
  return w;
}

async function run() {
  try {
    const fm = getFileManager();
    const dir = fm.joinPath(fm.documentsDirectory(), FOLDER_NAME);
    if (!fm.fileExists(dir)) {
      fm.createDirectory(dir, true);
    }

    const qp = args.queryParameters || {};

    if (config.runsInWidget && !qp.next && qp.sync !== "1") {
      const cachedView = readJsonLocal(fm, fm.joinPath(dir, VIEW_FILE));
      if (cachedView) {
        const w = buildWidgetFromView(cachedView);
        Script.setWidget(w);
        Script.complete();
        return;
      }
    }

    const state = loadState(fm, dir);
    const pack = await ensurePack(fm, dir, false);

    if (qp.sync === "1") {
      const valid = (v, fb) => (["ALL", "N5", "N4", "N3"].includes(v) ? v : fb);
      if (qp.lvl) {
        state.glvl = valid(qp.lvl, state.glvl);
        state.vlvl = valid(qp.lvl, state.vlvl);
        state.klvl = valid(qp.lvl, state.klvl);
      }
      state.glvl = valid(qp.glvl, state.glvl);
      state.vlvl = valid(qp.vlvl, state.vlvl);
      state.klvl = valid(qp.klvl, state.klvl);

      if (["seq", "shuffle"].includes(qp.mode)) state.mode = qp.mode;
      if (qp.g !== undefined) state.g = Math.max(0, Number(qp.g) || 0);
      if (qp.v !== undefined) state.v = Math.max(0, Number(qp.v) || 0);
      if (qp.k !== undefined) state.k = Math.max(0, Number(qp.k) || 0);
      if (qp.gs !== undefined) state.gs = Number(qp.gs) || state.gs;
      if (qp.vs !== undefined) state.vs = Number(qp.vs) || state.vs;
      if (qp.ks !== undefined) state.ks = Number(qp.ks) || state.ks;
      if (qp.today !== undefined) state.todayCount = Number(qp.today) || state.todayCount;
      saveState(fm, dir, state);

      const view = computeViewSnapshot(pack, state);
      saveViewSnapshot(fm, dir, view);
      const w = buildWidgetFromView(view);
      Script.setWidget(w);
      if (!config.runsInWidget) {
        const a = new Alert();
        a.title = "Đã đồng bộ Widget Nikka";
        a.message = `Ngữ pháp (${state.glvl}) · Từ vựng (${state.vlvl}) · Kanji (${state.klvl}) đã đồng bộ.`;
        a.addAction("Xem trước Widget");
        a.addCancelAction("Xong");
        const res = await a.presentAlert();
        if (res === 0) await w.presentLarge();
      }
      Script.complete();
      return;
    }

    if (qp.next && ["grammar", "vocab", "kanji"].includes(qp.next) && pack) {
      if (qp.next === "grammar") {
        const len = filterPool(pack.g, state.glvl).length || 1;
        state.g = (state.g + 1) % len;
      } else if (qp.next === "vocab") {
        const len = filterPool(pack.v, state.vlvl).length || 1;
        state.v = (state.v + 1) % len;
      } else if (qp.next === "kanji") {
        const len = filterPool(pack.k, state.klvl).length || 1;
        state.k = (state.k + 1) % len;
      }
      state.todayCount += 1;
      saveState(fm, dir, state);

      const view = computeViewSnapshot(pack, state);
      saveViewSnapshot(fm, dir, view);
      const w = buildWidgetFromView(view);
      Script.setWidget(w);
      try {
        if (typeof App !== "undefined" && App.close) App.close();
      } catch (e) {}
      Script.complete();
      return;
    }

    let view = computeViewSnapshot(pack, state);
    saveViewSnapshot(fm, dir, view);
    const widget = buildWidgetFromView(view);
    Script.setWidget(widget);

    if (!config.runsInWidget) {
      const menu = new Alert();
      menu.title = "Nikka JLPT Widget";
      menu.message = pack
        ? `Ngữ pháp: ${state.glvl} · Từ vựng: ${state.vlvl} · Kanji: ${state.klvl}\nThứ tự: ${state.mode === "shuffle" ? "Ngẫu nhiên" : "Tuần tự"}`
        : "Chưa tải được dữ liệu widget-pack.json. Bấm 'Tải lại dữ liệu'.";

      menu.addAction("Xem trước Widget Lớn");
      menu.addAction("Xem trước Widget Vừa");
      menu.addAction(`Cấp Ngữ pháp (hiện: ${state.glvl})`);
      menu.addAction(`Cấp Từ vựng (hiện: ${state.vlvl})`);
      menu.addAction(`Cấp Kanji (hiện: ${state.klvl})`);
      menu.addAction(`Đổi thứ tự (hiện: ${state.mode === "shuffle" ? "Ngẫu nhiên" : "Tuần tự"})`);
      menu.addAction("Tải lại dữ liệu từ Web App");
      menu.addCancelAction("Đóng");

      const lvls = ["ALL", "N5", "N4", "N3"];
      const idx = await menu.presentSheet();
      if (idx === 0) {
        await widget.presentLarge();
      } else if (idx === 1) {
        await buildWidgetFromView(view, "medium").presentMedium();
      } else if (idx === 2) {
        state.glvl = lvls[(lvls.indexOf(state.glvl) + 1) % lvls.length];
        state.g = 0;
        saveState(fm, dir, state);
        view = computeViewSnapshot(pack, state);
        saveViewSnapshot(fm, dir, view);
        const r = buildWidgetFromView(view);
        Script.setWidget(r);
        await r.presentLarge();
      } else if (idx === 3) {
        state.vlvl = lvls[(lvls.indexOf(state.vlvl) + 1) % lvls.length];
        state.v = 0;
        saveState(fm, dir, state);
        view = computeViewSnapshot(pack, state);
        saveViewSnapshot(fm, dir, view);
        const r = buildWidgetFromView(view);
        Script.setWidget(r);
        await r.presentLarge();
      } else if (idx === 4) {
        state.klvl = lvls[(lvls.indexOf(state.klvl) + 1) % lvls.length];
        state.k = 0;
        saveState(fm, dir, state);
        view = computeViewSnapshot(pack, state);
        saveViewSnapshot(fm, dir, view);
        const r = buildWidgetFromView(view);
        Script.setWidget(r);
        await r.presentLarge();
      } else if (idx === 5) {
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
        view = computeViewSnapshot(pack, state);
        saveViewSnapshot(fm, dir, view);
        const r = buildWidgetFromView(view);
        Script.setWidget(r);
        await r.presentLarge();
      } else if (idx === 6) {
        const updated = await ensurePack(fm, dir, true);
        view = computeViewSnapshot(updated, state);
        saveViewSnapshot(fm, dir, view);
        const r = buildWidgetFromView(view);
        Script.setWidget(r);
        await r.presentLarge();
      }
    }

    Script.complete();
  } catch (err) {
    Script.setWidget(buildErrorWidget(err));
    Script.complete();
  }
}

await run();
