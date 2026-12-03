import { describe, expect, it } from 'bun:test'

import { batch, computed, effect, signal, subscribe, untracked } from '../src/state'

describe('state', () => {
	it('computed follows its signals', () => {
		const count = signal(1)
		const double = computed(() => count.value * 2)
		expect(double.value).toBe(2)
		count.value = 5
		expect(double.value).toBe(10)
	})

	it('effect runs again on change and stops on dispose', () => {
		const count = signal(0)
		const seen: number[] = []
		const stop = effect(() => {
			seen.push(count.value)
			return undefined
		})
		count.value = 1
		stop()
		count.value = 2
		expect(seen).toEqual([0, 1])
	})

	it('batch sends one update for many writes', () => {
		const a = signal(0)
		const b = signal(0)
		const sums: number[] = []
		effect(() => {
			sums.push(a.value + b.value)
			return undefined
		})
		batch(() => {
			a.value = 1
			b.value = 1
		})
		expect(sums).toEqual([0, 2])
	})

	it('untracked and peek do not add a dependency', () => {
		const count = signal(0)
		let runs = 0
		effect(() => {
			untracked(() => count.value)
			void count.peek()
			runs++
			return undefined
		})
		count.value = 1
		expect(runs).toBe(1)
	})

	it('subscribe skips the first value', () => {
		const count = signal(0)
		const seen: number[] = []
		const stop = subscribe(
			() => count.value,
			(value) => {
				seen.push(value)
			}
		)
		count.value = 3
		stop()
		count.value = 4
		expect(seen).toEqual([3])
	})
})
