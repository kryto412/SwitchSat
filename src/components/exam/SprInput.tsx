"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { MathMarkdown } from "@/components/MathMarkdown";

interface SprInputProps {
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}

export function SprInput({ value, onChange, disabled }: SprInputProps) {
  const [directionsOpen, setDirectionsOpen] = useState(true);
  const maxLen = value.startsWith("-") ? 6 : 5;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!/^-?[0-9./]*$/.test(raw)) return;
    const limit = raw.startsWith("-") ? 6 : 5;
    if (raw.length <= limit) {
      onChange(raw);
    }
  };

  const previewTex = useMemo(() => {
    if (!value) return "";
    if (value.includes("/")) {
      const [num, den] = value.split("/");
      if (num && den) {
        return `$\\frac{${num}}{${den}}$`;
      }
    }
    return `$${value}$`;
  }, [value]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <div className="space-y-2">
          <label className="block text-sm font-semibold text-slate-800">
            Student-Produced Response
          </label>
          <input
            type="text"
            value={value}
            onChange={handleChange}
            disabled={disabled}
            maxLength={maxLen}
            placeholder="e.g., 1/2, 0.5, -6"
            className="w-56 rounded-lg border-2 border-slate-300 bg-white px-4 py-3 font-mono text-lg font-semibold text-slate-900 focus:border-blue-700 focus:outline-none"
          />
          <p className="text-xs text-slate-500">
            Characters used: {value.length} / {maxLen}
          </p>
        </div>

        <div className="min-w-[140px] rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Answer Preview
          </p>
          <div className="mt-1 flex h-8 items-center text-base font-semibold text-slate-900">
            {previewTex ? <MathMarkdown content={previewTex} /> : <span className="text-slate-400">—</span>}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-slate-50">
        <button
          type="button"
          onClick={() => setDirectionsOpen((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-bold text-slate-800"
        >
          <span>Student-Produced Response Directions</span>
          {directionsOpen ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </button>

        {directionsOpen && (
          <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-600 space-y-1.5">
            <p>• If you find <strong>more than one correct answer</strong>, enter only one answer.</p>
            <p>• You can enter up to <strong>5 characters for a positive</strong> answer and up to <strong>6 characters (including the negative sign)</strong> for a negative answer.</p>
            <p>• If your answer is a fraction that doesn&apos;t fit, enter the decimal equivalent filling all available boxes (e.g., <code className="font-mono">.6667</code> or <code className="font-mono">0.667</code>).</p>
            <p>• Mixed numbers like $3\\frac{1}{2}$ must be entered as improper fractions (<code className="font-mono">7/2</code>) or decimals (<code className="font-mono">3.5</code>).</p>
            <p>• Do not enter symbols such as <code className="font-mono">%</code>, <code className="font-mono">$</code>, or commas.</p>
          </div>
        )}
      </div>
    </div>
  );
}
