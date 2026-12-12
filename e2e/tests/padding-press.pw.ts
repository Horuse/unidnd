import { expect, test } from '@playwright/test'

import { open } from './helpers'

for (const url of [
	'/examples/svelte/filtered-board',
	'/examples/svelte/vertical',
	'/examples/svelte/offscreen-drop'
]) {
	test(`a press 4px inside the edge of a card starts a drag, ${url}`, async ({ page }) => {
		await open(page, url)
		const box = await page.locator('[data-unidnd-item]').first().boundingBox()
		if (!box) throw new Error('No bounding box')
		await page.mouse.move(box.x + 4, box.y + box.height / 2)
		await page.mouse.down()
		await page.mouse.move(box.x + 24, box.y + box.height / 2 + 20, { steps: 8 })
		await expect(page.locator('.unidnd-ghost')).toHaveCount(1)
		await page.mouse.up()
	})
}
