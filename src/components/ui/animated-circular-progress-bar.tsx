import type { CSSProperties } from "react";

import { cn } from "cn";

type ProgressStyle = CSSProperties & Record<`--${string}`, string | number>;

interface AnimatedCircularProgressBarProps {
  max?: number;
  min?: number;
  value?: number;
  gaugePrimaryColor: string;
  gaugeSecondaryColor: string;
  className?: string;
  ariaLabel?: string;
  ariaValueText?: string;
}

export function AnimatedCircularProgressBar({
  max = 100,
  min = 0,
  value = 0,
  gaugePrimaryColor,
  gaugeSecondaryColor,
  className,
  ariaLabel = "Progress",
  ariaValueText,
}: AnimatedCircularProgressBarProps) {
  const circumference = 2 * Math.PI * 45;
  const percentPx = circumference / 100;
  const currentPercent =
    max > min
      ? Math.round(
          ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100,
        )
      : 0;

  return (
    <div
      aria-label={ariaLabel}
      aria-valuemax={100}
      aria-valuemin={0}
      aria-valuenow={currentPercent}
      aria-valuetext={ariaValueText ?? `${currentPercent}%`}
      className={cn("relative size-20 text-sm font-semibold", className)}
      role="progressbar"
      style={
        {
          "--circumference": circumference,
          "--percent-to-px": `${percentPx}px`,
          "--gap-percent": "5",
          "--offset-factor": "0",
          "--percent-to-deg": "3.6deg",
        } as ProgressStyle
      }
    >
      <svg
        aria-hidden="true"
        fill="none"
        className="size-full"
        strokeWidth="2"
        viewBox="0 0 100 100"
      >
        {currentPercent <= 90 && currentPercent >= 0 && (
          <circle
            cx="50"
            cy="50"
            r="45"
            strokeWidth="10"
            strokeDashoffset="0"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="opacity-100 transition-[stroke-dasharray,transform] duration-700 ease-out motion-reduce:transition-none"
            style={
              {
                stroke: gaugeSecondaryColor,
                "--stroke-percent": 90 - currentPercent,
                "--offset-factor-secondary": "calc(1 - var(--offset-factor))",
                strokeDasharray:
                  "calc(var(--stroke-percent) * var(--percent-to-px)) var(--circumference)",
                transform:
                  "rotate(calc(1turn - 90deg - (var(--gap-percent) * var(--percent-to-deg) * var(--offset-factor-secondary)))) scaleY(-1)",
                transformOrigin: "50% 50%",
              } as ProgressStyle
            }
          />
        )}
        <circle
          cx="50"
          cy="50"
          r="45"
          strokeWidth="10"
          strokeDashoffset="0"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="opacity-100 transition-[stroke-dasharray,transform] duration-700 ease-out motion-reduce:transition-none"
          style={
            {
              stroke: gaugePrimaryColor,
              "--stroke-percent": currentPercent,
              strokeDasharray:
                "calc(var(--stroke-percent) * var(--percent-to-px)) var(--circumference)",
              transform:
                "rotate(calc(-90deg + var(--gap-percent) * var(--offset-factor) * var(--percent-to-deg)))",
              transformOrigin: "50% 50%",
            } as ProgressStyle
          }
        />
      </svg>
      <span
        data-current-value={currentPercent}
        className="absolute inset-0 m-auto size-fit text-brand"
      >
        {currentPercent}%
      </span>
    </div>
  );
}
