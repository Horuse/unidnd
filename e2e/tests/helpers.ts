import { expect, type Locator, type Page } from '@playwright/test'

export const item = (page: Page, id: string): Locator => page.locator(`[data-unidnd-item="${id}"]`)

export const container = (page: Page, id: string): Locator =>
	page.locator(`[data-unidnd-container="${id}"]`)

/** Returns the item ids of a container in DOM order. */
export async function order(page: Page, containerId: string): Promise<string[]> {
	return container(page, containerId)
		.locator('[data-unidnd-item]')
		.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-unidnd-item') ?? ''))
}

async function centerOf(locator: Locator): Promise<{ x: number; y: number }> {
	const box = await locator.boundingBox()
	expect(box).not.toBeNull()
	if (!box) throw new Error('No bounding box')
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Presses on `source`, moves to `target` plus `offset` in small steps, and keeps the pointer down. */
export async function dragTo(
	page: Page,
	source: Locator,
	target: Locator,
	offset: { x?: number; y?: number } = {}
): Promise<void> {
	await source.scrollIntoViewIfNeeded()
	const from = await centerOf(source)
	const to = await centerOf(target)
	await page.mouse.move(from.x, from.y)
	await page.mouse.down()
	await page.mouse.move(from.x + 10, from.y + 10, { steps: 5 })
	await page.mouse.move(to.x + (offset.x ?? 0), to.y + (offset.y ?? 0), { steps: 20 })
}

/** Drags `source` onto `target` and releases the pointer. */
export async function dragAndDrop(
	page: Page,
	source: Locator,
	target: Locator,
	offset: { x?: number; y?: number } = {}
): Promise<void> {
	await dragTo(page, source, target, offset)
	await page.mouse.up()
	await settle(page)
}

/** Waits until the drop animation ends and no ghost stays on the page. */
export async function settle(page: Page): Promise<void> {
	await expect(page.locator('.unidnd-ghost, [data-unidnd-ghost]')).toHaveCount(0)
	await page.waitForTimeout(400)
}

/** Opens a docs page and waits until Svelte attaches the event handlers. */
export async function open(page: Page, path: string): Promise<void> {
	await page.goto(path)
	await page.locator('body[data-hydrated="true"]').waitFor()
}
