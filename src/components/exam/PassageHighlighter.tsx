"use client";

import { useRef, useState } from "react";
import { Highlighter, StickyNote, Trash2, Underline, X } from "lucide-react";
import { MathMarkdown } from "@/components/MathMarkdown";
import type { HighlightColor, PassageHighlight } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface PassageHighlighterProps {
  passageText: string;
  highlights: PassageHighlight[];
  highlightToolActive: boolean;
  onAddHighlight?: (h: PassageHighlight) => void;
  onUpdateHighlight?: (h: PassageHighlight) => void;
  onRemoveHighlight?: (id: string) => void;
  serifFont?: boolean;
  readOnly?: boolean;
  showHint?: boolean;
}

const PASTEL_COLORS: Array<{
  key: HighlightColor;
  label: string;
  bgHex: string;
  hoverHex: string;
  badgeClass: string;
}> = [
  {
    key: "yellow",
    label: "Pastel Yellow",
    bgHex: "#FEF08A",
    hoverHex: "#FDE047",
    badgeClass: "text-zinc-950 bg-[#FEF08A] hover:bg-[#FDE047]",
  },
  {
    key: "green",
    label: "Pastel Green",
    bgHex: "#BBF7D0",
    hoverHex: "#86EFAC",
    badgeClass: "text-zinc-950 bg-[#BBF7D0] hover:bg-[#86EFAC]",
  },
  {
    key: "blue",
    label: "Pastel Blue",
    bgHex: "#BFDBFE",
    hoverHex: "#93C5FD",
    badgeClass: "text-zinc-950 bg-[#BFDBFE] hover:bg-[#93C5FD]",
  },
  {
    key: "pink",
    label: "Pastel Pink",
    bgHex: "#FBCFE8",
    hoverHex: "#F9A8D4",
    badgeClass: "text-zinc-950 bg-[#FBCFE8] hover:bg-[#F9A8D4]",
  },
  {
    key: "purple",
    label: "Pastel Purple",
    bgHex: "#E9D5FF",
    hoverHex: "#D8B4FE",
    badgeClass: "text-zinc-950 bg-[#E9D5FF] hover:bg-[#D8B4FE]",
  },
];

const COLOR_MAP: Record<HighlightColor, string> = {
  yellow: "bg-[#FEF08A] text-zinc-950",
  green: "bg-[#BBF7D0] text-zinc-950",
  blue: "bg-[#BFDBFE] text-zinc-950",
  pink: "bg-[#FBCFE8] text-zinc-950",
  purple: "bg-[#E9D5FF] text-zinc-950",
};

export function PassageHighlighter({
  passageText,
  highlights,
  highlightToolActive,
  onAddHighlight,
  onUpdateHighlight,
  onRemoveHighlight,
  serifFont = true,
  readOnly = false,
  showHint = true,
}: PassageHighlighterProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [pendingSelection, setPendingSelection] = useState<{
    text: string;
    startOffset: number;
    endOffset: number;
    top: number;
    left: number;
  } | null>(null);

  const [selectedColor, setSelectedColor] = useState<HighlightColor>("yellow");
  const [underline, setUnderline] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [editingHighlight, setEditingHighlight] = useState<PassageHighlight | null>(null);

  function handleMouseUp() {
    if (readOnly || !highlightToolActive) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) return;
    const text = sel.toString().trim();
    if (text.length < 2) return;

    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    const startOffset = Math.max(0, passageText.indexOf(text));
    const endOffset = startOffset >= 0 ? startOffset + text.length : text.length;

    setEditingHighlight(null);
    setNoteOpen(false);
    setNoteText("");
    setPendingSelection({
      text,
      startOffset,
      endOffset,
      top: Math.max(70, rect.top - 52),
      left: Math.max(16, Math.min(window.innerWidth - 330, rect.left)),
    });
  }

  function commitNewHighlight(colorOverride?: HighlightColor, withNote = false) {
    if (!pendingSelection || !onAddHighlight) return;
    const color = colorOverride ?? selectedColor;
    onAddHighlight({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      startOffset: pendingSelection.startOffset,
      endOffset: pendingSelection.endOffset,
      text: pendingSelection.text,
      color,
      underline,
      note: withNote && noteText.trim() ? noteText.trim() : undefined,
    });
    setPendingSelection(null);
    setNoteOpen(false);
    setNoteText("");
    window.getSelection()?.removeAllRanges();
  }

  return (
    <div className="relative flex flex-col gap-3">
      {!readOnly && highlightToolActive && showHint && (
        <div className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          <span className="flex items-center gap-1.5 font-semibold">
            <Highlighter className="h-3.5 w-3.5" />
            Select any text to highlight in 5 pastel colors, underline, or attach a note.
          </span>
        </div>
      )}

      {/* Floating 5-Color Pastel Toolbar */}
      {!readOnly && pendingSelection && (
        <div
          style={{ top: pendingSelection.top, left: pendingSelection.left }}
          className="fixed z-50 rounded-xl border border-white/10 bg-zinc-950 p-2 shadow-xl"
        >
          <div className="flex items-center gap-1.5">
            {PASTEL_COLORS.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => {
                  setSelectedColor(c.key);
                  if (!noteOpen) {
                    commitNewHighlight(c.key, false);
                  }
                }}
                className={cn(
                  "h-6 w-6 rounded-full border border-white/15 transition-transform hover:scale-110",
                  c.badgeClass,
                  selectedColor === c.key && "ring-2 ring-white ring-offset-1"
                )}
                title={c.label}
              />
            ))}

            <div className="mx-0.5 h-4 w-px bg-white/15" />

            <button
              type="button"
              onClick={() => setUnderline((u) => !u)}
              className={cn(
                "rounded border px-1.5 py-1 text-xs",
                underline
                  ? "border-white bg-white/5 text-white"
                  : "border-white/10 text-zinc-300 hover:bg-white/5"
              )}
              title="Toggle Underline"
            >
              <Underline className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setNoteOpen((v) => !v)}
              className={cn(
                "flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold",
                noteOpen
                  ? "border-white bg-white/5 text-white"
                  : "border-white/10 text-zinc-300 hover:bg-white/5"
              )}
              title="Add Note"
            >
              <StickyNote className="h-3 w-3" />
              Note
            </button>

            <button
              type="button"
              onClick={() => commitNewHighlight(selectedColor, noteOpen)}
              className="rounded bg-white px-2.5 py-1 text-[11px] font-semibold text-black hover:bg-zinc-200"
            >
              Apply
            </button>

            <button
              type="button"
              onClick={() => {
                setPendingSelection(null);
                window.getSelection()?.removeAllRanges();
              }}
              className="rounded p-1 text-zinc-500 hover:text-zinc-300"
              title="Cancel"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {noteOpen && (
            <div className="mt-2 flex gap-1.5 border-t border-white/5 pt-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add note to highlight..."
                className="flex-1 rounded border border-white/15 px-2 py-1 text-xs focus:border-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => commitNewHighlight(selectedColor, true)}
                className="rounded bg-white px-2.5 py-1 text-[11px] font-semibold text-black"
              >
                Save
              </button>
            </div>
          )}
        </div>
      )}

      <div
        ref={containerRef}
        onMouseUp={handleMouseUp}
        className={cn(
          "select-text text-[15px] leading-7 text-white",
          serifFont ? "font-serif" : "font-sans"
        )}
      >
        <MathMarkdown content={passageText} />
      </div>

      {highlights.length > 0 && (
        <div className="mt-1 space-y-2 border-t border-white/10 pt-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            <StickyNote className="h-3.5 w-3.5" />
            Highlights &amp; Notes ({highlights.length})
          </p>
          <div className="space-y-1.5">
            {highlights.map((h) => (
              <div
                key={h.id}
                onClick={() => {
                  if (readOnly) return;
                  setEditingHighlight(h);
                  setNoteText(h.note ?? "");
                }}
                className={cn(
                  "flex items-start justify-between gap-2 rounded-md border border-white/10 px-2.5 py-1.5 text-xs",
                  !readOnly && "cursor-pointer",
                  COLOR_MAP[h.color] ?? "bg-[#FEF08A] text-zinc-950"
                )}
              >
                <div>
                  <p className={cn("font-medium text-zinc-950", h.underline && "underline")}>
                    &ldquo;{h.text}&rdquo;
                  </p>
                  {h.note && <p className="mt-0.5 text-zinc-700">Note: {h.note}</p>}
                </div>
                {!readOnly && onRemoveHighlight && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveHighlight(h.id);
                      if (editingHighlight?.id === h.id) setEditingHighlight(null);
                    }}
                    className="rounded p-1 text-zinc-600 hover:bg-black/10 hover:text-red-700"
                    title="Remove Highlight"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {!readOnly && editingHighlight && onUpdateHighlight && (
            <div className="space-y-2 rounded-lg border border-white/10 bg-white/5 p-2.5 text-xs">
              <div className="flex items-center justify-between font-semibold text-white">
                <span>View / Edit Note</span>
                <button
                  type="button"
                  onClick={() => setEditingHighlight(null)}
                  className="text-zinc-400 hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Enter note..."
                  className="flex-1 rounded border border-white/15 bg-zinc-950 px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    onUpdateHighlight({
                      ...editingHighlight,
                      note: noteText.trim() || undefined,
                    });
                    setEditingHighlight(null);
                  }}
                  className="rounded bg-white px-3 py-1 font-semibold text-black"
                >
                  Save
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
