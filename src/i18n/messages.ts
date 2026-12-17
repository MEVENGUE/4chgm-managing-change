import type { Locale } from './config'
import catalog from './messages.json'
import initiatives from './initiatives.json'
import assistant from './assistant.json'
import documents from './documents.json'
import metrics from './metrics.json'

type Parameters = Record<string, string | number>
export type Copy = (source: string, values?: Parameters) => string

// Only pass interface copy here. IDs, user text and uploaded documents stay unchanged.
const entries: Record<string, Record<Locale, string>> = {
  ...catalog, ...metrics, ...initiatives, ...documents, ...assistant,
}
export function localize(locale: Locale, source: string, values?: Parameters): string {
  const pattern = Object.prototype.hasOwnProperty.call(entries, source)
    ? entries[source][locale] || source : source
  return values ? pattern.replace(/\{(\w+)\}/g, (original, key) =>
    Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : original
  ) : pattern
}
