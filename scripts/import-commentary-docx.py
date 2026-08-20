#!/usr/bin/env python3
"""Import user-provided Mengcan commentary into passage-aligned JSON.

The supplied DOCX is a compilation exported from web pages.  It contains
navigation, recommendations, and duplicated material, so only the known
commentary ranges are considered.  Commentary is attached only when a sutra
passage can be matched to a source quotation in the same chapter context.
"""

from __future__ import annotations

import argparse
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

from docx import Document


BOOKS = {
    "vows": {
        "data": "app/data/ksitigarbha-vows.json",
        "range": (26, 2155),
    },
    "divination": {
        "data": "app/data/divination-sutra.json",
        "range": (2155, 4210),
    },
    "ten-wheels": {
        "data": "app/data/ten-wheels.json",
        # The updated user document contains a primary compilation followed by
        # several complementary source exports. Keeping the whole third part
        # lets the monotonic matcher fill passages missing from an earlier
        # export while ignoring repeated chapters.
        "range": (4210, 18394),
    },
}

NAVIGATION_PATTERNS = (
    re.compile(r"^上一页.*下一页$"),
    re.compile(r"^上篇："),
    re.compile(r"^播放\s+倍速"),
    re.compile(r"^\d+:\d+\s*/\s*\d+:\d+"),
    re.compile(r"^占察善恶业报经\d+$"),
    re.compile(r"^更多最新文章"),
    re.compile(r"^https?://", re.IGNORECASE),
    re.compile(r"^(上一篇|下一篇)[：:]"),
    re.compile(r"^(相关阅读|相关推荐|推荐阅读|猜你喜欢)[：:]?"),
    re.compile(r"^京ICP备"),
    re.compile(r"^分享到"),
    re.compile(r"^－－.*(学佛|佛教).*$"),
)


def normalize(text: str) -> str:
    text = unicodedata.normalize("NFKC", text)
    normalized = "".join(
        char for char in text if "\u4e00" <= char <= "\u9fff" or char.isdigit()
    )
    return (
        normalized.replace("祗", "祇")
        .replace("著", "着")
        .replace("瞋", "嗔")
        .replace("苾刍", "比丘")
    )


def is_navigation(text: str) -> bool:
    compact = re.sub(r"\s+", "", text)
    # The exported pages use several pagination layouts, sometimes with
    # non-breaking spaces or article titles inserted between both labels.
    if "上一页" in compact and "下一页" in compact:
        return True
    if (
        ("上一页" in compact or "下一页" in compact)
        and len(re.findall(r"\d+", text)) >= 3
    ):
        return True
    return any(pattern.search(text) for pattern in NAVIGATION_PATTERNS)


def build_ngram_index(source: list[tuple[int, str, str]], size: int = 8):
    index: dict[str, list[int]] = defaultdict(list)
    for offset, (_, raw, normalized) in enumerate(source):
        if len(normalized) < size or is_navigation(raw):
            continue
        seen: set[str] = set()
        for start in range(len(normalized) - size + 1):
            gram = normalized[start : start + size]
            if gram not in seen:
                index[gram].append(offset)
                seen.add(gram)
    return index


def match_score(target: str, source: str) -> float:
    if not target or not source:
        return 0
    if target in source:
        return 4 + min(len(target), 160) / 160
    if source in target and len(source) >= 10:
        return 3 + min(len(source), 120) / 120

    prefix = 0
    for left, right in zip(target, source):
        if left != right:
            break
        prefix += 1
    containment = 0
    for size in (32, 24, 18, 14, 10):
        if len(target) >= size and target[:size] in source:
            containment = size
            break
    return prefix / 20 + containment / 20


def find_anchors(
    passages: list[dict[str, str]],
    source: list[tuple[int, str, str]],
) -> dict[int, int]:
    ngram_index = build_ngram_index(source)
    anchors: dict[int, int] = {}
    last_source_offset = -1

    for passage_offset, passage in enumerate(passages):
        target = normalize(passage["text"])
        # Very short quotations such as “善哉” or “世尊” are too ambiguous
        # in a long lecture and can jump the monotonic alignment forward.
        if len(target) < 10 and target not in {"如是我闻"}:
            continue

        candidate_offsets: set[int] = set()
        gram_size = min(8, len(target))
        if gram_size == 8:
            for start in (0, 4, 8, 16):
                if start + 8 <= len(target):
                    candidate_offsets.update(ngram_index.get(target[start : start + 8], []))
        else:
            needle = target[:gram_size]
            candidate_offsets.update(
                offset
                for offset, (_, _, normalized) in enumerate(source)
                if needle in normalized
            )

        best_offset = None
        best_score = 0.0
        for source_offset in sorted(candidate_offsets):
            if source_offset < last_source_offset:
                continue
            score = match_score(target, source[source_offset][2])
            raw = source[source_offset][1].lstrip()
            if source[source_offset][2].startswith(target):
                score += 1
            if raw.startswith(("“", "‘", "「", "『", "【")):
                score += 0.2
            if score > best_score + 0.02 or (
                abs(score - best_score) <= 0.02
                and (best_offset is None or source_offset < best_offset)
            ):
                best_score = score
                best_offset = source_offset

        if best_offset is not None and best_score >= 0.62:
            anchors[passage_offset] = best_offset
            last_source_offset = best_offset

    return anchors


def collect_commentary(
    source: list[tuple[int, str, str]],
    start: int,
    end: int,
    max_paragraphs: int = 80,
) -> list[str]:
    paragraphs: list[str] = []
    for _, raw, _ in source[start + 1 : end]:
        if is_navigation(raw):
            break
        if not raw or len(raw) > 0 and raw.startswith(("更多最新文章", "分享到手机")):
            continue
        paragraphs.append(raw)
        # A unit is the explanation immediately following one quoted scripture
        # passage. Very large gaps indicate that a later duplicate export was
        # chosen as the next anchor; never absorb whole chapters across it.
        if len(paragraphs) >= max_paragraphs:
            break
    return paragraphs


def import_book(
    root: Path,
    key: str,
    paragraphs: list[str],
    config: dict,
) -> tuple[dict, dict]:
    data = json.loads((root / config["data"]).read_text(encoding="utf-8"))
    range_start, range_end = config["range"]
    source = [
        (index, paragraphs[index], normalize(paragraphs[index]))
        for index in range(range_start, min(range_end, len(paragraphs)))
        if paragraphs[index]
    ]

    entries: dict[str, dict] = {}
    units: dict[str, dict] = {}
    direct_count = 0
    contextual_count = 0

    # Align each chapter independently. The supplied compilation contains
    # several sites' exports which restart from chapter one. A single global
    # monotonic pass would follow those duplicates to the end of the document
    # and leave later volumes unmatched even though their text is present.
    for chapter in data["chapters"]:
        passages = [
            {
                **passage,
                "chapterId": chapter["id"],
            }
            for passage in chapter["paragraphs"]
        ]
        anchors = find_anchors(passages, source)
        ordered = sorted(anchors.items())
        grouped: list[dict] = []
        for passage_offset, source_offset in ordered:
            if grouped and grouped[-1]["sourceOffset"] == source_offset:
                grouped[-1]["passageOffsets"].append(passage_offset)
            else:
                grouped.append(
                    {
                        "sourceOffset": source_offset,
                        "passageOffsets": [passage_offset],
                    }
                )

        for position, group in enumerate(grouped):
            source_offset = group["sourceOffset"]
            passage_offsets = group["passageOffsets"]
            passage_offset = passage_offsets[0]
            next_source = (
                grouped[position + 1]["sourceOffset"]
                if position + 1 < len(grouped)
                else len(source)
            )
            commentary = collect_commentary(source, source_offset, next_source)
            if not commentary:
                continue

            unit_id = f"{key}:{source[source_offset][0] + 1}"
            units[unit_id] = {
                "paragraphs": commentary,
                "sourceParagraph": source[source_offset][0] + 1,
            }
            next_passage = (
                grouped[position + 1]["passageOffsets"][0]
                if position + 1 < len(grouped)
                else len(passages)
            )
            direct_offsets = set(passage_offsets)
            for target_offset in range(passage_offset, next_passage):
                passage = passages[target_offset]
                entry_key = f"{key}:{passage['id']}"
                entries[entry_key] = {
                    "unit": unit_id,
                    "alignment": "direct"
                    if target_offset in direct_offsets
                    else "context",
                }
                if target_offset in direct_offsets:
                    direct_count += 1
                else:
                    contextual_count += 1

        # The lecture source often quotes a long scripture block once and then
        # explains several of our smaller UI passages together. Extend the
        # nearest reliable unit inside this chapter to every remaining passage;
        # never cross a chapter/volume boundary. These entries are explicitly
        # marked as contextual rather than pretending to be word-for-word
        # anchors.
        mapped_offsets = [
            offset
            for offset, passage in enumerate(passages)
            if f"{key}:{passage['id']}" in entries
        ]
        if mapped_offsets:
            for target_offset, passage in enumerate(passages):
                entry_key = f"{key}:{passage['id']}"
                if entry_key in entries:
                    continue
                nearest_offset = min(
                    mapped_offsets,
                    key=lambda offset: (abs(offset - target_offset), offset),
                )
                nearest_passage = passages[nearest_offset]
                nearest_entry = entries[f"{key}:{nearest_passage['id']}"]
                entries[entry_key] = {
                    "unit": nearest_entry["unit"],
                    "alignment": "context",
                }
                contextual_count += 1

    stats = {
        "chapters": len(data["chapters"]),
        "passages": sum(len(chapter["paragraphs"]) for chapter in data["chapters"]),
        "direct": direct_count,
        "context": contextual_count,
        "available": len(entries),
    }
    return entries, units, stats


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("docx", type=Path)
    parser.add_argument(
        "--root",
        type=Path,
        default=Path(__file__).resolve().parents[1],
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("app/data/mengcan-commentary.json"),
    )
    args = parser.parse_args()

    document = Document(args.docx)
    paragraphs = [paragraph.text.strip() for paragraph in document.paragraphs]
    all_entries: dict[str, dict] = {}
    all_units: dict[str, dict] = {}
    all_stats: dict[str, dict] = {}

    for key, config in BOOKS.items():
        entries, units, stats = import_book(args.root, key, paragraphs, config)
        all_entries.update(entries)
        all_units.update(units)
        all_stats[key] = stats

    output = {
        "source": {
            "title": "地藏三经：原文与白话文对照",
            "speaker": "梦参长老讲解",
            "providedFile": args.docx.name,
            "note": "由用户提供的授权底本导入；已排除可识别的网页导航与推荐内容。",
        },
        "stats": all_stats,
        "units": all_units,
        "entries": all_entries,
    }
    destination = args.root / args.out
    destination.write_text(
        json.dumps(output, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(json.dumps(all_stats, ensure_ascii=False, indent=2))
    print(f"wrote {destination} ({destination.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
