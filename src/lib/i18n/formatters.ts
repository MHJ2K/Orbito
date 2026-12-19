import type { Direction, Locale } from "@/types/domain";

export function getLocaleDirection(locale: Locale): Direction {
  return locale === "fa" ? "rtl" : "ltr";
}

export function formatNumber(
  value: number,
  locale: Locale,
  options?: Intl.NumberFormatOptions
): string {
  const tag = locale === "fa" ? "fa-IR" : "en-US";
  return new Intl.NumberFormat(tag, options).format(value);
}

export function formatMessage(
  template: string,
  values: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : String(value);
  });
}

export function formatPercent(
  ratioOrPercent: number,
  locale: Locale,
  isAlreadyPercentage = true
): string {
  const normalized = isAlreadyPercentage ? ratioOrPercent / 100 : ratioOrPercent;
  const tag = locale === "fa" ? "fa-IR" : "en-US";
  return new Intl.NumberFormat(tag, {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(normalized);
}
