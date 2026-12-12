import { expect, test } from '@playwright/test'

import { item, open } from './helpers'

test('a keyboard move does not shuttle the neighbours back and forth', async ({ page }) => {
	await open(page, '/examples/svelte/widgets-grid')
	await page.getByRole('button', { name: 'Edit' }).click()
	await page.waitForTimeout(500)
	await item(page, 'clock').focus()
	await page.keyboard.press('Space')
	await page.waitForTimeout(600)
	await page.evaluate(() => {
		const samples: number[][] = []
		Object.assign(window, { samples })
		const tick = () => {
			const r = document
				.querySelector('[data-unidnd-item="weather"]')
				?.getBoundingClientRect()
			if (r) samples.push([r.x, r.y])
			requestAnimationFrame(tick)
		}
		tick()
	})
	/* eslint-disable no-await-in-loop */
	for (const key of ['ArrowRight', 'ArrowRight']) {
		await page.evaluate(() => {
			const samples: unknown = Reflect.get(window, 'samples')
			if (Array.isArray(samples)) samples.length = 0
		})
		await page.keyboard.press(key)
		await page.waitForTimeout(1500)
		const reversals = await page.evaluate(() => {
			const raw: unknown = Reflect.get(window, 'samples')
			if (!Array.isArray(raw)) return -1
			const samples = raw.map((row: unknown) => (Array.isArray(row) ? row.map(Number) : []))
			let total = 0
			for (const axis of [0, 1]) {
				let previous = 0
				for (let i = 1; i < samples.length; i++) {
					const d = Math.sign((samples[i]?.[axis] ?? 0) - (samples[i - 1]?.[axis] ?? 0))
					if (d === 0) continue
					if (previous !== 0 && d !== previous) total++
					previous = d
				}
			}
			return total
		})
		expect(reversals, key).toBe(0)
	}
	/* eslint-enable no-await-in-loop */
	await page.keyboard.press('Space')
})
