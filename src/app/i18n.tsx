import type { ReactNode } from "react";
import { IntlProvider } from "react-intl";
import { AppI18nProvider } from "@canva/app-i18n-kit";
import fiMessages from "../locales/fi.json";
import enMessages from "../locales/en.json";
import svMessages from "../locales/sv.json";

export type SupportedLocale = "fi" | "en" | "sv";

export const DEFAULT_LOCALE: SupportedLocale = "fi";

export const LOCALE_MESSAGES: Record<SupportedLocale, Record<string, string>> = {
  fi: fiMessages,
  en: enMessages,
  sv: svMessages,
};

const PSEUDO_LOCALES = new Set(["en-XA", "en-XB", "en-psaccent"]);

/** Resolves any BCP-47 tag to a supported app locale, defaulting to Finnish ("fi"). */
export function resolveLocale(rawLocale?: string | null): SupportedLocale {
  const normalized = (rawLocale ?? "").trim().toLowerCase();
  if (normalized.startsWith("sv")) return "sv";
  if (normalized.startsWith("en")) return "en";
  return DEFAULT_LOCALE;
}

function getCanvaLocalizedMessages(): Record<string, string> {
  try {
    const sdk = (
      window as {
        canva_sdk?: {
          platform?: {
            v2?: {
              i18n?: {
                getLocalizedMessages?: () => { messages?: Record<string, string> };
              };
            };
          };
        };
      }
    ).canva_sdk;
    return sdk?.platform?.v2?.i18n?.getLocalizedMessages?.()?.messages ?? {};
  } catch {
    return {};
  }
}

/**
 * Provides localized messages for fi (default/fallback), en, and sv,
 * while preserving Canva pseudolocalization and platform message overrides.
 */
export function PiecoI18nProvider({ children }: { children: ReactNode }) {
  const rawLocale =
    typeof document !== "undefined"
      ? document.documentElement.lang || (typeof navigator !== "undefined" ? navigator.language : "")
      : DEFAULT_LOCALE;

  if (PSEUDO_LOCALES.has(rawLocale)) {
    return <AppI18nProvider>{children}</AppI18nProvider>;
  }

  const locale = resolveLocale(rawLocale);
  const messages = {
    ...LOCALE_MESSAGES[locale],
    ...getCanvaLocalizedMessages(),
  };

  return (
    <IntlProvider locale={locale} defaultLocale={DEFAULT_LOCALE} messages={messages}>
      {children}
    </IntlProvider>
  );
}
