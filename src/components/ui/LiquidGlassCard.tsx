"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface LiquidGlassCardProps {
  children: React.ReactNode;
  className?: string;
  variant?: "light" | "dark";
  tilt?: boolean;
  floatSlot?: 1 | 2 | 3;
}

export function LiquidGlassCard({
  children,
  className = "",
  variant = "light",
  tilt = false,
  floatSlot,
}: LiquidGlassCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [transform, setTransform] = useState<string>(
    "perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)"
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!tilt || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    const rotateX = (-y * 6).toFixed(2);
    const rotateY = (x * 6).toFixed(2);
    setTransform(
      `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-4px)`
    );
  };

  const handleMouseLeave = () => {
    if (!tilt) return;
    setTransform("perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)");
  };

  const floatClass =
    floatSlot === 1
      ? "antigravity-float-1"
      : floatSlot === 2
      ? "antigravity-float-2"
      : floatSlot === 3
      ? "antigravity-float-3"
      : "";

  return (
    <div className={cn(floatClass)}>
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={
          tilt
            ? {
                transform,
                transition: "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)",
                willChange: "transform",
              }
            : undefined
        }
        className={cn(
          variant === "dark" ? "liquid-glass-dark" : "liquid-glass",
          "rounded-[32px] p-6",
          className
        )}
      >
        {children}
      </div>
    </div>
  );
}
