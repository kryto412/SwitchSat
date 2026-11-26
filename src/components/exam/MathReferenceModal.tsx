"use client";

import { useEffect, useRef, useState } from "react";
import { GripHorizontal, Grid, LayoutGrid, X } from "lucide-react";
import { MathMarkdown } from "@/components/MathMarkdown";
import { cn } from "@/lib/utils";

interface MathReferenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  practiceMode?: boolean;
}

interface OfficialFigure {
  id: string;
  title: string;
  formula: string;
  svg: React.ReactNode;
}

const OFFICIAL_FIGURES: OfficialFigure[] = [
  {
    id: "circle",
    title: "Circle",
    formula: "$A = \\pi r^2$\n$C = 2\\pi r$",
    svg: (
      <svg viewBox="0 0 100 80" className="h-16 w-24 stroke-slate-800 fill-none">
        <circle cx="50" cy="40" r="28" strokeWidth="1.8" />
        <line x1="50" y1="40" x2="78" y2="40" strokeWidth="1.5" />
        <circle cx="50" cy="40" r="2" className="fill-slate-800" />
        <text x="61" y="36" className="fill-slate-800 stroke-none text-[11px] italic">r</text>
      </svg>
    ),
  },
  {
    id: "rectangle",
    title: "Rectangle",
    formula: "$A = \\ell w$",
    svg: (
      <svg viewBox="0 0 110 80" className="h-16 w-24 stroke-slate-800 fill-none">
        <rect x="18" y="18" width="74" height="44" strokeWidth="1.8" />
        <text x="53" y="74" className="fill-slate-800 stroke-none text-[11px] italic">ℓ</text>
        <text x="96" y="43" className="fill-slate-800 stroke-none text-[11px] italic">w</text>
      </svg>
    ),
  },
  {
    id: "triangle",
    title: "Triangle",
    formula: "$A = \\frac{1}{2}bh$",
    svg: (
      <svg viewBox="0 0 110 80" className="h-16 w-24 stroke-slate-800 fill-none">
        <polygon points="15,64 95,64 62,16" strokeWidth="1.8" />
        <line x1="62" y1="16" x2="62" y2="64" strokeWidth="1.3" strokeDasharray="3 2" />
        <polyline points="62,56 70,56 70,64" strokeWidth="1.2" />
        <text x="50" y="75" className="fill-slate-800 stroke-none text-[11px] italic">b</text>
        <text x="65" y="45" className="fill-slate-800 stroke-none text-[11px] italic">h</text>
      </svg>
    ),
  },
  {
    id: "pythagorean",
    title: "Right Triangle",
    formula: "$c^2 = a^2 + b^2$",
    svg: (
      <svg viewBox="0 0 110 80" className="h-16 w-24 stroke-slate-800 fill-none">
        <polygon points="22,64 90,64 22,16" strokeWidth="1.8" />
        <polyline points="22,55 31,55 31,64" strokeWidth="1.2" />
        <text x="12" y="43" className="fill-slate-800 stroke-none text-[11px] italic">a</text>
        <text x="54" y="75" className="fill-slate-800 stroke-none text-[11px] italic">b</text>
        <text x="58" y="36" className="fill-slate-800 stroke-none text-[11px] italic">c</text>
      </svg>
    ),
  },
  {
    id: "special-right",
    title: "Special Right Triangles",
    formula: "$30^\\circ\\text{-}60^\\circ\\text{-}90^\\circ$ & $45^\\circ\\text{-}45^\\circ\\text{-}90^\\circ$",
    svg: (
      <svg viewBox="0 0 180 86" className="h-16 w-40 stroke-slate-800 fill-none">
        {/* 30-60-90 */}
        <polygon points="12,68 78,68 12,24" strokeWidth="1.6" />
        <polyline points="12,60 20,60 20,68" strokeWidth="1.1" />
        <text x="3" y="49" className="fill-slate-800 stroke-none text-[10px] italic">x</text>
        <text x="37" y="79" className="fill-slate-800 stroke-none text-[9.5px]">x√3</text>
        <text x="48" y="42" className="fill-slate-800 stroke-none text-[10px]">2x</text>
        <text x="14" y="39" className="fill-slate-700 stroke-none text-[8px]">60°</text>
        <text x="53" y="65" className="fill-slate-700 stroke-none text-[8px]">30°</text>

        {/* 45-45-90 */}
        <polygon points="108,68 158,68 108,18" strokeWidth="1.6" />
        <polyline points="108,60 116,60 116,68" strokeWidth="1.1" />
        <text x="99" y="46" className="fill-slate-800 stroke-none text-[10px] italic">s</text>
        <text x="130" y="79" className="fill-slate-800 stroke-none text-[10px] italic">s</text>
        <text x="136" y="40" className="fill-slate-800 stroke-none text-[9.5px]">s√2</text>
        <text x="110" y="34" className="fill-slate-700 stroke-none text-[8px]">45°</text>
        <text x="138" y="65" className="fill-slate-700 stroke-none text-[8px]">45°</text>
      </svg>
    ),
  },
  {
    id: "prism",
    title: "Rectangular Prism",
    formula: "$V = \\ell w h$",
    svg: (
      <svg viewBox="0 0 110 80" className="h-16 w-24 stroke-slate-800 fill-none">
        <rect x="16" y="28" width="56" height="38" strokeWidth="1.6" />
        <polyline points="16,28 34,14 90,14 90,52 72,66" strokeWidth="1.6" />
        <line x1="72" y1="28" x2="90" y2="14" strokeWidth="1.6" />
        <line x1="34" y1="14" x2="34" y2="52" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="34" y1="52" x2="90" y2="52" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="16" y1="66" x2="34" y2="52" strokeWidth="1.2" strokeDasharray="3 2" />
        <text x="41" y="77" className="fill-slate-800 stroke-none text-[10px] italic">ℓ</text>
        <text x="82" y="63" className="fill-slate-800 stroke-none text-[10px] italic">w</text>
        <text x="93" y="36" className="fill-slate-800 stroke-none text-[10px] italic">h</text>
      </svg>
    ),
  },
  {
    id: "cylinder",
    title: "Right Circular Cylinder",
    formula: "$V = \\pi r^2 h$",
    svg: (
      <svg viewBox="0 0 100 80" className="h-16 w-24 stroke-slate-800 fill-none">
        <ellipse cx="50" cy="20" rx="26" ry="9" strokeWidth="1.6" />
        <path d="M24,20 L24,60 A26,9 0 0,0 76,60 L76,20" strokeWidth="1.6" />
        <path d="M24,60 A26,9 0 0,1 76,60" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="50" y1="20" x2="76" y2="20" strokeWidth="1.3" />
        <text x="60" y="17" className="fill-slate-800 stroke-none text-[10px] italic">r</text>
        <text x="80" y="44" className="fill-slate-800 stroke-none text-[10px] italic">h</text>
      </svg>
    ),
  },
  {
    id: "sphere",
    title: "Sphere",
    formula: "$V = \\frac{4}{3}\\pi r^3$",
    svg: (
      <svg viewBox="0 0 100 80" className="h-16 w-24 stroke-slate-800 fill-none">
        <circle cx="50" cy="40" r="27" strokeWidth="1.8" />
        <ellipse cx="50" cy="40" rx="27" ry="9" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="50" y1="40" x2="73" y2="27" strokeWidth="1.3" />
        <circle cx="50" cy="40" r="1.8" className="fill-slate-800" />
        <text x="58" y="32" className="fill-slate-800 stroke-none text-[10px] italic">r</text>
      </svg>
    ),
  },
  {
    id: "cone",
    title: "Right Circular Cone",
    formula: "$V = \\frac{1}{3}\\pi r^2 h$",
    svg: (
      <svg viewBox="0 0 100 80" className="h-16 w-24 stroke-slate-800 fill-none">
        <ellipse cx="50" cy="62" rx="26" ry="8" strokeWidth="1.5" />
        <line x1="50" y1="12" x2="24" y2="62" strokeWidth="1.6" />
        <line x1="50" y1="12" x2="76" y2="62" strokeWidth="1.6" />
        <line x1="50" y1="12" x2="50" y2="62" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="50" y1="62" x2="76" y2="62" strokeWidth="1.2" />
        <text x="41" y="42" className="fill-slate-800 stroke-none text-[10px] italic">h</text>
        <text x="61" y="59" className="fill-slate-800 stroke-none text-[10px] italic">r</text>
      </svg>
    ),
  },
  {
    id: "pyramid",
    title: "Rectangular Pyramid",
    formula: "$V = \\frac{1}{3}\\ell w h$",
    svg: (
      <svg viewBox="0 0 110 80" className="h-16 w-24 stroke-slate-800 fill-none">
        <polygon points="18,64 68,64 88,50 38,50" strokeWidth="1.4" />
        <line x1="53" y1="14" x2="18" y2="64" strokeWidth="1.6" />
        <line x1="53" y1="14" x2="68" y2="64" strokeWidth="1.6" />
        <line x1="53" y1="14" x2="88" y2="50" strokeWidth="1.6" />
        <line x1="53" y1="14" x2="38" y2="50" strokeWidth="1.2" strokeDasharray="3 2" />
        <line x1="53" y1="14" x2="53" y2="57" strokeWidth="1.2" strokeDasharray="3 2" />
        <text x="45" y="42" className="fill-slate-800 stroke-none text-[10px] italic">h</text>
        <text x="40" y="75" className="fill-slate-800 stroke-none text-[10px] italic">ℓ</text>
        <text x="80" y="61" className="fill-slate-800 stroke-none text-[10px] italic">w</text>
      </svg>
    ),
  },
];

const MEMORIZE_ITEMS = [
  {
    title: "Slope Formula",
    formula: "$m = \\frac{y_2 - y_1}{x_2 - x_1}$",
  },
  {
    title: "Quadratic Formula",
    formula: "$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$",
  },
  {
    title: "Discriminant",
    formula: "$D = b^2 - 4ac$ ($D>0$: 2 real, $D=0$: 1 real, $D<0$: 0 real)",
  },
  {
    title: "Standard Circle Equation",
    formula: "$(x - h)^2 + (y - k)^2 = r^2$",
  },
  {
    title: "SOHCAHTOA",
    formula:
      "$\\sin\\theta = \\frac{\\text{Opp}}{\\text{Hyp}},\\quad \\cos\\theta = \\frac{\\text{Adj}}{\\text{Hyp}},\\quad \\tan\\theta = \\frac{\\text{Opp}}{\\text{Adj}}$",
  },
];

export function MathReferenceModal({
  isOpen,
  onClose,
  practiceMode = false,
}: MathReferenceModalProps) {
  const [compact, setCompact] = useState(false);
  const [activeTab, setActiveTab] = useState<"official" | "memorize">("official");
  const [pos, setPos] = useState({ x: 70, y: 76 });
  const [size, setSize] = useState({ width: 680, height: 520 });

  const dragState = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const resizeState = useRef<{
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (dragState.current) {
        setPos({
          x: Math.max(
            8,
            Math.min(window.innerWidth - 220, dragState.current.origX + e.clientX - dragState.current.startX)
          ),
          y: Math.max(
            8,
            Math.min(window.innerHeight - 100, dragState.current.origY + e.clientY - dragState.current.startY)
          ),
        });
      } else if (resizeState.current) {
        setSize({
          width: Math.max(
            380,
            Math.min(window.innerWidth - 32, resizeState.current.origW + e.clientX - resizeState.current.startX)
          ),
          height: Math.max(
            300,
            Math.min(window.innerHeight - 48, resizeState.current.origH + e.clientY - resizeState.current.startY)
          ),
        });
      }
    };
    const onUp = () => {
      dragState.current = null;
      resizeState.current = null;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  if (!isOpen) return null;

  return (
    <div
      style={{ left: pos.x, top: pos.y, width: size.width, height: size.height }}
      className="fixed z-50 flex flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl"
    >
      {/* Draggable Header */}
      <div
        onMouseDown={(e) => {
          dragState.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: pos.x,
            origY: pos.y,
          };
        }}
        className="flex cursor-move select-none items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-2.5 text-white"
      >
        <div className="flex items-center gap-2 text-xs font-bold">
          <GripHorizontal className="h-4 w-4 text-slate-400" />
          <span>Reference Sheet</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCompact((v) => !v)}
            className="flex items-center gap-1 rounded bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-700"
            title="Toggle Standard / Compact Grid"
          >
            {compact ? <LayoutGrid className="h-3.5 w-3.5" /> : <Grid className="h-3.5 w-3.5" />}
            {compact ? "Standard" : "Compact"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Practice-only extra tab */}
      {practiceMode && (
        <div className="flex border-b border-slate-200 bg-slate-50 px-4 pt-2 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("official")}
            className={cn(
              "rounded-t-lg px-3 py-1.5 text-xs font-semibold",
              activeTab === "official"
                ? "border border-b-0 border-slate-200 bg-white text-blue-700"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            Official Test-Day Sheet
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("memorize")}
            className={cn(
              "rounded-t-lg px-3 py-1.5 text-xs font-semibold",
              activeTab === "memorize"
                ? "border border-b-0 border-slate-200 bg-white text-amber-700"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            Memorize Sheet (Not Given on Test Day)
          </button>
        </div>
      )}

      {/* Body */}
      <div className="relative flex-1 overflow-y-auto p-4">
        {activeTab === "official" || !practiceMode ? (
          <>
            <div
              className={cn(
                "grid gap-3",
                compact ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-3"
              )}
            >
              {OFFICIAL_FIGURES.map((fig) => (
                <div
                  key={fig.id}
                  className={cn(
                    "flex flex-col items-center justify-between rounded-lg border border-slate-200 bg-slate-50/60 text-center",
                    compact ? "p-2" : "p-3"
                  )}
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    {fig.title}
                  </p>
                  <div className="my-1.5 flex items-center justify-center">{fig.svg}</div>
                  <div className="text-xs text-slate-900">
                    <MathMarkdown content={fig.formula} />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800">
              <p>• The number of degrees of arc in a circle is 360.</p>
              <p>
                • The number of radians of arc in a circle is{" "}
                <MathMarkdown content="$2\pi$" className="inline-block" />.
              </p>
              <p>• The sum of the measures in degrees of the angles of a triangle is 180.</p>
            </div>
          </>
        ) : (
          <div className="space-y-3">
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
              Practice Mode Only: These formulas are NOT provided on the official Digital SAT Reference Sheet.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {MEMORIZE_ITEMS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                    {item.title}
                  </p>
                  <div className="mt-1.5 text-sm text-slate-900">
                    <MathMarkdown content={item.formula} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Corner Resize Handle */}
      <div
        onMouseDown={(e) => {
          e.stopPropagation();
          resizeState.current = {
            startX: e.clientX,
            startY: e.clientY,
            origW: size.width,
            origH: size.height,
          };
        }}
        className="absolute bottom-0 right-0 h-4 w-4 cursor-nwse-resize bg-slate-200/80 hover:bg-blue-500/60"
        title="Drag to resize"
      />
    </div>
  );
}
