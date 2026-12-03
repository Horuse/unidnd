import { expect, test } from '@playwright/test'

import { container, item, open, order } from './helpers'

test.use({ viewport: { width: 1280, height: 1100 } })

test('the custom ghost changes its color smoothly over another column', async ({ page }) => {
	await open(page, '/examples/svelte/custom-ghost')
	const source = await item(page, '1').boundingBox()
	const green = await container(page, 'green').boundingBox()
	if (!source || !green) throw new Error('No bounding box')
	await page.mouse.move(source.x + 40, source.y + source.height / 2)
	await page.mouse.down()
	await page.mouse.move(source.x + 50, source.y + source.height / 2 + 10, { steps: 4 })
	const ghost = page.locator('.unidnd-ghost .ghost')
	await expect(ghost).toBeVisible()
	const before = await ghost.evaluate((element) => getComputedStyle(element).backgroundColor)
	const sampled = ghost.evaluate(
		(element) =>
			new Promise<string[]>((resolve) => {
				const seen = new Set<string>()
				const end = performance.now() + 500
				const sample = () => {
					seen.add(getComputedStyle(element).backgroundColor)
					if (performance.now() < end) requestAnimationFrame(sample)
					else resolve([...seen])
				}
				sample()
			})
	)
	await page.mouse.move(green.x + green.width / 2, green.y + 60, { steps: 6 })
	const seen = await sampled
	expect(seen).toContain(before)
	expect(seen.length).toBeGreaterThan(2)
	await page.mouse.up()
})

test('the custom visuals tilt the ghost and drops the item', async ({ page }) => {
	await open(page, '/examples/svelte/custom-visuals')
	const source = await item(page, '1').boundingBox()
	const target = await item(page, '4').boundingBox()
	if (!source || !target) throw new Error('No bounding box')
	await page.mouse.move(source.x + 40, source.y + source.height / 2)
	await page.mouse.down()
	await page.mouse.move(source.x + 50, source.y + 20, { steps: 4 })
	const ghost = page.locator('.tilt-ghost')
	await expect(ghost).toBeVisible()
	const tilted = ghost.evaluate(
		(element) =>
			new Promise<boolean>((resolve) => {
				const end = performance.now() + 600
				const check = () => {
					if (getComputedStyle(element).rotate.replace('deg', '') !== '0') resolve(true)
					else if (performance.now() > end) resolve(false)
					else requestAnimationFrame(check)
				}
				check()
			})
	)
	await page.mouse.move(target.x + target.width + 120, target.y + target.height / 2, { steps: 8 })
	expect(await tilted).toBe(true)
	await page.mouse.move(target.x + 40, target.y + target.height / 2 + 20, { steps: 8 })
	await page.mouse.up()
	await expect(ghost).toHaveCount(0)
	expect((await order(page, 'visuals-list')).slice(0, 4)).toEqual(['2', '3', '4', '1'])
})
