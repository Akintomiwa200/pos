"use client";

import { useEffect, useMemo, useRef } from "react";

type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Total boxes shown. */
  length?: number;
  /** Minimum digits the user must enter (rest may be left empty). */
  minLength?: number;
  disabled?: boolean;
  autoFocus?: boolean;
  ariaLabel: string;
  className?: string;
};

function onlyDigits(value: string, max: number) {
  return value.replace(/\D/g, "").slice(0, max);
}

export function PinInput({
  value,
  onChange,
  length = 6,
  minLength = 4,
  disabled = false,
  autoFocus = false,
  ariaLabel,
  className = "",
}: Props) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = useMemo(() => {
    const clean = onlyDigits(value, length);
    return Array.from({ length }, (_, index) => clean[index] ?? "");
  }, [value, length]);

  useEffect(() => {
    if (autoFocus && !disabled) refs.current[0]?.focus();
  }, [autoFocus, disabled]);

  function focusIndex(index: number) {
    refs.current[Math.max(0, Math.min(length - 1, index))]?.focus();
  }

  function commit(nextDigits: string[]) {
    onChange(onlyDigits(nextDigits.join(""), length));
  }

  function handleChange(index: number, raw: string) {
    const chunk = onlyDigits(raw, length);
    if (!chunk) {
      const next = [...digits];
      next[index] = "";
      commit(next);
      return;
    }
    const next = [...digits];
    // Pasting/auto-fill: distribute across boxes from the current index.
    if (chunk.length > 1) {
      for (let i = 0; i < chunk.length && index + i < length; i += 1) {
        next[index + i] = chunk[i] ?? "";
      }
      commit(next);
      focusIndex(Math.min(index + chunk.length, length - 1));
      return;
    }
    next[index] = chunk;
    commit(next);
    if (index < length - 1) focusIndex(index + 1);
  }

  function handleKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      if (digits[index]) {
        const next = [...digits];
        next[index] = "";
        commit(next);
        return;
      }
      if (index > 0) {
        event.preventDefault();
        const next = [...digits];
        next[index - 1] = "";
        commit(next);
        focusIndex(index - 1);
      }
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusIndex(index - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      focusIndex(index + 1);
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = onlyDigits(event.clipboardData.getData("text"), length);
    if (!pasted) return;
    event.preventDefault();
    const start = Math.max(0, refs.current.findIndex((node) => node === event.currentTarget));
    const next = [...digits];
    for (let i = 0; i < pasted.length && start + i < length; i += 1) {
      next[start + i] = pasted[i] ?? "";
    }
    commit(next);
    focusIndex(Math.min(start + pasted.length, length - 1));
  }

  const filled = onlyDigits(value, length).length;

  return (
    <div className={className}>
      <div className="flex items-center gap-2" role="group" aria-label={ariaLabel}>
        {digits.map((digit, index) => {
          const required = index < minLength;
          return (
            <input
              key={index}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={1}
              value={digit}
              disabled={disabled}
              aria-label={`${ariaLabel} digit ${index + 1}`}
              onChange={(event) => handleChange(index, event.target.value)}
              onKeyDown={(event) => handleKeyDown(index, event)}
              onPaste={handlePaste}
              onFocus={(event) => event.currentTarget.select()}
              className={`h-12 w-11 rounded-xl border bg-pos-surface text-center text-lg font-semibold text-pos-ink outline-none transition focus:border-pos-primary focus:ring-1 focus:ring-pos-primary/30 disabled:cursor-not-allowed disabled:opacity-50 ${
                digit
                  ? "border-pos-primary/50"
                  : required
                    ? "border-pos-border"
                    : "border-dashed border-pos-border/80"
              }`}
            />
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-pos-ink-faint">
        {minLength} digits required, up to {length}.
        {filled > 0 && filled < minLength ? ` ${minLength - filled} more to go.` : ""}
      </p>
    </div>
  );
}
