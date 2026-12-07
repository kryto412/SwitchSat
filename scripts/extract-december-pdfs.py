"""
Reads the two December 2026 question-book PDFs (first layout only: one question per page) and writes
data/december-parsed.json plus PNG crops (public/uploads/dec) for questions that cannot be shown as text.
Nothing here touches the database.
  python -I -W ignore scripts/extract-december-pdfs.py
The correct choice is the one drawn on a pale green box; typed answers follow "Answer | Javob".
Raised numbers (powers) are real superscript spans in the PDF, so they are rebuilt as KaTeX, not guessed.
Questions with stacked fractions, graphs, tables or labels are cropped as images; the green box is
repainted like its neighbours so the picture does not show the answer.
"""
import json
import os
import re
import sys
import unicodedata

import fitz

sys.stdout.reconfigure(encoding="utf-8")

DOWNLOADS = r"C:/Users/VICTUS/Downloads/Telegram Desktop/"
OUT_DIR = "public/uploads/dec"
SCALE = 2.2
BOOKS = [
    # file, section, first page, last page (1-based, inclusive) of the first layout, expected questions
    ("December EBRW 2026.pdf", "RW", 2, 300, 292),
    ("December SAT Math 2026.pdf", "MATH", 2, 288, 282),
]
INNER_GREEN = (0.894, 0.957, 0.906)
HEADINGS = {"Reading and Writing", "Algebra", "Advanced Math", "Problem Solving", "Geometry"}
CHROME = re.compile(r"^(@satuzbekistan|English \| All Questions|Math \| All Questions|SAT Reading and Writing|SAT Math Practice|\d+ questions|Online kurslarga.*)$")
RW_FIGURE = re.compile(r"\b(table|graph|chart|figure|diagram|scatterplot)\b", re.I)
FIGURE_WORDS = re.compile(r"\b(graph|scatterplot|table|figure|diagram|histogram|bar chart|shown|above|below|triangle|circle)\b", re.I)


def near(color, target, tol=0.02):
    return color is not None and all(abs(a - b) < tol for a, b in zip(color, target))


def line_text(spans):
    out = ""
    for s in spans:
        t = s["text"]
        if s["flags"] & 1 and t.strip():
            out += "^{" + t.strip() + "}"
        else:
            out += t
    return out


def page_lines(page):
    """All text lines of a page with box, text and whether a green answer box is behind them."""
    greens = [fitz.Rect(d["rect"]) for d in page.get_drawings() if near(d.get("fill"), INNER_GREEN) and d["rect"].width > 100]
    lines = []
    for b in page.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            text = line_text(l["spans"]).strip()
            if not text:
                continue
            x0, y0, x1, y1 = l["bbox"]
            yc = (y0 + y1) / 2
            lines.append({"text": text, "x0": x0, "x1": x1, "y0": y0, "y1": y1, "yc": yc,
                          "green": any(g.y0 - 1 <= yc <= g.y1 + 1 and g.x0 - 2 <= x0 and x1 <= g.x1 + 2 for g in greens)})
    return lines, greens


def underlines(page):
    out = []
    for d in page.get_drawings():
        r = d["rect"]
        if d["type"] == "s" and r.height < 0.5 and 10 < r.width < 120 and d.get("color") and max(d["color"]) < 0.3:
            out.append((r.x0, r.x1, r.y0))
    return out


def rows_of(lines, blanks):
    """Merge lines that sit on the same visual row; put ___ where a blank line is drawn."""
    rows = []
    for l in sorted(lines, key=lambda l: (l["yc"], l["x0"])):
        if rows and abs(rows[-1]["yc"] - l["yc"]) < 3:
            rows[-1]["parts"].append(l)
        else:
            rows.append({"yc": l["yc"], "parts": [l]})
    result = []
    for r in rows:
        parts = sorted(r["parts"], key=lambda p: p["x0"])
        y0 = min(p["y0"] for p in parts)
        y1 = max(p["y1"] for p in parts)
        items = [(p["x0"], p["text"]) for p in parts]
        for (bx0, bx1, by) in blanks:
            if y0 - 1 <= by <= y1 + 3:
                items.append(((bx0 + bx1) / 2, "___"))
        items.sort(key=lambda i: i[0])
        text = " ".join(t for _, t in items)
        labels = [(p["text"][0], p["green"]) for p in parts if re.match(r"^[A-D]\)( |$)", p["text"])]
        result.append({"text": text, "yc": r["yc"], "y0": y0, "y1": y1, "green": any(p["green"] for p in parts), "labels": labels,
                       "x0": min(p["x0"] for p in parts)})
    return result


def glue_powers(text):
    """x^{2} -> $x^{2}$, (a+b)^{2} -> $(a+b)^{2}$; currency dollars are escaped first."""
    text = text.replace("$", "\\$")
    text = re.sub(r"(\([^()]*\)|[A-Za-z0-9.]+)\^\{([^}]*)\}", lambda m: f"${m.group(1)}^{{{m.group(2)}}}$", text)
    return text


def clean(text):
    text = unicodedata.normalize("NFKC", text)
    text = re.sub(r"([θπφ])(?=[A-Za-z])", r"\1 ", text)
    return re.sub(r"\s+", " ", text).strip()


def complexity(rows, section):
    """Reasons the question must be an image instead of text."""
    reasons = set()
    for r in rows:
        t = r["text"]
        if re.match(r"^[A-D]\)( |$)", t) or t == "Answer | Javob":
            continue
        if re.search(r"(^|[\s(=+\-−])\^\{", t) or re.search(r"\^\{[^}]*\}\^\{", t):
            reasons.add("stack")
        if len(t) <= 3 and t not in (".", ",", "?", "___"):
            reasons.add("tiny")
    for r in rows:
        if re.match(r"^[A-D]\) .*\^\{[^}]*\}$", r["text"]) or re.match(r"^[A-D]\) \^\{", r["text"]):
            reasons.add("stack")
    return sorted(reasons)


BORDER = (46, 125, 70)        # green frame of the answer box
FILL = (228, 244, 231)        # green inside of the answer box
PLAIN_BORDER = (190, 216, 225)  # frame of the other choices
LABEL_SELECTED = (19, 60, 36)   # dark green "B)" letter of the answer box
LABEL_PLAIN = (17, 86, 106)     # teal letter of the other choices
BODY_PLAIN = (20, 44, 54)       # text of the other choices


def _on_line(p, a, b, tol=7):
    """If p lies on the straight blend between colours a and b, return the blend position t (0 at a), else None."""
    d = [b[i] - a[i] for i in range(3)]
    k = max(range(3), key=lambda i: abs(d[i]))
    t = (p[k] - a[k]) / d[k]
    if not -0.02 <= t <= 1.02:
        return None
    return t if all(abs(a[i] + t * d[i] - p[i]) <= tol for i in range(3)) else None


def recolor(pix, rect):
    """Repaint the green answer box like the other choice boxes (blue-grey frame, white inside)."""
    x0, y0, x1, y1 = [int(v * SCALE) for v in (rect.x0, rect.y0, rect.x1, rect.y1)]
    for y in range(max(0, y0 - 3), min(pix.height, y1 + 4)):
        for x in range(max(0, x0 - 3), min(pix.width, x1 + 4)):
            p = pix.pixel(x, y)
            if all(abs(p[i] - FILL[i]) <= 4 for i in range(3)):
                pix.set_pixel(x, y, (255, 255, 255))
                continue
            done = False
            # The letter keeps the teal of other letters; the choice text gets the normal text colour.
            text_dst = LABEL_PLAIN if x < x0 + int(26 * SCALE) else BODY_PLAIN
            for src, dst in ((BORDER, PLAIN_BORDER), (LABEL_SELECTED, text_dst)):
                for end in ((255, 255, 255), FILL):
                    t = _on_line(p, src, end)
                    if t is not None:
                        # The green frame is 0.8 pt wide and the others 0.5 pt, so the frame is also lightened.
                        weight = 0.6 if src == BORDER else 1.0
                        pix.set_pixel(x, y, tuple(round(255 - (255 - (dst[i] + t * (255 - dst[i]))) * weight) for i in range(3)))
                        done = True
                        break
                if done:
                    break


def crop_question(doc, parts, name):
    """parts: [(page index, y0, y1, greenRects)] stacked into one PNG."""
    pixes = []
    for pno, y0, y1, greens in parts:
        page = doc[pno]
        clip = fitz.Rect(20, y0, 575, y1)
        pix = page.get_pixmap(matrix=fitz.Matrix(SCALE, SCALE), clip=clip, alpha=False)
        for g in greens:
            if g.y1 > y0 and g.y0 < y1:
                # rect in pixmap coordinates
                local = fitz.Rect(g.x0 - 20, g.y0 - y0, g.x1 - 20, g.y1 - y0)
                recolor(pix, local)
        pixes.append(pix)
    if len(pixes) == 1:
        pix = pixes[0]
    else:
        pix = fitz.Pixmap(fitz.csRGB, fitz.IRect(0, 0, max(p.width for p in pixes), sum(p.height for p in pixes)), False)
        pix.clear_with(255)
        y = 0
        for p in pixes:
            p.set_origin(0, y)
            pix.copy(p, p.irect)
            y += p.height
    s = pix.samples
    if s[0::3] == s[1::3] == s[2::3]:
        pix = fitz.Pixmap(fitz.csGRAY, pix)
    path = f"{OUT_DIR}/{name}.png"
    pix.save(path)
    return path


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    result = []
    flags = {"answer": [], "choices": []}
    for file, section, first, last, expected in BOOKS:
        doc = fitz.open(DOWNLOADS + file)
        questions = []
        current = None
        for pno in range(first - 1, last):
            page = doc[pno]
            lines, greens = page_lines(page)
            texts = [l["text"] for l in lines]
            heading = next((k for k, t in enumerate(texts) if t == "Mark for Review"), None)
            cont = next((k for k, t in enumerate(texts) if re.match(r"Q\d+\s*\S\s*Davomi", t)), None)
            if heading is not None:
                num = int(texts[heading - 2])
                label = texts[heading - 1]
                assert label in HEADINGS, (pno + 1, label)
                current = {"number": num, "section": section, "label": label, "page": pno + 1, "pages": [], "rows": [],
                           "key": f"{'RW' if section == 'RW' else 'MATH'}-{len(questions) + 1:03d}"}
                questions.append(current)
                top = lines[heading]["y1"] + 6
                skip = {id(lines[heading]), id(lines[heading - 1]), id(lines[heading - 2])}
            elif cont is not None:
                assert current and int(re.match(r"Q(\d+)", texts[cont]).group(1)) == current["number"], (pno + 1, texts[cont])
                top = lines[cont]["y1"] + 10
                skip = {id(lines[cont])}
            else:
                raise SystemExit(f"Page {pno + 1}: no question heading")
            bars = [d["rect"].y1 for d in page.get_drawings() if near(d.get("fill"), (0.906, 0.953, 0.969)) and d["rect"].width > 500 and d["rect"].y0 < 100 and d["rect"].height < 40]
            if bars:
                top = max(top, max(bars) + 4)
            body = []
            bottom = 805
            for l in lines:
                if id(l) in skip or CHROME.match(l["text"]) or l["yc"] < top:
                    continue
                if l["yc"] > 805:
                    continue
                if l["text"].startswith("Termins"):
                    bottom = min(bottom, l["y0"] - 9)
                    continue
                body.append(l)
            body = [l for l in body if l["yc"] < bottom]
            ans = next((l for l in body if l["text"] == "Answer | Javob"), None)
            if ans:
                bottom = min(bottom, ans["y0"] - 3)
            if not ans and not any(l["text"].startswith("Termins") for l in lines):
                # No notes box on this page: stop at the last thing drawn, not at the page foot.
                ends = [l["y1"] for l in body] + [d["rect"].y1 for d in page.get_drawings() if top - 2 <= d["rect"].y0 < 800 and d["rect"].y1 < 806 and d["rect"].height < 700]
                if ends:
                    bottom = min(bottom, max(ends) + 8)
            blanks = [b for b in underlines(page) if top <= b[2] <= bottom]
            current["rows"] += rows_of(body, blanks)
            current["pages"].append((pno, top, bottom, [g for g in greens]))
        assert len(questions) == expected, (section, len(questions))
        for q in questions:
            rows = q.pop("rows")
            pages = q.pop("pages")
            reasons = complexity(rows, section)
            # split rows into stem / choices / typed answer
            answer_at = next((i for i, r in enumerate(rows) if r["text"] == "Answer | Javob"), None)
            choice_at = [i for i, r in enumerate(rows) if re.match(r"^[A-D]\)( |$)", r["text"])]
            if answer_at is not None:
                stem_rows, choice_rows, answer_rows = rows[:answer_at], [], rows[answer_at + 1:]
                qtype = "SPR"
            else:
                assert choice_at, (q["key"], "no choices")
                stem_rows, choice_rows, answer_rows = rows[:choice_at[0]], rows[choice_at[0]:], []
                qtype = "MCQ"
            choices = {}
            correct = None
            if qtype == "MCQ":
                label = None
                for r in choice_rows:
                    m = re.match(r"^([A-D])\)( (.*))?$", r["text"])
                    if m:
                        label = m.group(1)
                        choices[label] = m.group(3) or ""
                    else:
                        choices[label] += " " + r["text"]
                    if m and r["green"]:
                        correct = label if correct in (None, label) else "?"
                greens_found = {lab for r in choice_rows for lab, g in r["labels"] if g}
                if len(greens_found) == 1:
                    correct = next(iter(greens_found))
                grid = any(len(r["labels"]) > 1 for r in choice_rows)
                if grid:
                    reasons = sorted(set(reasons) | {"grid"})
                    q["reasons"] = reasons
                if len(greens_found) != 1 or (not grid and sorted(choices) != list("ABCD")):
                    flags["choices"].append(q["key"])
                    correct = None
            else:
                vals = [r["text"] for r in answer_rows]
                if len(vals) == 1:
                    correct = vals[0]
                elif len(vals) == 2 and re.fullmatch(r"\^\{[^}]+\}", vals[0]):
                    correct = vals[0][2:-1] + "/" + vals[1]
                elif len(vals) == 2 and all(re.fullmatch(r"[−-]?\d+", clean(v)) for v in vals):
                    correct = clean(vals[0]) + "/" + clean(vals[1])
                else:
                    flags["answer"].append(q["key"])
            q.update({"qtype": qtype, "correct": correct, "reasons": reasons})
            stem_all = " ".join(r["text"] for r in stem_rows)
            figure = ("grid" in reasons) or (section == "RW" and ("tiny" in reasons or bool(RW_FIGURE.search(stem_all)) or "underlined" in stem_all.lower())) or (section == "MATH" and (bool(reasons) or bool(FIGURE_WORDS.search(stem_all))))
            if figure:
                parts = [(pno, top, bottom, [g for g in greens]) for pno, top, bottom, greens in pages]
                q["mode"] = "image"
                q["stem"] = clean(stem_all)  # only used to label the skill; the picture is what students see
                q["image"] = "/" + crop_question(doc, parts, q["key"].lower()).replace("public/", "", 1)
            else:
                q["mode"] = "text"
                q["stem"] = clean(glue_powers(" ".join(r["text"] for r in stem_rows)))
                q["choices"] = {k: clean(glue_powers(v)) for k, v in choices.items()}
                if qtype == "SPR" and correct:
                    q["correct"] = clean(correct)
        result += questions
    json.dump(result, open("data/december-parsed.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print({s: sum(q["section"] == s for q in result) for s in ("RW", "MATH")},
          {m: sum(q["mode"] == m for q in result) for m in ("text", "image")}, flags)


main()
