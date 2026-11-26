"use client";

import { useRef, useState } from "react";
import { Maximize2, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

interface ZoomableDiagramProps {
  src: string;
  alt?: string;
}

export function ZoomableDiagram({
  src,
  alt = "Question diagram",
}: ZoomableDiagramProps) {
  const [open, setOpen] = useState(false);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const panRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const resetView = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  return (
    <>
      <div className="group relative mb-5 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          onClick={() => {
            resetView();
            setOpen(true);
          }}
          className="mx-auto max-h-[520px] w-full cursor-zoom-in object-contain transition-transform group-hover:scale-[1.01]"
        />
        <button
          type="button"
          onClick={() => {
            resetView();
            setOpen(true);
          }}
          className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-slate-900/80 px-2 py-1 text-[11px] font-semibold text-white opacity-85 hover:opacity-100"
        >
          <Maximize2 className="h-3 w-3" />
          Expand
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-slate-950/85"
          onMouseMove={(e) => {
            if (!panRef.current) return;
            setOffset({
              x: panRef.current.origX + (e.clientX - panRef.current.startX),
              y: panRef.current.origY + (e.clientY - panRef.current.startY),
            });
          }}
          onMouseUp={() => {
            panRef.current = null;
          }}
        >
          <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-5 py-3 text-white">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Diagram Viewer ({Math.round(scale * 100)}%)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setScale((s) => Math.max(0.5, Number((s - 0.25).toFixed(2))))}
                className="rounded-md bg-slate-800 p-1.5 hover:bg-slate-700"
                title="Zoom Out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setScale((s) => Math.min(4, Number((s + 0.25).toFixed(2))))}
                className="rounded-md bg-slate-800 p-1.5 hover:bg-slate-700"
                title="Zoom In"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={resetView}
                className="rounded-md bg-slate-800 p-1.5 hover:bg-slate-700"
                title="Reset"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="ml-2 rounded-md bg-slate-800 p-1.5 hover:bg-rose-700"
                title="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.15 : -0.15;
              setScale((s) => Math.max(0.5, Math.min(4, Number((s + delta).toFixed(2)))));
            }}
            onMouseDown={(e) => {
              panRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: offset.x,
                origY: offset.y,
              };
            }}
            className="flex flex-1 cursor-grab items-center justify-center overflow-hidden active:cursor-grabbing"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt}
              draggable={false}
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
              }}
              className="max-h-[82vh] max-w-[88vw] select-none object-contain transition-transform duration-75"
            />
          </div>
        </div>
      )}
    </>
  );
}
