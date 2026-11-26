"use client";

import { useEffect, useRef, useState } from "react";
import { GripHorizontal, Maximize2, Minimize2, X } from "lucide-react";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    Desmos?: {
      GraphingCalculator: (
        el: HTMLElement,
        opts?: Record<string, unknown>
      ) => { destroy: () => void; resize: () => void };
      ScientificCalculator: (
        el: HTMLElement,
        opts?: Record<string, unknown>
      ) => { destroy: () => void; resize?: () => void };
    };
  }
}

interface DesmosModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Resets calculator expressions when transitioning between Math Module 1 and Module 2 */
  moduleKey?: string;
}

export function DesmosModal({
  isOpen,
  onClose,
  moduleKey = "DEFAULT",
}: DesmosModalProps) {
  const graphingRef = useRef<HTMLDivElement | null>(null);
  const scientificRef = useRef<HTMLDivElement | null>(null);
  const graphingInstRef = useRef<{ destroy: () => void; resize: () => void } | null>(null);
  const scientificInstRef = useRef<{ destroy: () => void; resize?: () => void } | null>(null);
  const activeModuleKeyRef = useRef<string>(moduleKey);

  const [mode, setMode] = useState<"graphing" | "scientific">("graphing");
  const [pos, setPos] = useState({ x: 72, y: 80 });
  const [size, setSize] = useState({ width: 540, height: 470 });
  const [isExpanded, setIsExpanded] = useState(false);
  const [scriptReady, setScriptReady] = useState(false);
  const [scriptError, setScriptError] = useState(false);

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

  // Load Desmos script once
  useEffect(() => {
    if (!isOpen) return;
    if (window.Desmos) {
      setScriptReady(true);
      return;
    }

    const apiKey =
      process.env.NEXT_PUBLIC_DESMOS_API_KEY || "dcb31709b452b1cf9dc26972add0fda6";
    const scriptId = "desmos-api-script";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;

    const onLoad = () => setScriptReady(true);
    const onError = () => setScriptError(true);

    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.src = `https://www.desmos.com/api/v1.9/calculator.js?apiKey=${apiKey}`;
      script.async = true;
      script.addEventListener("load", onLoad);
      script.addEventListener("error", onError);
      document.head.appendChild(script);
    } else {
      script.addEventListener("load", onLoad);
      script.addEventListener("error", onError);
    }

    return () => {
      script?.removeEventListener("load", onLoad);
      script?.removeEventListener("error", onError);
    };
  }, [isOpen]);

  // Reset calculator state when transitioning between Math M1 -> Math M2
  useEffect(() => {
    if (activeModuleKeyRef.current !== moduleKey) {
      activeModuleKeyRef.current = moduleKey;
      graphingInstRef.current?.destroy();
      graphingInstRef.current = null;
      scientificInstRef.current?.destroy();
      scientificInstRef.current = null;
    }
  }, [moduleKey]);

  // Initialize calculators lazily & keep alive across questions in the same module
  useEffect(() => {
    if (!isOpen || !scriptReady || !window.Desmos) return;

    if (mode === "graphing" && graphingRef.current && !graphingInstRef.current) {
      graphingInstRef.current = window.Desmos.GraphingCalculator(graphingRef.current, {
        keypad: true,
        expressions: true,
        settingsMenu: true,
        zoomButtons: true,
        images: false,
        folders: true,
        notes: true,
      });
    }

    if (mode === "scientific" && scientificRef.current && !scientificInstRef.current) {
      scientificInstRef.current = window.Desmos.ScientificCalculator(scientificRef.current, {
        settingsMenu: true,
      });
    }

    setTimeout(() => {
      graphingInstRef.current?.resize();
      scientificInstRef.current?.resize?.();
    }, 30);
  }, [isOpen, mode, scriptReady, moduleKey]);

  // Cleanup only on unmount
  useEffect(() => {
    return () => {
      graphingInstRef.current?.destroy();
      scientificInstRef.current?.destroy();
    };
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (dragState.current) {
        const dx = e.clientX - dragState.current.startX;
        const dy = e.clientY - dragState.current.startY;
        setPos({
          x: Math.max(8, Math.min(window.innerWidth - 200, dragState.current.origX + dx)),
          y: Math.max(8, Math.min(window.innerHeight - 100, dragState.current.origY + dy)),
        });
      } else if (resizeState.current) {
        const dx = e.clientX - resizeState.current.startX;
        const dy = e.clientY - resizeState.current.startY;
        setSize({
          width: Math.max(360, Math.min(window.innerWidth - 40, resizeState.current.origW + dx)),
          height: Math.max(320, Math.min(window.innerHeight - 60, resizeState.current.origH + dy)),
        });
        graphingInstRef.current?.resize();
      }
    };

    const handleMouseUp = () => {
      dragState.current = null;
      resizeState.current = null;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const modalStyle = isExpanded
    ? { left: 24, top: 68, width: "calc(100vw - 48px)", height: "calc(100vh - 136px)" }
    : { left: pos.x, top: pos.y, width: size.width, height: size.height };

  return (
    <div
      style={modalStyle}
      className={cn(
        "fixed z-50 flex flex-col overflow-hidden rounded-xl border border-slate-300 bg-white shadow-2xl",
        !isOpen && "hidden"
      )}
    >
      <div
        onMouseDown={(e) => {
          if (isExpanded) return;
          dragState.current = {
            startX: e.clientX,
            startY: e.clientY,
            origX: pos.x,
            origY: pos.y,
          };
        }}
        className="flex cursor-move select-none items-center justify-between border-b border-slate-200 bg-slate-900 px-3 py-2 text-white"
      >
        <div className="flex items-center gap-3">
          <GripHorizontal className="h-4 w-4 text-slate-400" />
          <div className="flex rounded-md bg-slate-800 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setMode("graphing")}
              className={cn(
                "rounded px-2.5 py-1 transition-colors",
                mode === "graphing" ? "bg-blue-600 text-white" : "text-slate-300 hover:text-white"
              )}
            >
              Graphing
            </button>
            <button
              type="button"
              onClick={() => setMode("scientific")}
              className={cn(
                "rounded px-2.5 py-1 transition-colors",
                mode === "scientific" ? "bg-blue-600 text-white" : "text-slate-300 hover:text-white"
              )}
            >
              Scientific
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsExpanded((v) => !v);
              setTimeout(() => graphingInstRef.current?.resize(), 50);
            }}
            className="rounded px-2 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
            title={isExpanded ? "Compact Width" : "Expand"}
          >
            {isExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Close calculator"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="relative flex-1 bg-white">
        {scriptError ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-slate-600">
            <p className="font-semibold text-slate-800">
              Unable to load Desmos Calculator
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ensure internet access is available to load desmos.com/api/v1.9/calculator.js.
            </p>
          </div>
        ) : (
          <>
            <div
              ref={graphingRef}
              className={cn("h-full w-full", mode !== "graphing" && "hidden")}
            />
            <div
              ref={scientificRef}
              className={cn("h-full w-full", mode !== "scientific" && "hidden")}
            />
          </>
        )}

        {!isExpanded && (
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
            className="absolute bottom-0 right-0 h-4 w-4 cursor-nwse-resize bg-slate-200/80 hover:bg-blue-500/50"
            title="Drag to resize"
          />
        )}
      </div>
    </div>
  );
}
