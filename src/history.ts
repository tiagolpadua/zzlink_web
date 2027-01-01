export interface HistoryItem {
  id: string
  link: string
  display: string
  ts: number
}

const HISTORY_KEY = 'zzlink_history'
export const HISTORY_MAX = 20

function isHistoryItem(value: unknown): value is HistoryItem {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Partial<Record<keyof HistoryItem, unknown>>
  return (
    typeof item.id === 'string' &&
    typeof item.link === 'string' &&
    typeof item.display === 'string' &&
    typeof item.ts === 'number'
  )
}

// Broken items are dropped one by one, so that they do not take the good ones with them.
export function loadHistory(): HistoryItem[] {
  try {
    const stored = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as unknown
    return Array.isArray(stored) ? stored.filter((item) => isHistoryItem(item)) : []
  } catch {
    // corrupted or blocked storage — start fresh
    return []
  }
}

export function saveHistory(items: HistoryItem[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items))
  } catch {
    /* quota exceeded or blocked storage */
  }
}

// A link that is already in the list moves to the top.
export function addToHistory(items: HistoryItem[], item: HistoryItem): HistoryItem[] {
  return [item, ...items.filter((h) => h.link !== item.link)].slice(0, HISTORY_MAX)
}

export function relativeTime(ts: number, now = Date.now()): string {
  const s = (now - ts) / 1000
  if (s < 60) return 'agora'
  if (s < 3600) return `há ${String(Math.floor(s / 60))} min`
  if (s < 86_400) return `há ${String(Math.floor(s / 3600))} h`
  if (s < 172_800) return 'ontem'
  return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}
