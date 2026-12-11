/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import { expect, test } from '@playwright/test'

import { container, item, open } from './helpers'

const CASES = [
	[0, 0.5],
	[0, 0.1],
	[0, 0.9],
	[2500, 0.1],
	[2500, 0.9]
] as const

for (const [startTop, fraction] of CASES) {
	test(`a drop with placeAt at the end scrolls the list once, from ${startTop}, released at ${fraction}`, async ({
		page
	}) => {
		await open(page, '/e2e/scroll-pin')
		const list = container(page, 'b')
		await list.evaluate((el, top) => {
			el.scrollTop = top
		}, startTop)
		await page.evaluate(() => {
			const el = document.querySelector('[data-unidnd-container="b"]')
			const log: number[] = []
			Object.assign(window, { scrollLog: log })
			const tick = () => {
				if (el) log.push(el.scrollTop)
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
		await page.mouse.move(to.x + to.width / 2, to.y + to.height * fraction, { steps: 20 })
		await page.mouse.up()
		await expect(page.locator('.unidnd-ghost')).toHaveCount(0)
		await page.waitForTimeout(300)
		const log = await page.evaluate(() => Reflect.get(window, 'scrollLog') as number[])
		expect(log.at(-1) ?? 0).toBeGreaterThanOrEqual(Math.max(...log) - 2)
		await expect(item(page, 'x')).toBeInViewport()
	})
}
