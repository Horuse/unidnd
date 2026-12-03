import { describe, expect, it } from 'bun:test'

import type { ReadonlySignal } from '../src/state'
import { batch, computed, effect, signal, untracked } from '../src/state'

const track = (source: ReadonlySignal<unknown>): unknown => source.value

describe('computed', () => {
	it('computes once for many reads while nothing changes', () => {
		const a = signal(1)
		let runs = 0
		const double = computed(() => {
			runs++
			return a.value * 2
		})
		expect(double.value + double.value + double.peek()).toBe(6)
		expect(runs).toBe(1)
	})

	it('does not recompute for a signal it does not read', () => {
		const a = signal(1)
		const b = signal(1)
		let runs = 0
		const double = computed(() => {
			runs++
			return a.value * 2
		})
		track(double)
		b.value = 5
		track(double)
		expect(runs).toBe(1)
	})

	it('a chain of computed values stays consistent after one write', () => {
		const a = signal(1)
		const b = computed(() => a.value + 1)
		const c = computed(() => b.value * 10)
		expect(c.value).toBe(20)
		a.value = 4
		expect(c.value).toBe(50)
	})

	it('a diamond dependency runs the effect once per change', () => {
		const a = signal(1)
		const left = computed(() => a.value + 1)
		const right = computed(() => a.value + 2)
		const seen: number[] = []
		const stop = effect(() => {
			seen.push(left.value + right.value)
			return undefined
		})
		a.value = 10
		stop()
		expect(seen).toEqual([5, 23])
	})

	it('peek returns the newest value', () => {
		const a = signal(1)
		const b = computed(() => a.value + 1)
		a.value = 9
		expect(b.peek()).toBe(10)
	})
})

describe('signal', () => {
	it('writing the same value does not run an effect', () => {
		const a = signal(1)
		let runs = 0
		const stop = effect(() => {
			track(a)
			runs++
			return undefined
		})
		a.value = 1
		stop()
		expect(runs).toBe(1)
	})

	it('a new object with the same content does run an effect', () => {
		const a = signal({ x: 1 })
		let runs = 0
		const stop = effect(() => {
			track(a)
			runs++
			return undefined
		})
		a.value = { x: 1 }
		stop()
		expect(runs).toBe(2)
	})
})

describe('effect', () => {
	it('stops for good after the stop function', () => {
		const a = signal(0)
		let runs = 0
		const stop = effect(() => {
			track(a)
			runs++
			return undefined
		})
		stop()
		a.value = 1
		a.value = 2
		expect(runs).toBe(1)
	})

	it('tracks only the signals that the last run read', () => {
		const flag = signal(true)
		const a = signal(0)
		const b = signal(0)
		let runs = 0
		const stop = effect(() => {
			runs++
			track(flag.value ? a : b)
			return undefined
		})
		b.value = 1
		expect(runs).toBe(1)
		flag.value = false
		expect(runs).toBe(2)
		a.value = 1
		expect(runs).toBe(2)
		b.value = 2
		expect(runs).toBe(3)
		stop()
	})

	it('does not track a read inside untracked', () => {
		const a = signal(0)
		const b = signal(0)
		let runs = 0
		const stop = effect(() => {
			runs++
			track(a)
			untracked(() => b.value)
			return undefined
		})
		b.value = 1
		expect(runs).toBe(1)
		stop()
	})
})

describe('effect cleanup', () => {
	it('runs the returned cleanup before each rerun and once on stop', () => {
		const a = signal(0)
		const log: string[] = []
		const stop = effect(() => {
			const value = a.value
			log.push(`run ${String(value)}`)
			return () => {
				log.push(`clean ${String(value)}`)
			}
		})
		a.value = 1
		stop()
		expect(log).toEqual(['run 0', 'clean 0', 'run 1', 'clean 1'])
	})
})

describe('batch', () => {
	it('runs an effect once for many writes and shows the final value', () => {
		const a = signal(0)
		const b = signal(0)
		const seen: string[] = []
		const stop = effect(() => {
			seen.push(`${String(a.value)}:${String(b.value)}`)
			return undefined
		})
		batch(() => {
			a.value = 1
			b.value = 2
		})
		stop()
		expect(seen).toEqual(['0:0', '1:2'])
	})

	it('nested batches flush once, at the outer end', () => {
		const a = signal(0)
		let runs = 0
		const stop = effect(() => {
			track(a)
			runs++
			return undefined
		})
		batch(() => {
			batch(() => {
				a.value = 1
			})
			expect(runs).toBe(1)
			a.value = 2
		})
		stop()
		expect(runs).toBe(2)
	})

	it('returns the value of the callback', () => {
		expect(batch(() => 42)).toBe(42)
	})

	it('still ends the batch when the callback throws', () => {
		const a = signal(0)
		let runs = 0
		const stop = effect(() => {
			track(a)
			runs++
			return undefined
		})
		expect(() =>
			batch(() => {
				a.value = 1
				throw new Error('boom')
			})
		).toThrow('boom')
		a.value = 2
		stop()
		expect(runs).toBe(3)
	})
})
