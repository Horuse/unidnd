/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import { expect, type Page, test } from '@playwright/test'

import { dragAndDrop, dragTo, item, open, order, settle } from './helpers'

async function setFilter(page: Page, name: string): Promise<void> {
	await page
		.getByRole('radiogroup', { name: 'Filter' })
		.getByRole('radio', { name, exact: true })
		.click()
}

test.beforeEach(async ({ page }) => {
	await open(page, '/examples/svelte/filtered-board')
	await expect(item(page, '1')).toBeVisible()
})

test('with no filter the cards sort as usual', async ({ page }) => {
	await dragAndDrop(page, item(page, '1'), item(page, '3'), { y: 10 })
	expect((await order(page, 'todo')).indexOf('1')).toBeGreaterThan(0)
})

test('with a filter a card cannot move inside its column, and nothing shifts', async ({ page }) => {
	await setFilter(page, 'bug')
	await expect(item(page, '2')).toHaveCount(0)
	await page.evaluate(() => {
		const tops: Record<string, number[]> = {}
		Object.assign(window, { tops })
		const tick = () => {
			for (const id of ['3']) {
				const el = document.querySelector(`[data-unidnd-item="${id}"]:not(.unidnd-ghost)`)
				;(tops[id] ??= []).push(el?.getBoundingClientRect().top ?? 0)
			}
			requestAnimationFrame(tick)
		}
		requestAnimationFrame(tick)
	})
	await dragTo(page, item(page, '1'), item(page, '3'), { y: 10 })
	await page.waitForTimeout(400)
	await page.mouse.up()
	await settle(page)
	const tops = await page.evaluate(() => Reflect.get(window, 'tops') as Record<string, number[]>)
	const list = tops['3'] ?? []
	expect(Math.max(...list) - Math.min(...list)).toBeLessThanOrEqual(1)
	expect(await order(page, 'todo')).toEqual(['1', '3'])
	await setFilter(page, 'all')
	expect(await order(page, 'todo')).toEqual(['1', '2', '3', '4'])
})

test('with a filter a card from another column goes to the end of the full column', async ({
	page
}) => {
	await setFilter(page, 'bug')
	await dragAndDrop(page, item(page, '1'), item(page, '7'), { y: -10 })
	await setFilter(page, 'all')
	expect(await order(page, 'done')).toEqual(['7', '8', '1'])
	expect(await order(page, 'todo')).toEqual(['2', '3', '4'])
})

test('with a filter the keyboard does not reorder a column', async ({ page }) => {
	await setFilter(page, 'bug')
	await item(page, '1').focus()
	await page.keyboard.press('Space')
	await page.keyboard.press('ArrowDown')
	await page.keyboard.press('Space')
	await settle(page)
	await setFilter(page, 'all')
	expect(await order(page, 'todo')).toEqual(['1', '2', '3', '4'])
})

test('the order is free again when the filter is off', async ({ page }) => {
	await setFilter(page, 'bug')
	await setFilter(page, 'all')
	await dragAndDrop(page, item(page, '1'), item(page, '3'), { y: 10 })
	expect((await order(page, 'todo')).indexOf('1')).toBeGreaterThan(0)
})

async function setRole(page: Page, name: string): Promise<void> {
	await page
		.getByRole('radiogroup', { name: 'Role' })
		.getByRole('radio', { name, exact: true })
		.click()
}

test('a member cannot drag the card of another author', async ({ page }) => {
	await setRole(page, 'member')
	await dragAndDrop(page, item(page, '2'), item(page, '5'))
	expect(await order(page, 'todo')).toEqual(['1', '2', '3', '4'])
})

test('a member can move a card to Done only from Review', async ({ page }) => {
	await setRole(page, 'member')
	await dragAndDrop(page, item(page, '3'), item(page, '7'))
	expect(await order(page, 'done')).toEqual(['7', '8'])
	await dragAndDrop(page, item(page, '9'), item(page, '7'))
	expect(await order(page, 'done')).toContain('9')
})

test('no card goes above the urgent card', async ({ page }) => {
	await dragAndDrop(page, item(page, '3'), item(page, '1'), { y: -10 })
	expect((await order(page, 'todo'))[0]).toBe('1')
})

test('a search locks the order', async ({ page }) => {
	await page.getByRole('searchbox', { name: 'Search' }).fill('c')
	await dragAndDrop(page, item(page, '3'), item(page, '4'), { y: 10 })
	await page.getByRole('searchbox', { name: 'Search' }).fill('')
	expect(await order(page, 'todo')).toEqual(['1', '2', '3', '4'])
})
