/* eslint-disable no-underscore-dangle, no-await-in-loop, @typescript-eslint/no-unsafe-type-assertion */
import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'

import { container, item, open } from './helpers'

test.use({ video: 'on' })

interface Frame {
	t: number
	mouse: { x: number; y: number }
	up: boolean
	ghost: { left: number; top: number; width: number } | null
	boxes: { id: number; left: number; top: number; opacity: string }[]
}

async function record(page: Page): Promise<void> {
	await page.evaluate(() => {
		const w = window as unknown as { __trace: Frame[]; __stop: boolean }
		w.__trace = []
		w.__stop = false
		const mouse = { x: 0, y: 0 }
		let up = false
		window.addEventListener('pointerup', () => {
			up = true
		})
		window.addEventListener('pointermove', (e) => {
			mouse.x = e.clientX
			mouse.y = e.clientY
		})
		const ids = new WeakMap<Element, number>()
		let next = 0
		const tick = (t: number) => {
			const ghost = document.querySelector('.unidnd-ghost')
			const g = ghost?.getBoundingClientRect()
			w.__trace.push({
				t,
				mouse: { ...mouse },
				up,
				ghost: g ? { left: g.left, top: g.top, width: g.width } : null,
				boxes: [...document.querySelectorAll<HTMLElement>('.unidnd-placeholder')].map(
					(b) => {
						if (!ids.has(b)) ids.set(b, next++)
						const r = b.getBoundingClientRect()
						return {
							id: ids.get(b) ?? -1,
							left: r.left,
							top: r.top,
							opacity: getComputedStyle(b).opacity
						}
					}
				)
			})
			if (!w.__stop) requestAnimationFrame(tick)
		}
		requestAnimationFrame(tick)
	})
}

async function trace(page: Page): Promise<Frame[]> {
	return page.evaluate(() => {
		const w = window as unknown as { __trace: Frame[]; __stop: boolean }
		w.__stop = true
		return w.__trace
	})
}

test('the ghost stays at the same distance from the pointer while the list scrolls', async ({
	page
}, testInfo) => {
	await open(page, '/examples/svelte/horizontal')
	const list = container(page, 'horizontal-list')
	const box = await list.boundingBox()
	if (!box) throw new Error('no list')
	const grabbed = await item(page, '3').boundingBox()
	if (!grabbed) throw new Error('no item')

	await record(page)
	const start = { x: grabbed.x + 20, y: grabbed.y + grabbed.height / 2 }
	await page.mouse.move(start.x, start.y)
	await page.mouse.down()
	await page.mouse.move(start.x + 30, start.y, { steps: 5 })
	await page.mouse.move(box.x + box.width / 2, start.y, { steps: 10 })
	await page.waitForTimeout(300)

	await page.mouse.wheel(600, 0)
	await page.waitForTimeout(400)
	await page.mouse.move(box.x + box.width - 40, start.y, { steps: 10 })
	await page.waitForTimeout(1500)
	await page.mouse.move(box.x + box.width / 2, start.y, { steps: 10 })
	await page.waitForTimeout(500)
	await page.mouse.up()
	await page.waitForTimeout(600)

	const frames = await trace(page)
	await testInfo.attach('trace.json', {
		body: JSON.stringify(frames),
		contentType: 'application/json'
	})

	const withGhost = frames.filter((f) => f.ghost && f.mouse.x > 0 && !f.up)
	expect(withGhost.length).toBeGreaterThan(20)
	const settled = withGhost.filter((f) => f.t - (withGhost[0]?.t ?? 0) > 400)
	const first = settled[0]
	if (!first?.ghost) throw new Error('no ghost frame')
	const grab = first.mouse.x - first.ghost.left
	const worst = Math.max(...settled.map((f) => Math.abs(f.mouse.x - (f.ghost?.left ?? 0) - grab)))
	expect(worst, `ghost drifted ${worst}px from the grab point`).toBeLessThan(6)
})

test('a new placeholder does not move before it shows', async ({ page }, testInfo) => {
	await open(page, '/examples/svelte/horizontal')
	const list = container(page, 'horizontal-list')
	const box = await list.boundingBox()
	if (!box) throw new Error('no list')
	const grabbed = await item(page, '3').boundingBox()
	if (!grabbed) throw new Error('no item')

	await record(page)
	const y = grabbed.y + grabbed.height / 2
	await page.mouse.move(grabbed.x + 20, y)
	await page.mouse.down()
	await page.mouse.move(grabbed.x + 60, y, { steps: 5 })
	for (let x = grabbed.x + 60; x < box.x + box.width * 0.6; x += 40) {
		await page.mouse.move(x, y, { steps: 3 })
		await page.waitForTimeout(60)
	}
	await page.waitForTimeout(500)
	await page.mouse.up()
	await page.waitForTimeout(700)

	const frames = await trace(page)
	await testInfo.attach('trace.json', {
		body: JSON.stringify(frames),
		contentType: 'application/json'
	})

	const seen = new Map<number, { left: number; top: number }[]>()
	for (const f of frames) {
		for (const b of f.boxes) {
			const places = seen.get(b.id) ?? []
			places.push({ left: b.left, top: b.top })
			seen.set(b.id, places)
		}
	}
	let worst = 0
	for (const places of seen.values()) {
		const jump = Math.max(...places.map((p) => Math.abs(p.left - (places[0]?.left ?? 0))))
		worst = Math.max(worst, jump)
	}
	expect(seen.size).toBeGreaterThan(0)
	expect(worst, `a placeholder moved ${worst}px while it lived`).toBeLessThan(40)
})
