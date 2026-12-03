import { expect, type Page, test } from '@playwright/test'

import { dragAndDrop, open } from './helpers'

const cards = (page: Page) => page.locator('[data-typescript-example] .unidnd-item')
const texts = (page: Page) => cards(page).allTextContents()

test.describe('typescript examples', () => {
	test.use({ viewport: { width: 1280, height: 1000 } })

	test('vertical list reorders an item', async ({ page }) => {
		await open(page, '/examples/typescript/vertical')
		const before = await texts(page)
		await dragAndDrop(page, cards(page).nth(0), cards(page).nth(2), { y: 20 })
		await expect
			.poll(() => texts(page))
			.toEqual([before[1], before[2], before[0], ...before.slice(3)])
	})

	test('grid reorders an item', async ({ page }) => {
		await open(page, '/examples/typescript/grid')
		const before = await texts(page)
		await dragAndDrop(page, cards(page).nth(0), cards(page).nth(1), { x: 20 })
		await expect.poll(() => texts(page)).toEqual([before[1], before[0], ...before.slice(2)])
	})

	test('multi container moves a card to another column and back', async ({ page }) => {
		await open(page, '/examples/typescript/multi-container')
		const column = (index: number) =>
			page
				.locator('[data-typescript-example] [data-column]')
				.nth(index)
				.locator('.unidnd-item')
		await expect(column(0)).toHaveCount(3)
		await dragAndDrop(page, column(0).nth(0), column(1).nth(0), { y: 20 })
		await expect(column(0)).toHaveCount(2)
		await expect(column(1)).toHaveCount(3)
		await expect(column(1).filter({ hasText: 'Research API design' })).toHaveCount(1)
		await dragAndDrop(
			page,
			column(1).filter({ hasText: 'Research API design' }),
			column(0).nth(0),
			{ y: -10 }
		)
		await expect(column(0)).toHaveCount(3)
		await expect(column(0).nth(0)).toHaveText('Research API design')
	})
})

test('the TypeScript list scrolls when a card is near the bottom edge', async ({ page }) => {
	await open(page, '/examples/typescript/vertical')
	const list = page.locator('.vertical-list')
	const box = await list.boundingBox()
	const source = await cards(page).first().boundingBox()
	if (!box || !source) throw new Error('No bounding box')
	const x = source.x + source.width / 2
	await page.mouse.move(x, source.y + source.height / 2)
	await page.mouse.down()
	await page.mouse.move(x + 8, source.y + 20, { steps: 4 })
	await page.mouse.move(x, box.y + box.height - 12, { steps: 12 })
	await page.waitForTimeout(600)
	expect(await list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
	await page.mouse.up()
})

test.describe('framework sidebars', () => {
	test.use({ viewport: { width: 1280, height: 1000 } })

	test('a Svelte page lists Svelte pages and examples only', async ({ page }) => {
		await page.goto('/docs/svelte/provider')
		const nav = page.locator('[data-framework-nav]:visible')
		await expect(nav).toHaveAttribute('data-framework-nav', 'svelte')
		await expect(nav.getByRole('link', { name: 'DndProvider' })).toBeVisible()
		await expect(nav.getByRole('link', { name: 'Widgets Grid' })).toBeVisible()
		await expect(page.getByRole('link', { name: 'After a drop' })).toBeHidden()
	})

	test('a TypeScript page lists TypeScript pages and examples only', async ({ page }) => {
		await page.goto('/docs/typescript/quick-start')
		const nav = page.locator('[data-framework-nav]:visible')
		await expect(nav).toHaveAttribute('data-framework-nav', 'typescript')
		await expect(nav.getByRole('link', { name: 'After a drop' })).toBeVisible()
		await expect(nav.getByRole('link', { name: 'Widgets Grid' })).toHaveCount(0)
		await expect(page.getByRole('link', { name: 'Droppable' })).toBeHidden()
	})

	test('a shared page keeps the framework that you chose last', async ({ page }) => {
		await page.goto('/docs/typescript/quick-start')
		await page.getByRole('link', { name: 'Strategies' }).click()
		await expect(page).toHaveURL(/\/docs\/concepts\/strategies/)
		await expect(page.locator('[data-framework-nav]:visible')).toHaveAttribute(
			'data-framework-nav',
			'typescript'
		)
		await page.getByRole('link', { name: 'Svelte', exact: true }).click()
		await expect(page).toHaveURL(/\/docs\/svelte\/quick-start/)
		await page.goto('/docs/concepts/strategies')
		await expect(page.locator('[data-framework-nav]:visible')).toHaveAttribute(
			'data-framework-nav',
			'svelte'
		)
	})
})
