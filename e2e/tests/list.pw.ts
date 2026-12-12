/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import { expect, test } from '@playwright/test'

import { container, dragAndDrop, dragTo, item, open, order, settle } from './helpers'

const initial = ['1', '2', '3', '4', '5', '6', '7', '8']

test.beforeEach(async ({ page }) => {
	await open(page, '/examples/svelte/vertical')
	await expect(item(page, '1')).toBeVisible()
})

test('pointer drag moves an item down', async ({ page }) => {
	await dragAndDrop(page, item(page, '1'), item(page, '3'), { y: 10 })
	expect((await order(page, 'vertical-list')).slice(0, 8)).toEqual([
		'2',
		'3',
		'1',
		'4',
		'5',
		'6',
		'7',
		'8'
	])
})

test('pointer drag moves an item up', async ({ page }) => {
	await dragAndDrop(page, item(page, '4'), item(page, '3'), { y: -10 })
	expect((await order(page, 'vertical-list')).slice(0, 8)).toEqual([
		'1',
		'2',
		'4',
		'3',
		'5',
		'6',
		'7',
		'8'
	])
})

test('neighbours shift during drag', async ({ page }) => {
	await container(page, 'vertical-list').evaluate((el) => {
		el.scrollIntoView({ block: 'center' })
	})
	await dragTo(page, item(page, '1'), item(page, '3'), { y: 10 })
	await page.waitForTimeout(300)
	expect(await container(page, 'vertical-list').evaluate((el) => el.scrollTop)).toBe(0)
	await expect(container(page, 'vertical-list')).toHaveScreenshot('vertical-dragging.png')
	await page.mouse.up()
	await settle(page)
	await expect(container(page, 'vertical-list')).toHaveScreenshot('vertical-dropped.png')
})

test('Escape cancels the drag', async ({ page }) => {
	await dragTo(page, item(page, '1'), item(page, '5'))
	await page.keyboard.press('Escape')
	await page.mouse.up()
	await settle(page)
	expect((await order(page, 'vertical-list')).slice(0, 8)).toEqual(initial)
})

test('keyboard moves an item', async ({ page }) => {
	await item(page, '2').focus()
	await page.keyboard.press('Space')
	await page.keyboard.press('ArrowDown')
	await page.keyboard.press('ArrowDown')
	await page.keyboard.press('Space')
	await settle(page)
	expect((await order(page, 'vertical-list')).slice(0, 8)).toEqual([
		'1',
		'3',
		'4',
		'2',
		'5',
		'6',
		'7',
		'8'
	])
})

test('the neighbours open the place smoothly while the ghost flies back', async ({ page }) => {
	const box = await item(page, '1').boundingBox()
	const second = item(page, '2')
	if (!box) throw new Error('no item')
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
	await page.mouse.down()
	await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 10, { steps: 4 })
	await page.mouse.move(40, 20, { steps: 10 })
	await page.waitForTimeout(500)

	await second.evaluate((el) => {
		const w = window as unknown as { samples: number[] }
		w.samples = []
		const content = el.querySelector<HTMLElement>('[data-unidnd-content]') ?? el
		const tick = () => {
			w.samples.push(new DOMMatrix(getComputedStyle(content).transform).m42)
			requestAnimationFrame(tick)
		}
		requestAnimationFrame(tick)
	})
	await page.mouse.up()
	await page.waitForTimeout(700)
	const samples = await page.evaluate(() => (window as unknown as { samples: number[] }).samples)

	const start = samples[0] ?? 0
	const between = samples.filter((v) => Math.abs(v) > 2 && Math.abs(v) < Math.abs(start) - 2)
	expect(Math.abs(start), `start ${start}`).toBeGreaterThan(10)
	expect(between.length, `samples ${samples.slice(0, 40).join(', ')}`).toBeGreaterThan(3)
})
