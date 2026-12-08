"use client";

import React from "react";
import katex from "katex";
import { IMAGE_LINE } from "@/lib/math-images";

interface MathMarkdownProps {
  content: string;
  className?: string;
}

function renderKatex(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: false,
    });
  } catch {
    return tex;
  }
}

/**
 * Renders text containing display math ($$...$$), inline math ($...$),
 * escaped currency (\$), bold (**...**), italic (*...*), and simple bullet lists.
 */
export function MathMarkdown({ content, className = "" }: MathMarkdownProps) {
  if (!content) return null;

  // Replace escaped \$ temporarily so it doesn't trigger math mode
  const CURRENCY_TOKEN = "\uE000DOLLAR\uE000";
  const normalized = content.replace(/\\\$/g, CURRENCY_TOKEN);

  // Split by display math $$...$$ first
  const displayParts = normalized.split(/(\$\$[\s\S]+?\$\$)/g);

  return (
    <div className={`space-y-2 leading-relaxed ${className}`}>
      {displayParts.map((part, i) => {
        if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
          const tex = part.slice(2, -2).replaceAll(CURRENCY_TOKEN, "$");
          const html = renderKatex(tex, true);
          return (
            <div
              key={i}
              className="my-2 overflow-x-auto text-center"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        // Process paragraphs / lines inside non-display blocks
        const lines = part.split("\n");
        return (
          <React.Fragment key={i}>
            {lines.map((line, lineIdx) => {
              const trimmed = line.trim();
              if (!trimmed) {
                return <div key={lineIdx} className="h-1" />;
              }

              const image = IMAGE_LINE.exec(trimmed);
              if (image) {
                // The images are black on white; on narrow screens they scroll sideways to stay legible.
                return (
                  <div key={lineIdx} className="max-w-full overflow-x-auto">
                    <p className="sticky left-0 mb-1 text-xs opacity-70 sm:hidden">Swipe sideways to read.</p>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={image[2]}
                      alt={image[1]}
                      loading="lazy"
                      // Literal white: the light theme recolours Tailwind's bg-white.
                      style={{ background: "#fff" }}
                      className="block h-auto w-full min-w-[520px] max-w-[660px] rounded-lg border border-black/10 p-2"
                    />
                  </div>
                );
              }

              const isBullet = trimmed.startsWith("- ");
              const lineContent = isBullet ? trimmed.slice(2) : line;

              // Split by inline math $...$
              const inlineParts = lineContent.split(/(\$[^$\n]+?\$)/g);
              const renderedInline = inlineParts.map((seg, segIdx) => {
                if (seg.startsWith("$") && seg.endsWith("$") && seg.length > 2) {
                  const tex = seg.slice(1, -1).replaceAll(CURRENCY_TOKEN, "$");
                  const html = renderKatex(tex, false);
                  return (
                    <span
                      key={segIdx}
                      className="inline-block align-middle"
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                  );
                }

                // Render **bold** and *italic*
                const restored = seg.replaceAll(CURRENCY_TOKEN, "$");
                const formattedParts = restored.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
                return (
                  <React.Fragment key={segIdx}>
                    {formattedParts.map((fp, fpIdx) => {
                      if (fp.startsWith("**") && fp.endsWith("**")) {
                        return (
                          <strong key={fpIdx} className="font-semibold">
                            {fp.slice(2, -2)}
                          </strong>
                        );
                      }
                      if (fp.startsWith("*") && fp.endsWith("*")) {
                        return (
                          <em key={fpIdx} className="italic">
                            {fp.slice(1, -1)}
                          </em>
                        );
                      }
                      return <React.Fragment key={fpIdx}>{fp}</React.Fragment>;
                    })}
                  </React.Fragment>
                );
              });

              if (isBullet) {
                return (
                  <div key={lineIdx} className="flex gap-2 pl-2">
                    <span className="text-zinc-400">•</span>
                    <span>{renderedInline}</span>
                  </div>
                );
              }

              return <p key={lineIdx}>{renderedInline}</p>;
            })}
          </React.Fragment>
        );
      })}
    </div>
  );
}
