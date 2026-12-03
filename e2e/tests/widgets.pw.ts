import { expect, type Page, test } from '@playwright/test'

import { container, dragAndDrop, dragTo, item, open, order, settle } from './helpers'

async function cellOf(page: Page, id: string): Promise<string> {
	return item(page, id).evaluate((el) => {
		const slot = el.closest('[data-unidnd-slot]')
		return slot instanceof HTMLElement ? (slot.getAttribute('style') ?? '') : ''
	})
}

test.beforeEach(async ({ page }) => {
	await open(page, '/examples/svelte/widgets-grid')
	await expect(item(page, 'clock')).toBeVisible()
})

for (const collision of ['push', 'swap', 'none'] as const) {
	test(`moves a widget with collision ${collision}`, async ({ page }) => {
		await page
			.getByRole('radiogroup', { name: 'Collision' })
			.getByRole('radio', { name: collision })
			.click()
		const before = await cellOf(page, 'mail')
		const moves = collision !== 'none'
		await dragAndDrop(page, item(page, 'mail'), item(page, 'calendar'))
		const after = await cellOf(page, 'mail')
		if (moves) expect(after).not.toEqual(before)
		else expect(after).toEqual(before)
		await expect(container(page, 'widgets')).toHaveScreenshot(`widgets-${collision}.png`)
	})
}

test('drops a library widget on the grid', async ({ page }) => {
	await dragAndDrop(page, item(page, 'battery'), item(page, 'photos'), { x: -150 })
	expect(await order(page, 'library')).toEqual(['stocks', 'maps'])
	await expect(container(page, 'widgets').locator('[data-unidnd-item="battery"]')).toHaveCount(1)
})

test('moves a grid widget to the library', async ({ page }) => {
	await dragAndDrop(page, item(page, 'music'), item(page, 'maps'), { y: 10 })
	expect(await order(page, 'library')).toEqual(['battery', 'stocks', 'maps', 'music'])
})

test('widget ghost while dragging', async ({ page }) => {
	await dragTo(page, item(page, 'clock'), item(page, 'photos'))
	await page.waitForTimeout(500)
	await expect(page.locator('body')).toHaveScreenshot('widgets-dragging.png')
	await page.mouse.up()
	await settle(page)
})
