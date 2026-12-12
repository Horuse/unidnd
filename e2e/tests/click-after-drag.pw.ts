import { expect, type Page, test } from '@playwright/test'

import { dragTo, item, open, order, settle } from './helpers'

const clicks = (page: Page) => page.getByTestId('clicks')

test.beforeEach(async ({ page }) => {
	await open(page, '/e2e/click')
})

test('a drag that ends over its own card does not click the card', async ({ page }) => {
	await dragTo(page, item(page, '1'), item(page, '1'), { y: 12 })
	await page.mouse.up()
	await settle(page)
	expect(await order(page, 'a')).toEqual(['1', '2', '3'])
	await expect(clicks(page)).toHaveText('0')
})

test('a drag to another list does not click a card', async ({ page }) => {
	await dragTo(page, item(page, '1'), item(page, '4'), { y: -10 })
	await page.mouse.up()
	await settle(page)
	expect(await order(page, 'b')).toContain('1')
	await expect(clicks(page)).toHaveText('0')
})

test('a drag cancelled with Escape does not click the card', async ({ page }) => {
	await dragTo(page, item(page, '1'), item(page, '1'), { y: 12 })
	await page.keyboard.press('Escape')
	await page.mouse.up()
	await settle(page)
	expect(await order(page, 'a')).toEqual(['1', '2', '3'])
	await expect(clicks(page)).toHaveText('0')
})

test('a plain click after a drag opens the card', async ({ page }) => {
	await dragTo(page, item(page, '1'), item(page, '1'), { y: 12 })
	await page.mouse.up()
	await settle(page)
	await page.waitForTimeout(200)
	await item(page, '2').click()
	await expect(clicks(page)).toHaveText('1')
})

test('a plain click without a drag opens the card', async ({ page }) => {
	await item(page, '2').click()
	await expect(clicks(page)).toHaveText('1')
})
