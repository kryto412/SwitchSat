"use client";

import { useEffect, useRef, useState } from "react";
import { GripHorizontal, X } from "lucide-react";

interface LineReaderOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LineReaderOverlay({ isOpen, onClose }: LineReaderOverlayProps) {
  const [topY, setTopY] = useState(220);
  const [bandHeight, setBandHeight] = useState(96);

  const dragRef = useRef<{ startY: number; origTop: number } | null>(null);
  const resizeRef = useRef<{ startY: number; origHeight: number } | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (dragRef.current) {
        const nextTop = dragRef.current.origTop + (e.clientY - dragRef.current.startY);
        setTopY(Math.max(64, Math.min(window.innerHeight - bandHeight - 64, nextTop)));
      } else if (resizeRef.current) {
        const nextH = resizeRef.current.origHeight + (e.clientY - resizeRef.current.startY);
        setBandHeight(Math.max(36, Math.min(360, nextH)));
      }
    };
    const onUp = () => {
      dragRef.current = null;
      resizeRef.current = null;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, [bandHeight]);

  if (!isOpen) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* Top dimmed region */}
      <div
        style={{ height: topY }}
        className="w-full bg-slate-900/35 transition-none"
      />

      {/* Active reading window */}
      <div
        style={{ height: bandHeight }}
        className="relative w-full border-y-2 border-blue-600/80 bg-transparent"
      >
        {/* Drag handle & close controls */}
        <div
          onMouseDown={(e) => {
            dragRef.current = { startY: e.clientY, origTop: topY };
          }}
          className="pointer-events-auto absolute right-6 top-1 flex cursor-ns-resize items-center gap-1.5 rounded-md bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-white shadow"
          title="Drag vertically to move Line Reader"
        >
          <GripHorizontal className="h-3.5 w-3.5 text-slate-300" />
          <span>Line Reader</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="ml-1 rounded p-0.5 text-slate-300 hover:bg-slate-700 hover:text-white"
            title="Close Line Reader"
          >
            <X className="h-3 w-3" />
          </button>
        </div>

        {/* Bottom resize handle */}
        <div
          onMouseDown={(e) => {
            e.stopPropagation();
            resizeRef.current = { startY: e.clientY, origHeight: bandHeight };
          }}
          className="pointer-events-auto absolute bottom-0 right-6 h-3 w-12 cursor-ns-resize rounded-t bg-blue-600/90 hover:bg-blue-700"
          title="Drag to resize band height"
        />
      </div>

      {/* Bottom dimmed region */}
      <div
        style={{ height: `calc(100vh - ${topY + bandHeight}px)` }}
        className="w-full bg-slate-900/35 transition-none"
      />
    </div>
  );
}
