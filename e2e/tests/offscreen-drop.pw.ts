import { expect, test } from '@playwright/test'

import { dragAndDrop, item, open, order } from './helpers'

test('the offscreen example puts the task at the end of the backlog', async ({ page }) => {
	await open(page, '/examples/svelte/offscreen-drop')
	await dragAndDrop(page, item(page, 'New task'), item(page, 'Task 3'))
	const backlog = await order(page, 'backlog')
	expect(backlog).toHaveLength(101)
	expect(backlog.at(-1)).toBe('New task')
	expect(await order(page, 'inbox')).toEqual([])
})
