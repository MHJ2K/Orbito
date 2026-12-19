"use client";

import { Search, X } from "lucide-react";
import { forwardRef, type InputHTMLAttributes } from "react";
import { useTranslation } from "@/lib/i18n/context";
import { cn } from "@/lib/utils/cn";

export interface SearchInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange"> {
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, value, onChange, onClear, placeholder, ...props }, ref) => {
    const t = useTranslation();

    return (
      <div className={cn("relative flex items-center", className)}>
        <Search
          className="pointer-events-none absolute start-3.5 h-4 w-4 text-ink-muted"
          aria-hidden="true"
        />
        <input
          ref={ref}
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder ?? t.common.search}
          className="h-10 w-full rounded-xl border border-border bg-surface ps-10 pe-9 text-sm text-ink shadow-[inset_0_1px_1px_rgba(32,24,16,0.03)] transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-ink-muted hover:border-border-strong focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/15 [&::-webkit-search-cancel-button]:hidden"
          {...props}
        />
        {value.length > 0 ? (
          <button
            type="button"
            aria-label={t.common.clear}
            onClick={() => {
              onChange("");
              onClear?.();
            }}
            className="absolute end-2 inline-flex h-6 w-6 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    );
  }
);

SearchInput.displayName = "SearchInput";
