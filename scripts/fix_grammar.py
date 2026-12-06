import concurrent.futures
import json
import re
import time
from pathlib import Path
from typing import Any, Dict, List

import requests
from bs4 import BeautifulSoup, Tag

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "public" / "data"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept-Language": "vi-VN,vi;q=0.9,ja;q=0.8,en;q=0.7",
}

EXTRA_BADGES = [
    "Shinkanzen",
    "Mimikara",
    "Soumatome",
    "N5 Nâng cao",
    "N4 Nâng cao",
    "N3 Nâng cao",
    "Bổ xung",
    "Bổ sung",
]


def clean_vi(s: str) -> str:
    if not s:
        return ""
    s = s.replace("\u01a3", "ư").replace("\u01a2", "Ư").replace("\xa0", " ")
    return re.sub(r"[ \t\r\n]+", " ", s).strip()


def clean_tag_spaces(s: str) -> str:
    # Collapse spaces between Japanese characters caused by <ruby> spans
    s = re.sub(
        r"(?<=[\u3040-\u30ff\u4e00-\u9faf])\s+(?=[\u3040-\u30ff\u4e00-\u9faf])",
        "",
        s,
    )
    return s.strip()


def extract_block_lines(el: Tag) -> List[str]:
    clone = BeautifulSoup(str(el), "lxml")
    for rt in clone.find_all(["rt", "rp"]):
        rt.decompose()
    lines: List[str] = []
    # Find leaf block containers
    blocks = clone.find_all(["p", "li", "tr", "h4", "h5", "div"])
    if not blocks:
        txt = clean_tag_spaces(clean_vi(clone.get_text(" ")))
        return [txt] if txt else []

    for b in blocks:
        # Only take leaf blocks (that don't contain other p/li/div blocks)
        if b.find(["p", "li", "tr", "div"]):
            continue
        txt = clean_tag_spaces(clean_vi(b.get_text(" ")))
        if txt and txt not in lines:
            lines.append(txt)

    if not lines:
        for ln in clone.get_text("\n").splitlines():
            t = clean_tag_spaces(clean_vi(ln))
            if t:
                lines.append(t)
    return lines


def parse_examples_from_lines(lines: List[str]) -> List[Dict[str, str]]:
    examples: List[Dict[str, str]] = []
    i = 0
    while i < len(lines) and len(examples) < 5:
        ln = lines[i]
        has_jp = bool(re.search(r"[\u3040-\u30ff\u4e00-\u9faf]", ln))
        # Check inline "JP → VI" on same line
        if has_jp and "→" in ln:
            parts = ln.split("→", 1)
            jp = re.sub(r"^[①②③④⑤⑥⑦⑧⑨⑩\d\.\)\s]+", "", parts[0]).strip()
            vi = parts[1].strip()
            if jp and vi and "Quảng cáo" not in vi:
                examples.append({"jp": jp, "vi": vi})
            i += 1
            continue

        if has_jp and len(ln) > 3 and not ln.startswith(("Cấu trúc", "Ví dụ")):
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
    return examples


def fetch_detail(item: Dict[str, Any]) -> Dict[str, Any]:
    for b in EXTRA_BADGES:
        if b in item.get("meaning", ""):
            item["meaning"] = item["meaning"].replace(b, "").strip()
            if b not in item["tags"] and b not in ("Bổ xung", "Bổ sung"):
                item["tags"].append(b)

    url = item["url"]
    s = requests.Session()
    s.headers.update(HEADERS)

    for attempt in range(3):
        try:
            r = s.get(url, timeout=18)
            r.raise_for_status()
            soup = BeautifulSoup(r.text, "lxml")
            content = soup.select_one(".entry-content")
            if not content:
                return item

            for bad in content.select(
                ".wrap-ads-post, .related-inline-post, .toc_container, script, style, .jp-relatedposts, .row.mb-0"
            ):
                bad.decompose()

            structure_lines: List[str] = []
            usage_lines: List[str] = []
            note_lines: List[str] = []
            examples: List[Dict[str, str]] = []

            cards = content.select(".card, .wp-block-group")
            for card in cards:
                hdr_el = card.select_one(".card-header, h2, h3, .card-title")
                hdr = clean_vi(hdr_el.get_text(" ")) if hdr_el else ""
                hdr_l = hdr.lower()
                if "ngữ pháp đồng nghĩa" in hdr_l or "tổng kết" in hdr_l:
                    continue

                body_el = card.select_one(".card-body") or card
                body_copy = BeautifulSoup(str(body_el), "lxml")
                for h in body_copy.select(".card-header, h2, h3, .card-title"):
                    h.decompose()

                lines = extract_block_lines(body_copy)
                if not lines:
                    continue

                if "cấu trúc" in hdr_l and not structure_lines:
                    structure_lines = lines[:8]
                elif ("cách dùng" in hdr_l or "ý nghĩa" in hdr_l) and not usage_lines:
                    if not hdr_l.startswith(("cách dùng 1", "cách dùng 2")):
                        usage_lines = lines[:10]
                    elif not usage_lines:
                        usage_lines.extend(lines[:6])
                elif ("chú ý" in hdr_l or "lưu ý" in hdr_l) and not note_lines:
                    note_lines = lines[:6]
                elif ("ví dụ" in hdr_l or not hdr) and len(examples) < 5:
                    examples.extend(parse_examples_from_lines(lines))

            # Fallback for non-card posts (e.g. CxSpFirst/CxSpMiddle or plain <p>/<ul>)
            if not structure_lines and not usage_lines:
                all_lines = extract_block_lines(content)
                # Filter out generic intro banner
                all_lines = [
                    ln
                    for ln in all_lines
                    if not ln.startswith(("Cách dùng ", "Mục lục", "Chúc các bạn học tốt"))
                ]
                usage_lines = all_lines[:8]
                if not examples:
                    examples = parse_examples_from_lines(all_lines)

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


def main():
    grammar_path = DATA_DIR / "grammar.json"
    items = json.loads(grammar_path.read_text(encoding="utf-8"))
    print(f"Refining {len(items)} grammar items...")
    results = [None] * len(items)
    with concurrent.futures.ThreadPoolExecutor(max_workers=14) as ex:
        futs = {ex.submit(fetch_detail, it): i for i, it in enumerate(items)}
        done = 0
        for fut in concurrent.futures.as_completed(futs):
            results[futs[fut]] = fut.result()
            done += 1
            if done % 100 == 0 or done == len(items):
                print(f"  Refined {done}/{len(items)}")

    clean_items = [x for x in results if x is not None]
    grammar_path.write_text(
        json.dumps(clean_items, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    pack_path = DATA_DIR / "widget-pack.json"
    pack = json.loads(pack_path.read_text(encoding="utf-8"))
    pack["g"] = [[x["id"], x["level"], x["pattern"], x["meaning"]] for x in clean_items]
    pack_path.write_text(
        json.dumps(pack, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    non_empty = sum(1 for x in clean_items if x["structure"] or x["usage"])
    with_ex = sum(1 for x in clean_items if x["examples"])
    print(f"Done! non_empty={non_empty}/{len(clean_items)}, with_examples={with_ex}/{len(clean_items)}")


if __name__ == "__main__":
    main()
