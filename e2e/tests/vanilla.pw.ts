import { expect, test } from '@playwright/test'

import { dragAndDrop } from './helpers'

test('the plain DOM setup of the guide reorders a list', async ({ page }) => {
	await page.goto('/e2e/vanilla')
	const slots = page.locator('#list > [data-id]')
	await expect(slots).toHaveCount(3)
	await dragAndDrop(page, slots.nth(0), slots.nth(2), { y: 20 })
	await expect(slots).toHaveCount(3)
	await expect
		.poll(() => slots.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-id'))))
		.toEqual(['b', 'c', 'a'])
	await dragAndDrop(page, slots.nth(2), slots.nth(0), { y: -20 })
	await expect
		.poll(() => slots.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-id'))))
		.toEqual(['a', 'b', 'c'])
})
