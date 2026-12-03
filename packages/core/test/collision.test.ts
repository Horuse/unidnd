import { describe, expect, it } from 'bun:test'

import { centerPoint, closestCenter, cursorOver, overlap, type Zone } from '../src/collision'
import { rect } from '../src/geometry'

const zones: Zone<number>[] = [
	{ containerId: 'a', target: 0, rect: rect(0, 0, 100, 100) },
	{ containerId: 'a', target: 1, rect: rect(100, 0, 100, 100) }
]

describe('collision', () => {
	it('centerPoint uses the ghost center', () => {
		const hit = centerPoint({ zones, pointer: { x: 0, y: 0 }, ghost: rect(120, 10, 40, 40) })
		expect(hit?.target).toBe(1)
	})

	it('cursorOver uses the pointer', () => {
		const hit = cursorOver({ zones, pointer: { x: 10, y: 10 }, ghost: rect(120, 10, 40, 40) })
		expect(hit?.target).toBe(0)
	})

	it('closestCenter returns the nearest zone even with no overlap', () => {
		const hit = closestCenter({ zones, pointer: { x: 0, y: 0 }, ghost: rect(400, 0, 10, 10) })
		expect(hit?.target).toBe(1)
	})

	it('overlap respects a percent threshold', () => {
		const ghost = rect(90, 0, 40, 40)
		expect(overlap('50%')({ zones, pointer: { x: 0, y: 0 }, ghost })?.target).toBe(1)
		expect(overlap(35)({ zones, pointer: { x: 0, y: 0 }, ghost })).toBeNull()
	})
})

describe('zone shapes', () => {
	it('uses contains of a zone instead of its rect', () => {
		const round = {
			containerId: 'a',
			target: 1,
			rect: { x: 0, y: 0, width: 100, height: 100 },
			contains: (p: { x: number; y: number }) => Math.hypot(p.x - 50, p.y - 50) <= 50
		}
		const context = { zones: [round], pointer: { x: 2, y: 2 }, ghost: round.rect }
		expect(cursorOver(context)).toBeNull()
		expect(cursorOver({ ...context, pointer: { x: 50, y: 50 } })).toBe(round)
	})
})
