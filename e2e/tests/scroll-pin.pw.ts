/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import { expect, type Page, test } from '@playwright/test'

import { container, item, open } from './helpers'

interface Log {
	tops: number[]
	clipped: boolean
	/** Frames in which the ghost flew after the release. */
	flight: number
	/** Frames in which a ghost was visible again after the clip had started. */
	uncut: number
	/** The biggest left or right cut of the ghost, in px. */
	sideCut: number
}

async function dropAtEnd(
	page: Page,
	query: string,
	startTop: number,
	fraction: number,
	sideOffset = 0
) {
	await open(page, `/e2e/scroll-pin${query}`)
	const list = container(page, 'b')
	await list.evaluate((el, top) => {
		el.scrollTop = top
	}, startTop)
	await page.evaluate(() => {
		const el = document.querySelector('[data-unidnd-container="b"]')
		const state: Log = { tops: [], clipped: false, flight: 0, uncut: 0, sideCut: 0 }
		Object.assign(window, { scrollLog: state })
		const tick = () => {
			if (el) state.tops.push(el.scrollTop)
			const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
			if (ghost?.style.clipPath) {
				state.clipped = true
				const [, right = 0, , left = 0] = (
					/inset\(([^)]*)\)/.exec(ghost.style.clipPath)?.[1] ?? ''
				)
					.split(/\s+/)
					.map(parseFloat)
				state.sideCut = Math.max(state.sideCut, right, left)
			} else if (ghost && state.clipped) state.uncut++
			if (ghost?.dataset.status === 'dropping') state.flight++
			requestAnimationFrame(tick)
		}
		requestAnimationFrame(tick)
	})
	const from = await item(page, 'x').boundingBox()
	const to = await list.boundingBox()
	if (!from || !to) throw new Error('No bounding box')
	await page.mouse.move(from.x + 20, from.y + 20)
	await page.mouse.down()
	await page.mouse.move(from.x + 30, from.y + 30, { steps: 4 })
	await page.mouse.move(to.x + to.width / 2 + sideOffset, to.y + to.height * fraction, {
		steps: 20
	})
	await page.mouse.up()
	await expect(page.locator('.unidnd-ghost')).toHaveCount(0)
	await page.waitForTimeout(300)
	return page.evaluate(() => Reflect.get(window, 'scrollLog') as Log)
}

const CASES = [
	[0, 0.5],
	[0, 0.1],
	[0, 0.9],
	[2500, 0.1],
	[2500, 0.9]
] as const

for (const [startTop, fraction] of CASES) {
	test(`scroll mode scrolls once to the end, from ${startTop}, released at ${fraction}`, async ({
		page
	}) => {
		const log = await dropAtEnd(page, '?offscreen=scroll', startTop, fraction)
		expect(log.tops.at(-1) ?? 0).toBeGreaterThanOrEqual(Math.max(...log.tops) - 2)
		await expect(item(page, 'x')).toBeInViewport()
	})
}

test('auto mode clips a far drop and does not scroll', async ({ page }) => {
	const log = await dropAtEnd(page, '', 0, 0.5)
	expect(Math.max(...log.tops)).toBe(0)
	expect(log.clipped).toBe(true)
	expect(log.flight).toBeGreaterThan(8)
})

test('the clipped ghost stays cut until it is removed', async ({ page }) => {
	const log = await dropAtEnd(page, '', 0, 0.5)
	expect(log.uncut).toBe(0)
})

test('a ghost that is released beside the list is not cut at the side', async ({ page }) => {
	const log = await dropAtEnd(page, '', 0, 0.5, 20)
	expect(log.clipped).toBe(true)
	expect(log.sideCut).toBe(0)
})

test('auto mode still scrolls a near drop', async ({ page }) => {
	const log = await dropAtEnd(page, '', 5000, 0.5)
	expect(Math.max(...log.tops)).toBeGreaterThan(5000)
	await expect(item(page, 'x')).toBeInViewport()
})

test('a large limit makes auto mode scroll a far drop', async ({ page }) => {
	const log = await dropAtEnd(page, '?limit=100000', 0, 0.5)
	expect(Math.max(...log.tops)).toBeGreaterThan(5000)
	expect(log.clipped).toBe(false)
})

test('clip mode does not scroll a near drop', async ({ page }) => {
	const log = await dropAtEnd(page, '?offscreen=clip', 5000, 0.5)
	expect(Math.max(...log.tops)).toBeLessThanOrEqual(5000)
})
