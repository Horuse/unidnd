import { expect, test } from '@playwright/test'

import { container, dragAndDrop, item, open, order } from './helpers'

test.use({ viewport: { width: 1280, height: 1100 } })

const LISTS = [
	{ slug: 'collision', list: 'left', from: 'a', to: 'c', offset: 20, expected: ['b', 'c', 'a'] },
	{
		slug: 'modifiers',
		list: 'modifiers-list',
		from: '0',
		to: '2',
		offset: 20,
		expected: ['1', '2', '0', '3', '4', '5']
	},
	{
		slug: 'sensors',
		list: 'sensors-list',
		from: '0',
		to: '2',
		offset: 20,
		expected: ['1', '2', '0', '3', '4', '5']
	},
	{
		slug: 'accessibility',
		list: 'todo',
		from: 'a',
		to: 'c',
		offset: 20,
		expected: ['b', 'c', 'a']
	},
	{
		slug: 'plugins',
		list: 'plugins-list',
		from: '0',
		to: '2',
		offset: 20,
		expected: ['1', '2', '0']
	}
]

const FRAMEWORKS = ['svelte', 'typescript'] as const

for (const { slug, list, from, to, offset, expected } of LISTS) {
	for (const framework of FRAMEWORKS) {
		test(`the ${framework} ${slug} demo reorders a list`, async ({ page }) => {
			await open(page, `/examples/${framework}/${slug}`)
			await dragAndDrop(page, item(page, from), item(page, to), { y: offset })
			expect((await order(page, list)).slice(0, expected.length)).toEqual(expected)
		})
	}
}

for (const framework of FRAMEWORKS) {
	test(`the ${framework} group by color demo groups the items with animateLayout`, async ({
		page
	}) => {
		await open(page, `/examples/${framework}/group-by-color`)
		await page.getByRole('button', { name: 'Group by color' }).click()
		await expect(page.getByRole('button', { name: 'Group by color' })).toBeEnabled()
		const columns = await Promise.all(
			['blue', 'green', 'red'].map(async (column) => ({
				column,
				ids: await order(page, column)
			}))
		)
		for (const { column, ids } of columns) {
			expect(ids).toHaveLength(3)
			expect(ids.every((id) => id.startsWith(column.charAt(0)))).toBe(true)
		}
	})

	test(`the ${framework} programmatic moves demo sorts and undoes a move`, async ({ page }) => {
		await open(page, `/examples/${framework}/programmatic-moves`)
		await page.getByRole('button', { name: 'Sort A to Z' }).click()
		await expect(page.getByRole('button', { name: 'Sort A to Z' })).toBeEnabled()
		const sorted = await order(page, 'moves-list')
		await dragAndDrop(page, item(page, sorted[0] ?? ''), item(page, sorted[3] ?? ''), { y: 20 })
		const moved = await order(page, 'moves-list')
		expect(moved).not.toEqual(sorted)
		await page.getByRole('button', { name: /Undo/ }).click()
		await expect(page.getByRole('button', { name: 'Undo (0)' })).toBeDisabled()
		await expect.poll(() => order(page, 'moves-list')).toEqual(sorted)
		await expect(container(page, 'moves-list')).toBeVisible()
	})
}

for (const framework of FRAMEWORKS) {
	test(`the ${framework} demo works inside a concept page`, async ({ page }) => {
		await page.addInitScript((value) => {
			localStorage.setItem('framework', value)
		}, framework)
		await page.goto('/docs/concepts/modifiers')
		const demo = page.locator(`[data-demo-for="${framework}"]`)
		await expect(demo.locator('[data-unidnd-item]').first()).toBeVisible()
		await expect(demo.getByText('Show code')).toBeVisible()
		await expect(
			page.locator(`[data-demo-for="${framework === 'svelte' ? 'typescript' : 'svelte'}"]`)
		).toBeHidden()
		await dragAndDrop(page, item(page, '0'), item(page, '2'), { y: 20 })
		expect((await order(page, 'modifiers-list')).slice(0, 3)).toEqual(['1', '2', '0'])
	})
}

for (const framework of FRAMEWORKS) {
	test(`the ${framework} custom strategy puts a task at its sorted place`, async ({ page }) => {
		await open(page, `/examples/${framework}/custom-strategy`)
		await dragAndDrop(page, item(page, 'b'), item(page, 'e'), { y: -20 })
		expect(await order(page, 'queue')).toEqual(['e', 'f', 'b', 'g'])
		expect(await order(page, 'inbox')).toEqual(['a', 'c', 'd'])
	})
}

test('the virtualization example reorders a long list', async ({ page }) => {
	await open(page, '/examples/svelte/virtualization')
	expect(await item(page, '1').count()).toBe(1)
	expect(await item(page, '4000').count()).toBe(0)
	await dragAndDrop(page, item(page, '1'), item(page, '4'), { y: 20 })
	expect((await order(page, 'virtual-list')).slice(0, 4)).toEqual(['2', '3', '4', '1'])
})
