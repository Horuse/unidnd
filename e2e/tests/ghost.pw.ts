/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import { expect, test } from '@playwright/test'

import { item, open } from './helpers'

test('the ghost keeps the size of the item', async ({ page }) => {
	await open(page, '/examples/svelte/vertical')
	await page.evaluate(() => {
		const w = window as unknown as { samples: number[] }
		w.samples = []
		const tick = () => {
			const ghost = document.querySelector('.unidnd-ghost')
			if (ghost) w.samples.push(ghost.getBoundingClientRect().width)
			requestAnimationFrame(tick)
		}
		requestAnimationFrame(tick)
	})
	const box = await item(page, '3').boundingBox()
	if (!box) throw new Error('no item')
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
	await page.mouse.down()
	await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 20, { steps: 4 })
	await page.waitForTimeout(600)
	const samples = await page.evaluate(() => (window as unknown as { samples: number[] }).samples)
	await page.mouse.up()

	expect(samples.length).toBeGreaterThan(5)
	expect(samples[0] ?? 0, `first ${samples[0]}, item ${box.width}`).toBeLessThan(box.width * 1.05)
	expect(samples.at(-1) ?? 0).toBeLessThan(box.width * 1.05)
})
