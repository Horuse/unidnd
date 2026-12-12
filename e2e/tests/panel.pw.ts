import { expect, test } from '@playwright/test'

import { dragTo, item, open } from './helpers'

test.describe('settings panel', () => {
	test.use({ viewport: { width: 1280, height: 1200 } })

	test.beforeEach(async ({ page }) => {
		await open(page, '/examples/svelte/vertical')
		await page
			.locator('main')
			.getByRole('button', { name: /^Settings/ })
			.click()
	})

	test('starts without changes and keeps the shown source clean', async ({ page }) => {
		await expect(page.locator('[data-playground-code]')).toContainText('No changes')
		await expect(page.locator('main figure[data-code]')).not.toContainText('playground')
	})

	test('the preview mode changes the running example and the generated code', async ({
		page
	}) => {
		await page
			.getByRole('radiogroup', { name: 'Preview mode' })
			.getByRole('radio', { name: 'Slide' })
			.click()
		await expect(page.locator('[data-playground-code]')).toContainText('slidePlaceholder()')
		await page
			.locator('[data-unidnd-container]')
			.first()
			.evaluate((el) => {
				el.scrollIntoView({ block: 'center' })
			})
		await dragTo(page, item(page, '1'), item(page, '3'))
		await page.waitForTimeout(300)
		await page
			.locator('.unidnd-placeholder')
			.first()
			.evaluate((el) => {
				el.setAttribute('data-first', '')
			})
		const target = await item(page, '4').boundingBox()
		if (!target) throw new Error('No bounding box')
		await page.mouse.move(target.x + 20, target.y + target.height / 2, { steps: 8 })
		await page.waitForTimeout(400)
		expect(
			await page
				.locator('[data-unidnd-container]')
				.first()
				.evaluate((el) => el.scrollTop)
		).toBe(0)
		await expect(page.locator('.unidnd-placeholder[data-first]')).toHaveCount(1)
		await expect(page.locator('.unidnd-placeholder')).toHaveCount(1)
		await page.mouse.up()
	})

	test('the scroll settings reach the auto scroll plugin', async ({ page }) => {
		await page.getByLabel('Max scroll speed').fill('5')
		await page.getByLabel('Max scroll speed').blur()
		await expect(page.locator('[data-playground-code]')).toContainText('maxSpeed: 5')
		const list = page.locator('[data-unidnd-container]').first()
		const box = await list.boundingBox()
		const source = await item(page, '3').boundingBox()
		if (!box || !source) throw new Error('No bounding box')
		const x = source.x + source.width / 2
		await page.mouse.move(x, source.y + source.height / 2)
		await page.mouse.down()
		await page.mouse.move(x + 8, source.y + 20, { steps: 4 })
		await page.mouse.move(x, box.y + box.height - 12, { steps: 12 })
		await page.waitForTimeout(600)
		const slow = await list.evaluate((el) => el.scrollTop)
		await page.mouse.up()
		expect(slow).toBeGreaterThan(0)
		expect(slow).toBeLessThan(600)
	})

	test('reset returns the example to its own options', async ({ page }) => {
		const halves = page
			.getByRole('radiogroup', { name: 'Zone geometry' })
			.getByRole('radio', { name: 'Halves' })
		await halves.click()
		await expect(halves).toHaveAttribute('aria-checked', 'true')
		await expect(page.locator('[data-playground-code]')).toContainText('listHalves')
		await page.getByRole('button', { name: 'Reset' }).click()
		await expect(page.locator('[data-playground-code]')).toContainText('No changes')
	})
})
