import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  addToHistory,
  HISTORY_MAX,
  loadHistory,
  relativeTime,
  saveHistory,
  type HistoryItem,
} from './history'

const KEY = 'zzlink_history'

const item = (n: number): HistoryItem => ({
  id: String(n),
  link: `https://wa.me/${String(n)}`,
  display: `+55 ${String(n)}`,
  ts: n,
})

const blocked = (): never => {
  throw new Error('blocked')
}

describe('stored history', () => {
  let store: Map<string, string>

  beforeEach(() => {
    store = new Map()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('is empty when nothing was saved', () => {
    expect(loadHistory()).toEqual([])
  })

  it('reads back what was saved', () => {
    saveHistory([item(2), item(1)])
    expect(loadHistory()).toEqual([item(2), item(1)])
  })

  it.each(['{not json', '{"id":"1"}', 'null', '"text"'])('ignores %s', (text) => {
    store.set(KEY, text)
    expect(loadHistory()).toEqual([])
  })

  it('drops only the broken items', () => {
    const broken = [
      null,
      'text',
      { id: '1' },
      { ...item(3), ts: 'yesterday' },
      { ...item(4), link: 5 },
      { ...item(5), display: null },
      { ...item(6), id: 6 },
    ]
    store.set(KEY, JSON.stringify([item(1), ...broken, item(2)]))
    expect(loadHistory()).toEqual([item(1), item(2)])
  })

  it('keeps working when the browser blocks the storage', () => {
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
    expect(loadHistory()).toEqual([])
    expect(() => {
      saveHistory([item(1)])
    }).not.toThrow()
  })
})

describe('addToHistory', () => {
  it('puts the new item first', () => {
    expect(addToHistory([item(1)], item(2))).toEqual([item(2), item(1)])
  })

  it('moves a repeated link to the top instead of duplicating it', () => {
    const again = { ...item(1), id: 'new', ts: 99 }
    expect(addToHistory([item(2), item(1)], again)).toEqual([again, item(2)])
  })

  it('keeps the most recent items when it is full', () => {
    const full = Array.from({ length: HISTORY_MAX }, (_, i) => item(i))
    const result = addToHistory(full, item(100))
    expect(result).toHaveLength(20)
    expect(result[0]).toEqual(item(100))
    expect(result).not.toContainEqual(item(19))
  })
})

describe('relativeTime', () => {
  const now = new Date(2027, 0, 20, 12).getTime()

  it.each([
    [59, 'agora'],
    [60, 'há 1 min'],
    [3599, 'há 59 min'],
    [3600, 'há 1 h'],
    [86_399, 'há 23 h'],
    [86_400, 'ontem'],
    [172_799, 'ontem'],
    [172_800, '18/01'],
  ])('%i seconds ago is "%s"', (seconds, text) => {
    expect(relativeTime(now - seconds * 1000, now)).toBe(text)
  })
})
