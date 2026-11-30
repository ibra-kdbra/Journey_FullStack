import { describe, it, expect } from 'vitest'
import { shuffle } from '@/lib/utils'

// Small deterministic PRNG (mulberry32) so the statistical test is reproducible
function seeded(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('shuffle', () => {
  it('returns a permutation of the input', () => {
    const input = ['a', 'b', 'c', 'd']
    const out = shuffle(input, seeded(1))
    expect(out).toHaveLength(4)
    expect([...out].sort()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('does not mutate the input array', () => {
    const input = ['a', 'b', 'c', 'd']
    const copy = [...input]
    const out = shuffle(input, seeded(2))
    expect(input).toEqual(copy)
    expect(out).not.toBe(input)
  })

  it('handles empty and single-element arrays', () => {
    expect(shuffle([])).toEqual([])
    expect(shuffle(['x'])).toEqual(['x'])
  })

  it('produces every permutation of 3 items with roughly equal frequency', () => {
    const random = seeded(12345)
    const runs = 60000
    const counts = new Map<string, number>()
    for (let i = 0; i < runs; i++) {
      const key = shuffle([1, 2, 3], random).join('')
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    expect(counts.size).toBe(6)
    const expected = runs / 6
    for (const count of counts.values()) {
      // within 5% of the expected 10000 (about 5 standard deviations)
      expect(Math.abs(count - expected) / expected).toBeLessThan(0.05)
    }
  })
})
