import { en, type MessageKey } from "./en";

type Dict = Record<MessageKey, string>;
const locales: Record<string, Dict> = { en };

// Future locales register here; English is the fallback for any missing key.
let active: Dict = en;
export function setLocale(code: string) {
  active = locales[code] ?? en;
}

export function t(key: MessageKey | string, vars?: Record<string, string | number>): string {
  let text: string = (active as Record<string, string>)[key] ?? (en as Record<string, string>)[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v));
  return text;
}

export type { MessageKey };
