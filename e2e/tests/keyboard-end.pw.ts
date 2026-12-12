import { expect, type Page, test } from '@playwright/test'

import { container, item, open, order } from './helpers'

async function keyboardMove(page: Page, id: string, ...keys: string[]) {
	await item(page, id).focus()
	await page.keyboard.press('Space')
	for (const key of keys) {
		// eslint-disable-next-line no-await-in-loop
		await page.keyboard.press(key)
		// eslint-disable-next-line no-await-in-loop
		await page.waitForTimeout(700)
	}
	await page.keyboard.press('Space')
	await page.waitForTimeout(1200)
}

test('the keyboard drops at the end of the list in the offscreen example', async ({ page }) => {
	await open(page, '/examples/svelte/offscreen-drop')
	await keyboardMove(page, 'New task', 'ArrowRight')
	expect((await order(page, 'backlog')).at(-1)).toBe('New task')
	expect(await order(page, 'inbox')).toEqual([])
})

for (const mode of ['auto', 'scroll', 'clip']) {
	test(`the keyboard drops at the end of a long list, offscreen ${mode}`, async ({ page }) => {
		await open(page, `/e2e/scroll-pin?offscreen=${mode}`)
		await keyboardMove(page, 'x', 'ArrowRight')
		const ids = await order(page, 'b')
		expect(ids).toHaveLength(101)
		expect(ids.at(-1)).toBe('x')
		await expect(container(page, 'a').locator('[data-unidnd-item]')).toHaveCount(0)
	})
}

test('the keyboard goes there and back and the item stays in its list', async ({ page }) => {
	await open(page, '/e2e/scroll-pin')
	await keyboardMove(page, 'x', 'ArrowRight', 'ArrowLeft')
	expect(await order(page, 'a')).toEqual(['x'])
	expect(await order(page, 'b')).toHaveLength(100)
})

test('Escape after the keyboard entered the fixed list returns the item', async ({ page }) => {
	await open(page, '/e2e/scroll-pin')
	await item(page, 'x').focus()
	await page.keyboard.press('Space')
	await page.keyboard.press('ArrowRight')
	await page.waitForTimeout(700)
	await page.keyboard.press('Escape')
	await page.waitForTimeout(1200)
	expect(await order(page, 'a')).toEqual(['x'])
	expect(await order(page, 'b')).toHaveLength(100)
})
