/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import { expect, test } from '@playwright/test'

import { container, dragAndDrop, dragTo, item, open, order } from './helpers'

const height = async (page: Parameters<typeof order>[0], id: string): Promise<number> =>
	(await container(page, id).boundingBox())?.height ?? 0

test.describe('sidebar', () => {
	test.use({ viewport: { width: 1280, height: 1000 } })

	test.beforeEach(async ({ page }) => {
		await open(page, '/examples/svelte/sidebar')
		await expect(item(page, 'c3')).toBeVisible()
	})

	test('a channel moves to another category and both lists change their height', async ({
		page
	}) => {
		const text = await height(page, 'text')
		const voice = await height(page, 'voice')
		await dragAndDrop(page, item(page, 'c3'), item(page, 'c8'), { y: 8 })
		await expect.poll(async () => (await order(page, 'voice')).includes('c3')).toBe(true)
		expect(await order(page, 'text')).not.toContain('c3')
		await expect.poll(() => height(page, 'text')).toBeLessThan(text)
		await expect.poll(() => height(page, 'voice')).toBeGreaterThan(voice)
	})

	test('a category moves by its title', async ({ page }) => {
		const title = item(page, 'text').locator('h3')
		await dragAndDrop(page, title, item(page, 'voice').locator('h3'))
		const categories = new Set(['info', 'text', 'voice', 'archive'])
		await expect
			.poll(async () => (await order(page, 'sidebar')).filter((id) => categories.has(id)))
			.toEqual(['info', 'voice', 'text', 'archive'])
	})

	test('a collapsed category shows no channels', async ({ page }) => {
		await expect(container(page, 'archive')).toHaveCount(0)
		await item(page, 'archive').getByLabel('Expand').click()
		await expect(item(page, 'c9')).toBeVisible()
		await item(page, 'archive').getByLabel('Collapse').click()
		await expect(item(page, 'c9')).toHaveCount(0)
	})

	test('a channel held over a collapsed category opens it and can drop there', async ({
		page
	}) => {
		await expect(container(page, 'archive')).toHaveCount(0)
		const header = item(page, 'archive').locator('h3')
		await dragTo(page, item(page, 'c3'), header)
		/* eslint-disable no-await-in-loop */
		for (let attempt = 0; attempt < 5; attempt++) {
			const box = await header.boundingBox()
			if (!box) throw new Error('No bounding box')
			await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 })
			await page.waitForTimeout(300)
		}
		/* eslint-enable no-await-in-loop */
		await expect(container(page, 'archive')).toBeVisible()
		await page.waitForTimeout(400)
		const target = await item(page, 'c9').boundingBox()
		if (!target) throw new Error('No bounding box')
		await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2, {
			steps: 10
		})
		await page.mouse.up()
		await expect.poll(async () => (await order(page, 'archive')).includes('c3')).toBe(true)
	})

	test('a list grows smoothly when a channel hovers over it', async ({ page }) => {
		await page.evaluate(() => {
			const heights: number[] = []
			Object.assign(window, { heights })
			const list = document.querySelector('[data-unidnd-container="voice"]')
			const tick = () => {
				heights.push(list?.getBoundingClientRect().height ?? 0)
				requestAnimationFrame(tick)
			}
			requestAnimationFrame(tick)
		})
		await dragTo(page, item(page, 'c3'), item(page, 'c8'))
		await page.waitForTimeout(600)
		await page.mouse.up()
		const heights = await page.evaluate(() => Reflect.get(window, 'heights') as number[])
		const jumps = heights.slice(1).map((h, i) => Math.abs(h - (heights[i] ?? h)))
		expect(Math.max(...jumps)).toBeLessThan(12)
		expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(20)
	})
})
