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
    badgeClass: "bg-[#FEF08A] hover:bg-[#FDE047]",
  },
  {
    key: "green",
    label: "Pastel Green",
    bgHex: "#BBF7D0",
    hoverHex: "#86EFAC",
    badgeClass: "bg-[#BBF7D0] hover:bg-[#86EFAC]",
  },
  {
    key: "blue",
    label: "Pastel Blue",
    bgHex: "#BFDBFE",
    hoverHex: "#93C5FD",
    badgeClass: "bg-[#BFDBFE] hover:bg-[#93C5FD]",
  },
  {
    key: "pink",
    label: "Pastel Pink",
    bgHex: "#FBCFE8",
    hoverHex: "#F9A8D4",
    badgeClass: "bg-[#FBCFE8] hover:bg-[#F9A8D4]",
  },
  {
    key: "purple",
    label: "Pastel Purple",
    bgHex: "#E9D5FF",
    hoverHex: "#D8B4FE",
    badgeClass: "bg-[#E9D5FF] hover:bg-[#D8B4FE]",
  },
];

const COLOR_MAP: Record<HighlightColor, string> = {
  yellow: "bg-[#FEF08A]",
  green: "bg-[#BBF7D0]",
  blue: "bg-[#BFDBFE]",
  pink: "bg-[#FBCFE8]",
  purple: "bg-[#E9D5FF]",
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
        <div className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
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
          className="fixed z-50 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"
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
                  "h-6 w-6 rounded-full border border-slate-300 transition-transform hover:scale-110",
                  c.badgeClass,
                  selectedColor === c.key && "ring-2 ring-slate-900 ring-offset-1"
                )}
                title={c.label}
              />
            ))}

            <div className="mx-0.5 h-4 w-px bg-slate-200" />

            <button
              type="button"
              onClick={() => setUnderline((u) => !u)}
              className={cn(
                "rounded border px-1.5 py-1 text-xs",
                underline
                  ? "border-blue-700 bg-blue-50 text-blue-700"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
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
                  ? "border-blue-700 bg-blue-50 text-blue-700"
                  : "border-slate-200 text-slate-700 hover:bg-slate-50"
              )}
              title="Add Note"
            >
              <StickyNote className="h-3 w-3" />
              Note
            </button>

            <button
              type="button"
              onClick={() => commitNewHighlight(selectedColor, noteOpen)}
              className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
            >
              Apply
            </button>

            <button
              type="button"
              onClick={() => {
                setPendingSelection(null);
                window.getSelection()?.removeAllRanges();
              }}
              className="rounded p-1 text-slate-400 hover:text-slate-700"
              title="Cancel"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {noteOpen && (
            <div className="mt-2 flex gap-1.5 border-t border-slate-100 pt-2">
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add note to highlight..."
                className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs focus:border-blue-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => commitNewHighlight(selectedColor, true)}
                className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white"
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
          "select-text text-[15px] leading-7 text-slate-900",
          serifFont ? "font-serif" : "font-sans"
        )}
      >
        <MathMarkdown content={passageText} />
      </div>

      {highlights.length > 0 && (
        <div className="mt-1 space-y-2 border-t border-slate-200 pt-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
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
                  "flex items-start justify-between gap-2 rounded-md border border-slate-200/80 px-2.5 py-1.5 text-xs",
                  !readOnly && "cursor-pointer",
                  COLOR_MAP[h.color] ?? "bg-[#FEF08A]"
                )}
              >
                <div>
                  <p className={cn("font-medium text-slate-900", h.underline && "underline")}>
                    &ldquo;{h.text}&rdquo;
                  </p>
                  {h.note && <p className="mt-0.5 text-slate-700">Note: {h.note}</p>}
                </div>
                {!readOnly && onRemoveHighlight && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveHighlight(h.id);
                      if (editingHighlight?.id === h.id) setEditingHighlight(null);
                    }}
                    className="rounded p-1 text-slate-600 hover:bg-white/60 hover:text-red-700"
                    title="Remove Highlight"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {!readOnly && editingHighlight && onUpdateHighlight && (
            <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50/70 p-2.5 text-xs">
              <div className="flex items-center justify-between font-semibold text-blue-900">
                <span>View / Edit Note</span>
                <button
                  type="button"
                  onClick={() => setEditingHighlight(null)}
                  className="text-slate-500 hover:text-slate-800"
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
                  className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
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
                  className="rounded bg-blue-700 px-3 py-1 font-semibold text-white"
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
