/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import { expect, test } from '@playwright/test'

import { container, dragAndDrop, dragTo, item, open, order, settle } from './helpers'

test.beforeEach(async ({ page }) => {
	await open(page, '/examples/svelte/multi-container')
	await expect(item(page, '1')).toBeVisible()
})

test('moves a card before the card that it is dropped on', async ({ page }) => {
	await dragAndDrop(page, item(page, '1'), item(page, '4'), { y: 10 })
	expect(await order(page, 'todo')).toEqual(['2', '3'])
	expect(await order(page, 'in-progress')).toEqual(['1', '4', '5'])
})

test('moves a card to the top of another column', async ({ page }) => {
	await dragAndDrop(page, item(page, '7'), item(page, '1'), { y: -10 })
	expect(await order(page, 'todo')).toEqual(['7', '1', '2', '3'])
	expect(await order(page, 'done')).toEqual(['6'])
})

test('target column grows while dragging', async ({ page }) => {
	await dragTo(page, item(page, '1'), container(page, 'in-progress'), { y: 20 })
	await page.waitForTimeout(300)
	await expect(page.locator('body')).toHaveScreenshot('multi-dragging.png')
	await page.mouse.up()
	await settle(page)
})

test('the source column gives back the space of the slot smoothly', async ({ page }) => {
	await dragTo(page, item(page, '1'), item(page, '4'), { y: 10 })
	await page.waitForTimeout(500)
	const list = container(page, 'todo')
	await list.evaluate((el) => {
		const w = window as unknown as { paddings: number[] }
		w.paddings = []
		const tick = () => {
			w.paddings.push(Number.parseFloat(getComputedStyle(el).paddingBottom))
			requestAnimationFrame(tick)
		}
		requestAnimationFrame(tick)
	})
	await page.mouse.up()
	await page.waitForTimeout(700)
	const paddings = await page.evaluate(
		() => (window as unknown as { paddings: number[] }).paddings
	)

	const full = Math.max(...paddings)
	const end = paddings.at(-1) ?? 0
	const between = paddings.filter((p) => p > end + 2 && p < full - 2)
	expect(full, `paddings ${paddings.slice(0, 30).join(', ')}`).toBeGreaterThan(end + 20)
	expect(between.length, `paddings ${paddings.slice(0, 30).join(', ')}`).toBeGreaterThan(3)
})

test('the cards below the source stay in place while the card flies to another column', async ({
	page
}) => {
	await dragTo(page, item(page, '1'), item(page, '4'), { y: 10 })
	await page.waitForTimeout(500)
	const follower = item(page, '2')
	await follower.evaluate((el) => {
		const w = window as unknown as { tops: number[] }
		w.tops = []
		const tick = () => {
			w.tops.push(el.getBoundingClientRect().top)
			requestAnimationFrame(tick)
		}
		requestAnimationFrame(tick)
	})
	await page.mouse.up()
	await page.waitForTimeout(700)
	const tops = await page.evaluate(() => (window as unknown as { tops: number[] }).tops)

	const start = tops[0] ?? 0
	const drift = Math.max(...tops.map((t) => Math.abs(t - start)))
	expect(
		drift,
		`tops ${tops
			.slice(0, 40)
			.map((t) => Math.round(t))
			.join(', ')}`
	).toBeLessThan(3)
})

for (const [from, over, offset, column] of [
	['2', '4', 10, ['1', '3']],
	['4', '6', 10, ['5']],
	['4', '6', -10, ['5']],
	['1', '6', 10, ['2', '3']],
	['6', '1', 10, ['7']]
] as const) {
	test(`the source cards stay in place: ${from} over ${over} at ${String(offset)}`, async ({
		page
	}) => {
		await dragTo(page, item(page, from), item(page, over), { y: offset })
		await page.waitForTimeout(500)
		await page.evaluate((ids) => {
			const w = window as unknown as { log: Record<string, number[]> }
			w.log = {}
			const cards = ids.map(
				(id) => [id, document.querySelector(`[data-unidnd-item="${id}"]`)] as const
			)
			const tick = () => {
				for (const [id, el] of cards)
					(w.log[id] ??= []).push(el?.getBoundingClientRect().top ?? 0)
				requestAnimationFrame(tick)
			}
			requestAnimationFrame(tick)
		}, column)
		await page.mouse.up()
		await page.waitForTimeout(700)
		const log = await page.evaluate(
			() => (window as unknown as { log: Record<string, number[]> }).log
		)
		for (const [id, tops] of Object.entries(log)) {
			const start = tops[0] ?? 0
			const drift = Math.max(...tops.map((t) => Math.abs(t - start)))
			expect(
				drift,
				`card ${id}: ${tops
					.slice(0, 40)
					.map((t) => Math.round(t))
					.join(', ')}`
			).toBeLessThan(3)
		}
	})
}
