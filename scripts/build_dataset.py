import concurrent.futures
import json
import re
import time
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import pymupdf
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "data"
OUT_DIR.mkdir(parents=True, exist_ok=True)

PDF_PATH = Path(
    r"C:\Users\ADMIN\.gemini\antigravity\brain\155a3814-cc04-498e-acd4-59893e7629de\.user_uploaded\media_1796591769741_1c96b133.pdf"
)

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept-Language": "vi-VN,vi;q=0.9,ja;q=0.8,en;q=0.7",
}


def clean_vi_text(s: str) -> str:
    if not s:
        return ""
    s = s.replace("\u01a3", "ư").replace("\u01a2", "Ư")
    s = s.replace("\xa0", " ")
    s = re.sub(r"[ \t\r\n]+", " ", s).strip()
    return s


def is_kana_only(s: str) -> bool:
    if not s:
        return False
    stripped = re.sub(r"[\s・〜～、。,.\-()（）/／]+", "", s)
    if not stripped:
        return False
    for ch in stripped:
        code = ord(ch)
        if not (
            (0x3040 <= code <= 0x309F)
            or (0x30A0 <= code <= 0x30FF)
            or code in (0x30FC, 0x3005)
        ):
            return False
    return True


def merge_reading_str(existing: str, extra: str) -> str:
    extra = clean_vi_text(extra).strip(" ;,.-|")
    if not extra or extra in ("-", "–"):
        return existing
    if not existing:
        return extra
    if extra in existing:
        return existing
    if existing.endswith(("-", ";", "、")):
        return f"{existing} {extra}".strip()
    return f"{existing}; {extra}".strip()


def extract_kanji() -> List[Dict[str, Any]]:
    print("Extracting Kanji from PDF...")
    doc = pymupdf.open(str(PDF_PATH))
    level_ranges = [
        ("N5", 0, 8),
        ("N4", 8, 21),
        ("N3", 36, 66),
    ]

    all_kanji: List[Dict[str, Any]] = []

    for level, start_p, end_p in level_ranges:
        entries: List[Dict[str, Any]] = []
        for pno in range(start_p, end_p):
            page = doc[pno]
            tabs = page.find_tables()
            if not tabs.tables:
                continue
            for t in tabs.tables:
                for row in t.rows:
                    vals = [
                        clean_vi_text(
                            page.get_text("text", clip=pymupdf.Rect(c))
                            if c is not None
                            else ""
                        )
                        for c in row.cells
                    ]
                    if len(vals) < 6:
                        continue
                    stt, k_char, hanviet, on_r, kun_r, meaning = [
                        v.strip() for v in vals[:6]
                    ]

                    if (
                        "TỔNG HỢP KANJI" in stt.upper()
                        or "TỔNG HỢP KANJI" in k_char.upper()
                        or (
                            k_char.lower().replace(" ", "") in ("kanji", "")
                            and hanviet.lower().replace(" ", "") in ("âmhán", "amhan")
                        )
                    ):
                        continue
                    if stt.upper() == "STT":
                        continue

                    k_char = k_char.replace(" ", "")
                    if k_char == "ニ":
                        k_char = "二"
                    hanviet = hanviet.strip(" -|")
                    on_r = on_r.strip(" -|")
                    kun_r = kun_r.strip(" -|")
                    meaning = meaning.strip(" -|")
                    if kun_r in ("-", "–"):
                        kun_r = ""
                    if on_r in ("-", "–"):
                        on_r = ""

                    # Continuation of previous entry (merged vertical cell)
                    if not k_char and not hanviet:
                        if entries:
                            prev = entries[-1]
                            prev["on"] = merge_reading_str(prev["on"], on_r)
                            prev["kun"] = merge_reading_str(prev["kun"], kun_r)
                            prev["meaning"] = merge_reading_str(prev["meaning"], meaning)
                        continue

                    # New entry whose glyph appears on the next page (e.g. page 46->47 苦)
                    if not k_char and hanviet:
                        entries.append(
                            {
                                "level": level,
                                "kanji": "",
                                "hanviet": hanviet.upper(),
                                "on": on_r,
                                "kun": kun_r,
                                "meaning": meaning,
                            }
                        )
                        continue

                    # Next row providing the glyph for the pending empty-kanji entry
                    if entries and entries[-1]["kanji"] == "" and not hanviet:
                        prev = entries[-1]
                        prev["kanji"] = k_char
                        prev["on"] = merge_reading_str(prev["on"], on_r)
                        prev["kun"] = merge_reading_str(prev["kun"], kun_r)
                        prev["meaning"] = merge_reading_str(prev["meaning"], meaning)
                        continue

                    # Consecutive duplicate Kanji (e.g. 倍 twice)
                    if entries and entries[-1]["kanji"] == k_char:
                        prev = entries[-1]
                        prev["on"] = merge_reading_str(prev["on"], on_r)
                        prev["kun"] = merge_reading_str(prev["kun"], kun_r)
                        prev["meaning"] = merge_reading_str(prev["meaning"], meaning)
                        continue

                    entries.append(
                        {
                            "level": level,
                            "kanji": k_char,
                            "hanviet": hanviet.upper(),
                            "on": on_r,
                            "kun": kun_r,
                            "meaning": meaning,
                        }
                    )

        seen = set()
        deduped = []
        for item in entries:
            k = item["kanji"]
            if not k or k in seen:
                continue
            seen.add(k)
            item["kun"] = re.sub(r"\s*;\s*", "; ", item["kun"]).strip(" ;")
            item["on"] = re.sub(r"\s*;\s*", "; ", item["on"]).strip(" ;")
            item["meaning"] = re.sub(r"\s+", " ", item["meaning"]).strip(" ;,")
            if item["kanji"] == "顔" and item["meaning"].upper() == "NHAN":
                item["meaning"] = "khuôn mặt"
            if item["kanji"] == "丸" and not item["meaning"]:
                item["meaning"] = "hình tròn, tròn"
            if item["kanji"] == "競" and not item["meaning"]:
                item["meaning"] = "cạnh tranh"
            deduped.append(item)

        for idx, item in enumerate(deduped, 1):
            item["id"] = f"K-{level}-{idx:03d}"
            all_kanji.append(item)
        print(f"  Kanji {level}: {len(deduped)}")

    return all_kanji


def parse_ruby_word_and_reading(html_str: str) -> Tuple[str, str]:
    if not html_str:
        return "", ""
    word_soup = BeautifulSoup(html_str, "lxml")
    for rt in word_soup.find_all("rt"):
        rt.decompose()
    for rp in word_soup.find_all("rp"):
        rp.decompose()
    word_text = clean_vi_text(word_soup.get_text())

    soup = BeautifulSoup(html_str, "lxml")
    for rb in soup.find_all("ruby"):
        rts = rb.find_all("rt")
        if rts:
            rt_txt = "".join(clean_vi_text(r.get_text()) for r in rts)
            for r in rts:
                r.decompose()
            for rp in rb.find_all("rp"):
                rp.decompose()
            rb.replace_with(rt_txt)
        else:
            for rp in rb.find_all("rp"):
                rp.decompose()
            rb.unwrap()
    reading_text = clean_vi_text(soup.get_text())

    if reading_text == word_text and not is_kana_only(word_text):
        reading_text = ""

    return word_text, reading_text


def clean_html_plain(html_str: str) -> str:
    if not html_str:
        return ""
    soup = BeautifulSoup(html_str, "lxml")
    for rt in soup.find_all("rt"):
        rt.decompose()
    for rp in soup.find_all("rp"):
        rp.decompose()
    return clean_vi_text(soup.get_text(" "))


def extract_vocab() -> List[Dict[str, Any]]:
    print("Extracting Vocabulary from DungMori...")
    s = requests.Session()
    s.headers.update({**HEADERS, "Referer": "https://dungmori.com/vocabulary"})
    courses = [("N5", 39), ("N4", 40), ("N3", 44)]
    all_vocab: List[Dict[str, Any]] = []

    for level, cid in courses:
        r = s.get(
            "https://dungmori.com/vocabulary/get-flashcard-by-course",
            params={"course_id": cid},
            timeout=30,
        )
        r.raise_for_status()
        payload = r.json()
        raw_list = payload.get("data", [])
        level_items = []

        for idx, row in enumerate(raw_list, 1):
            val_raw = row.get("value")
            if isinstance(val_raw, str):
                try:
                    val = json.loads(val_raw)
                except Exception:
                    continue
            elif isinstance(val_raw, dict):
                val = val_raw
            else:
                continue

            word, reading = parse_ruby_word_and_reading(val.get("word") or "")
            if not word:
                continue

            meaning_raw = val.get("meaning") or ""
            m_soup = BeautifulSoup(str(meaning_raw), "lxml")
            p_tags = [clean_vi_text(p.get_text(" ")) for p in m_soup.find_all("p")]
            p_tags = [p for p in p_tags if p]

            if p_tags:
                if not reading and len(p_tags) >= 2 and is_kana_only(p_tags[0]):
                    reading = p_tags[0]
                    meaning = " · ".join(p_tags[1:])
                else:
                    meaning = " · ".join(p_tags)
            else:
                meaning = clean_vi_text(m_soup.get_text(" "))

            if not reading and is_kana_only(word):
                reading = word

            pos = clean_vi_text(str(val.get("word_type") or ""))
            hanviet = clean_vi_text(str(val.get("kanji_meaning") or "")).upper()

            audio_path = val.get("audio")
            audio_url = (
                f"https://vn.dungmori.com/audio/{audio_path.lstrip('/')}"
                if audio_path
                else None
            )

            ex_raw = val.get("example") or []
            ex_vi_raw = val.get("meaning_example") or []
            if isinstance(ex_raw, str):
                ex_raw = [{"example": ex_raw}]
            if isinstance(ex_vi_raw, str):
                ex_vi_raw = [{"meaning": ex_vi_raw}]

            examples = []
            for i in range(min(3, len(ex_raw))):
                item_ex = ex_raw[i]
                ex_html = (
                    item_ex.get("example", "")
                    if isinstance(item_ex, dict)
                    else str(item_ex)
                )
                ex_jp, ex_reading = parse_ruby_word_and_reading(ex_html)
                ex_audio_path = (
                    item_ex.get("audio") if isinstance(item_ex, dict) else None
                )
                ex_audio = (
                    f"https://vn.dungmori.com/audio/{ex_audio_path.lstrip('/')}"
                    if ex_audio_path
                    else None
                )
                vi_text = ""
                if i < len(ex_vi_raw):
                    mv = ex_vi_raw[i]
                    mv_html = (
                        mv.get("meaning")
                        or mv.get("meaning_example")
                        or mv.get("text")
                        or ""
                        if isinstance(mv, dict)
                        else str(mv)
                    )
                    vi_text = clean_html_plain(mv_html)
                if ex_jp:
                    examples.append(
                        {
                            "jp": ex_jp,
                            "reading": ex_reading,
                            "vi": vi_text,
                            "audio": ex_audio,
                        }
                    )

            level_items.append(
                {
                    "id": f"V-{level}-{idx:04d}",
                    "level": level,
                    "word": word,
                    "reading": reading,
                    "pos": pos,
                    "meaning": meaning,
                    "hanviet": hanviet,
                    "audio": audio_url,
                    "examples": examples,
                }
            )

        all_vocab.extend(level_items)
        print(f"  Vocab {level}: {len(level_items)}")

    return all_vocab


def parse_grammar_title(raw_title: str) -> Tuple[str, str, List[str]]:
    title = clean_vi_text(raw_title)
    title = re.sub(r"^\d{1,3}\s*", "", title)

    tags: List[str] = []
    for badge in [
        "Shinkanzen",
        "Mimikara",
        "Soumatome",
        "N5 Nâng cao",
        "N4 Nâng cao",
        "N3 Nâng cao",
    ]:
        if badge in title:
            tags.append(badge)
            title = title.replace(badge, "")

    m_brk = re.match(r"^\[([^\]]+)\]\s*(.*)$", title)
    if m_brk:
        title = m_brk.group(2).strip()
    else:
        title = re.sub(r"^Ngữ\s*Pháp\s*N\d\s*[:：\-]?\s*", "", title, flags=re.I)

    title = title.strip()
    if "：" in title:
        parts = title.split("：", 1)
        pattern, meaning = parts[0].strip(), parts[1].strip()
    elif ":" in title:
        parts = title.split(":", 1)
        pattern, meaning = parts[0].strip(), parts[1].strip()
    else:
        pattern, meaning = title, ""

    return pattern or title, meaning, tags


def extract_grammar_detail(item: Dict[str, Any]) -> Dict[str, Any]:
    url = item["url"]
    session = requests.Session()
    session.headers.update(HEADERS)

    for attempt in range(3):
        try:
            r = session.get(url, timeout=18)
            r.raise_for_status()
            soup = BeautifulSoup(r.text, "lxml")
            content = soup.select_one(".entry-content")
            if not content:
                return item

            for bad in content.select(
                ".wrap-ads-post, .related-inline-post, .toc_container, script, style, .jp-relatedposts"
            ):
                bad.decompose()

            structure_lines: List[str] = []
            usage_lines: List[str] = []
            note_lines: List[str] = []
            examples: List[Dict[str, str]] = []

            for card in content.select(".card, .wp-block-group"):
                hdr_el = card.select_one(".card-header, h2, h3, .card-title")
                hdr = clean_vi_text(hdr_el.get_text(" ")) if hdr_el else ""
                hdr_l = hdr.lower()
                body_el = card.select_one(".card-body") or card
                body_soup = BeautifulSoup(str(body_el), "lxml")
                if hdr_el:
                    for h in body_soup.select(".card-header, h2, h3, .card-title"):
                        h.decompose()

                for rt in body_soup.find_all("rt"):
                    rt.decompose()
                for rp in body_soup.find_all("rp"):
                    rp.decompose()

                lines = [
                    clean_vi_text(ln)
                    for ln in body_soup.get_text("\n").splitlines()
                    if clean_vi_text(ln)
                ]

                if "cấu trúc" in hdr_l and not structure_lines:
                    structure_lines = lines[:8]
                elif ("cách dùng" in hdr_l or "ý nghĩa" in hdr_l) and not usage_lines:
                    if not hdr_l.startswith(("cách dùng 1", "cách dùng 2")):
                        usage_lines = lines[:10]
                    elif not usage_lines:
                        usage_lines.extend(lines[:6])
                elif ("chú ý" in hdr_l or "lưu ý" in hdr_l) and not note_lines:
                    note_lines = lines[:6]
                elif "ví dụ" in hdr_l or not hdr:
                    i = 0
                    while i < len(lines) and len(examples) < 5:
                        ln = lines[i]
                        has_jp = bool(re.search(r"[\u3040-\u30ff\u4e00-\u9faf]", ln))
                        if has_jp and len(ln) > 2:
                            jp = re.sub(r"^[①②③④⑤⑥⑦⑧⑨⑩\d\.\)\s]+", "", ln).strip()
                            vi = ""
                            if i + 1 < len(lines):
                                nxt = lines[i + 1]
                                if nxt.startswith(("→", "->", "⇒")):
                                    vi = nxt.lstrip("→->⇒ ").strip()
                                    i += 1
                                elif not re.search(r"[\u3040-\u30ff\u4e00-\u9faf]", nxt):
                                    vi = nxt
                                    i += 1
                            if jp and vi and "Quảng cáo" not in vi:
                                examples.append({"jp": jp, "vi": vi})
                        i += 1

            if not structure_lines and not usage_lines:
                paras = [
                    clean_vi_text(p.get_text(" "))
                    for p in content.find_all(["p", "li"])
                    if clean_vi_text(p.get_text(" "))
                ]
                usage_lines = paras[:5]

            item["structure"] = "\n".join(structure_lines)
            item["usage"] = "\n".join(usage_lines)
            item["note"] = "\n".join(note_lines)
            item["examples"] = examples[:5]

            if not item["meaning"] and usage_lines:
                item["meaning"] = usage_lines[0][:120]

            return item
        except Exception:
            time.sleep(0.5 * (attempt + 1))

    return item


def extract_grammar() -> List[Dict[str, Any]]:
    print("Extracting Grammar index from TiengNhatDonGian...")
    series = [
        ("N5", "https://www.tiengnhatdongian.com/series/tong-hop-ngu-phap-n5/", "ol.list a"),
        ("N4", "https://www.tiengnhatdongian.com/series/tong-hop-ngu-phap-n4/", "ol.list a"),
        ("N3", "https://www.tiengnhatdongian.com/series/tong-hop-ngu-phap-n3/", "section.panel .list a"),
    ]

    raw_items: List[Dict[str, Any]] = []
    seen_urls = set()

    for level, url, selector in series:
        r = requests.get(url, headers=HEADERS, timeout=20)
        r.raise_for_status()
        soup = BeautifulSoup(r.text, "lxml")
        links = soup.select(selector)
        count_lvl = 0
        for a in links:
            href = a.get("href", "").strip()
            txt = clean_vi_text(a.get_text(" "))
            if not href or not txt:
                continue
            if "bang-chu-cai" in href or "cach-doc-bang-chu-cai" in href:
                continue
            if href in seen_urls:
                continue
            seen_urls.add(href)
            count_lvl += 1
            pattern, meaning, tags = parse_grammar_title(txt)
            raw_items.append(
                {
                    "id": f"G-{level}-{count_lvl:03d}",
                    "level": level,
                    "pattern": pattern,
                    "title": txt,
                    "meaning": meaning,
                    "structure": "",
                    "usage": "",
                    "note": "",
                    "examples": [],
                    "tags": tags,
                    "url": href,
                }
            )
        print(f"  Grammar index {level}: {count_lvl} items")

    print(f"Fetching {len(raw_items)} grammar detail pages...")
    results: List[Optional[Dict[str, Any]]] = [None] * len(raw_items)
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex:
        fut_to_idx = {
            ex.submit(extract_grammar_detail, item): idx
            for idx, item in enumerate(raw_items)
        }
        done = 0
        for fut in concurrent.futures.as_completed(fut_to_idx):
            idx = fut_to_idx[fut]
            results[idx] = fut.result()
            done += 1
            if done % 100 == 0 or done == len(raw_items):
                print(f"  Grammar details fetched: {done}/{len(raw_items)}")

    return [x for x in results if x is not None]


def main():
    kanji = extract_kanji()
    vocab = extract_vocab()
    grammar = extract_grammar()

    with open(OUT_DIR / "kanji.json", "w", encoding="utf-8") as f:
        json.dump(kanji, f, ensure_ascii=False, separators=(",", ":"))
    with open(OUT_DIR / "vocab.json", "w", encoding="utf-8") as f:
        json.dump(vocab, f, ensure_ascii=False, separators=(",", ":"))
    with open(OUT_DIR / "grammar.json", "w", encoding="utf-8") as f:
        json.dump(grammar, f, ensure_ascii=False, separators=(",", ":"))

    widget_pack = {
        "meta": {
            "counts": {
                "grammar": len(grammar),
                "vocab": len(vocab),
                "kanji": len(kanji),
            }
        },
        "g": [[x["id"], x["level"], x["pattern"], x["meaning"]] for x in grammar],
        "v": [
            [x["id"], x["level"], x["word"], x["reading"], x["meaning"], x["pos"]]
            for x in vocab
        ],
        "k": [
            [
                x["id"],
                x["level"],
                x["kanji"],
                x["hanviet"],
                x["on"],
                x["kun"],
                x["meaning"],
            ]
            for x in kanji
        ],
    }
    with open(OUT_DIR / "widget-pack.json", "w", encoding="utf-8") as f:
        json.dump(widget_pack, f, ensure_ascii=False, separators=(",", ":"))

    print("\n=== BUILD SUMMARY ===")
    for fname in ["kanji.json", "vocab.json", "grammar.json", "widget-pack.json"]:
        sz = (OUT_DIR / fname).stat().st_size / 1024
        print(f"  {fname}: {sz:.1f} KB")

    for name, arr in [("kanji", kanji), ("vocab", vocab), ("grammar", grammar)]:
        by_lvl = {}
        for x in arr:
            by_lvl[x["level"]] = by_lvl.get(x["level"], 0) + 1
        print(f"  {name} counts: {by_lvl} (total={len(arr)})")


if __name__ == "__main__":
    main()
