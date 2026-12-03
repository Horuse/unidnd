/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import { expect, type Page, test } from '@playwright/test'

import { container, item, open, order } from './helpers'

interface Rect {
	x: number
	y: number
	width: number
	height: number
}

interface Recording {
	last: Rect | null
	frames: number
	/** The largest distance in px that a visible part of a preview had outside the list. */
	escape: number
}

const TOLERANCE = 3
/** The list moves up to 30 px each frame at the highest auto scroll speed. */
const MOVING_TOLERANCE = 35

/** Records the rect of the ghost on every frame, until the ghost leaves the page. */
async function recordGhost(page: Page): Promise<void> {
	await page.evaluate(() => {
		const state: Recording = { last: null, frames: 0, escape: 0 }
		Object.assign(window, { ghostRecording: state })
		const tick = () => {
			const list = document.querySelector('[data-unidnd-container="scroll-list"]')
			const bounds = list?.getBoundingClientRect()
			for (const box of document.querySelectorAll<HTMLElement>('.unidnd-placeholder')) {
				if (!bounds) break
				const r = box.getBoundingClientRect()
				const values = (/inset\(([^)]*)\)/.exec(box.style.clipPath)?.[1] ?? '')
					.split(/\s+/)
					.filter(Boolean)
					.map(parseFloat)
				const [top = 0, right = top, bottom = top, left = right] = values
				const visible = {
					top: r.top + top,
					bottom: r.bottom - bottom,
					left: r.left + left,
					right: r.right - right
				}
				if (visible.bottom <= visible.top || visible.right <= visible.left) continue
				state.escape = Math.max(
					state.escape,
					bounds.top - visible.top,
					visible.bottom - bounds.bottom,
					bounds.left - visible.left,
					visible.right - bounds.right
				)
			}
			const ghost = document.querySelector('.unidnd-ghost')
			if (ghost) {
				const r = ghost.getBoundingClientRect()
				state.last = { x: r.x, y: r.y, width: r.width, height: r.height }
				state.frames++
			}
			requestAnimationFrame(tick)
		}
		requestAnimationFrame(tick)
	})
}

async function lastGhost(page: Page): Promise<Recording> {
	return page.evaluate(() => Reflect.get(window, 'ghostRecording') as Recording)
}

const HOLDS = [350, 900]

for (const axis of ['y', 'x'] as const) {
	for (const mode of ['slide', 'fade'] as const) {
		const name = `${axis === 'y' ? 'vertical' : 'horizontal'} list, ${mode} preview`

		test(`the item lands in its place when released during a fast auto scroll: ${name}`, async ({
			page
		}) => {
			for (const hold of HOLDS) {
				// eslint-disable-next-line no-await-in-loop
				await dragToEdgeAndRelease(page, axis, mode, hold)
			}
		})
	}
}

for (const axis of ['y', 'x'] as const) {
	test(`the ghost follows the target when the auto scroll keeps running after release: ${axis === 'y' ? 'vertical' : 'horizontal'} list`, async ({
		page
	}) => {
		await dragToEdgeAndRelease(page, axis, 'fade', 900, true)
	})
}

test('the scroll stops and the ghost returns to the item when released beside the list', async ({
	page
}) => {
	await open(page, '/e2e/scroll-drop?axis=y&mode=fade')
	const list = container(page, 'scroll-list')
	await expect(item(page, '3')).toBeVisible()
	await recordGhost(page)
	const box = await list.boundingBox()
	const source = await item(page, '3').boundingBox()
	if (!box || !source) throw new Error('No bounding box')
	const from = { x: source.x + source.width / 2, y: source.y + source.height / 2 }
	await page.mouse.move(from.x, from.y)
	await page.mouse.down()
	await page.mouse.move(from.x + 8, from.y + 8, { steps: 4 })
	await page.mouse.move(from.x, box.y + box.height - 12, { steps: 12 })
	await page.waitForTimeout(900)
	await page.mouse.move(box.x - 80, box.y + box.height - 12, { steps: 6 })
	const top = await list.evaluate((el) => el.scrollTop)
	await page.waitForTimeout(200)
	expect(await list.evaluate((el) => el.scrollTop)).toBe(top)
	await page.mouse.up()
	await expect(page.locator('.unidnd-ghost')).toHaveCount(0)
	await page.waitForTimeout(200)
	expect(await list.evaluate((el) => el.scrollTop)).toBeLessThanOrEqual(top)
	const landed = await item(page, '3').boundingBox()
	const ghost = await lastGhost(page)
	if (!landed || !ghost.last) throw new Error('Missing rect')
	expect(Math.abs(landed.x - ghost.last.x)).toBeLessThanOrEqual(TOLERANCE)
	expect(Math.abs(landed.y - ghost.last.y)).toBeLessThanOrEqual(TOLERANCE)
	expect(ghost.escape).toBeLessThanOrEqual(1)
})

test('the scroll stops when the pointer is far below the list', async ({ page }) => {
	await open(page, '/e2e/scroll-drop?axis=y&mode=fade')
	const list = container(page, 'scroll-list')
	await expect(item(page, '3')).toBeVisible()
	const box = await list.boundingBox()
	const source = await item(page, '3').boundingBox()
	if (!box || !source) throw new Error('No bounding box')
	const x = source.x + source.width / 2
	await page.mouse.move(x, source.y + source.height / 2)
	await page.mouse.down()
	await page.mouse.move(x + 8, source.y + 20, { steps: 4 })
	await page.mouse.move(x, box.y + box.height - 12, { steps: 12 })
	await page.waitForTimeout(500)
	await page.mouse.move(x, box.y + box.height + 150, { steps: 8 })
	const top = await list.evaluate((el) => el.scrollTop)
	await page.waitForTimeout(300)
	expect(await list.evaluate((el) => el.scrollTop)).toBe(top)
	await page.mouse.up()
})

async function dragToEdgeAndRelease(
	page: Page,
	axis: 'x' | 'y',
	mode: 'slide' | 'fade',
	hold: number,
	keepScrolling = false
): Promise<void> {
	await open(page, `/e2e/scroll-drop?axis=${axis}&mode=${mode}${keepScrolling ? '' : '&stop=on'}`)
	const list = container(page, 'scroll-list')
	await expect(item(page, '3')).toBeVisible()
	await recordGhost(page)

	const box = await list.boundingBox()
	const source = await item(page, '3').boundingBox()
	if (!box || !source) throw new Error('No bounding box')
	const from = { x: source.x + source.width / 2, y: source.y + source.height / 2 }
	const edge =
		axis === 'y'
			? { x: from.x, y: box.y + box.height - 12 }
			: { x: box.x + box.width - 12, y: from.y }

	await page.mouse.move(from.x, from.y)
	await page.mouse.down()
	await page.mouse.move(from.x + 8, from.y + 8, { steps: 4 })
	await page.mouse.move(edge.x, edge.y, { steps: 12 })
	await page.waitForTimeout(hold)
	const scrolled = await list.evaluate(
		(el, a) => (a === 'y' ? el.scrollTop : el.scrollLeft),
		axis
	)
	expect(scrolled).toBeGreaterThan(hold === HOLDS[0] ? 100 : 400)

	await page.mouse.up()
	await expect(page.locator('.unidnd-ghost')).toHaveCount(0)
	await page.waitForTimeout(300)

	expect((await order(page, 'scroll-list')).indexOf('3')).toBeGreaterThan(2)

	const landed = await item(page, '3').boundingBox()
	const ghost = await lastGhost(page)
	if (!landed || !ghost.last) throw new Error('Missing rect')
	const tolerance = keepScrolling ? MOVING_TOLERANCE : TOLERANCE
	expect(Math.abs(landed.x - ghost.last.x)).toBeLessThanOrEqual(tolerance)
	expect(Math.abs(landed.y - ghost.last.y)).toBeLessThanOrEqual(tolerance)
	expect(ghost.escape).toBeLessThanOrEqual(1)

	if (keepScrolling) return
	const after = await list.boundingBox()
	if (!after) throw new Error('No bounding box')
	expect(landed.x + landed.width).toBeGreaterThan(after.x)
	expect(landed.x).toBeLessThan(after.x + after.width)
	expect(landed.y + landed.height).toBeGreaterThan(after.y)
	expect(landed.y).toBeLessThan(after.y + after.height)
}
