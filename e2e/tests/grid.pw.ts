/* eslint-disable no-await-in-loop */
import { expect, test } from '@playwright/test'

import { container, dragAndDrop, dragTo, item, open, order, settle } from './helpers'

test.beforeEach(async ({ page }) => {
	await open(page, '/examples/svelte/grid')
	await expect(item(page, '1')).toBeVisible()
})

test('pointer drag reorders the grid', async ({ page }) => {
	await dragAndDrop(page, item(page, '3'), item(page, '7'))
	const ids = await order(page, 'grid')
	expect(ids.indexOf('3')).toBeGreaterThan(ids.indexOf('6'))
	expect(ids).toHaveLength(24)
})

test('grid reflow while dragging', async ({ page }) => {
	await dragTo(page, item(page, '1'), item(page, '8'))
	await page.waitForTimeout(300)
	await expect(container(page, 'grid')).toHaveScreenshot('grid-dragging.png')
	await page.mouse.up()
	await settle(page)
})

test('the grid keeps one height at every position with fractional item heights', async ({
	page
}) => {
	await page.addStyleTag({ content: '.unidnd-item { height: 68.6px !important; }' })
	const height = () => container(page, 'grid').evaluate((el) => el.getBoundingClientRect().height)
	await page.waitForTimeout(100)
	const first = await item(page, '1').boundingBox()
	if (!first) throw new Error('no item')
	const rest = await height()
	await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2)
	await page.mouse.down()
	await page.mouse.move(first.x + first.width / 2 + 10, first.y + first.height / 2 + 10, {
		steps: 5
	})

	const heights: number[] = []
	for (const id of ['3', '9', '15', '21', '24', '12']) {
		const box = await item(page, id).boundingBox()
		if (!box) throw new Error(`no item ${id}`)
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 })
		await page.waitForTimeout(350)
		heights.push(await height())
	}
	await page.mouse.up()
	await settle(page)

	expect(
		Math.max(...heights) - Math.min(...heights),
		`heights ${heights.join(', ')} rest ${rest}`
	).toBeLessThan(1)
})
