import { expect, test } from '@playwright/test'

import { item, open } from './helpers'

test('the target does not flip on the border of two containers', async ({ page }) => {
	await open(page, '/examples/svelte/widgets-grid')
	await page.getByRole('button', { name: 'Edit' }).click()
	await page.waitForTimeout(300)
	const box = await item(page, 'calendar').boundingBox()
	if (!box) throw new Error('No bounding box')
	const y = box.y + box.height / 2
	await page.mouse.move(box.x + 260, y)
	await page.mouse.down()
	await page.mouse.move(box.x + 275, y, { steps: 6 })
	const targets: string[] = []
	const note = async () => {
		const text = await page.evaluate(() =>
			Array.from(document.querySelectorAll('[aria-live]'))
				.map((e) => e.textContent)
				.join('|')
		)
		if (targets.at(-1) !== text) targets.push(text)
	}
	for (let i = 0; i < 160; i++) {
		// eslint-disable-next-line no-await-in-loop
		await page.mouse.move(box.x + 275 + i * 1.5, y - i * 1.1)
		// eslint-disable-next-line no-await-in-loop
		await page.waitForTimeout(16)
		// eslint-disable-next-line no-await-in-loop
		await note()
	}
	for (let i = 0; i < 40; i++) {
		// eslint-disable-next-line no-await-in-loop
		await page.waitForTimeout(16)
		// eslint-disable-next-line no-await-in-loop
		await note()
	}
	await page.mouse.up()
	expect(targets.length).toBeLessThan(8)
})
