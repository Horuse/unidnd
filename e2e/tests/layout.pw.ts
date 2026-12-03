import { expect, test } from '@playwright/test'

import { open } from './helpers'

for (const slug of ['multi-container', 'sortable-containers', 'custom-ghost']) {
	test(`the board of ${slug} fits the content width`, async ({ page }) => {
		await open(page, `/examples/svelte/${slug}`)
		const overflow = await page
			.locator('main [data-unidnd-scroll], main [data-unidnd-container]')
			.evaluateAll((nodes) =>
				nodes.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.tagName)
			)
		expect(overflow).toEqual([])
	})
}

test('no docs page scrolls sideways', async ({ page }) => {
	for (const path of [
		'/docs/svelte/installation',
		'/examples/svelte/vertical',
		'/examples/svelte/sidebar'
	]) {
		// eslint-disable-next-line no-await-in-loop
		await page.goto(path)
		// eslint-disable-next-line no-await-in-loop
		const wide = await page.evaluate(
			() => document.documentElement.scrollWidth > document.documentElement.clientWidth
		)
		expect(wide, path).toBe(false)
	}
})
