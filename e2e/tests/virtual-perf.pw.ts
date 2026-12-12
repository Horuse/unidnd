/* eslint-disable @typescript-eslint/no-unsafe-type-assertion */
import { expect, type Page, test } from '@playwright/test'

import { item, open } from './helpers'

interface Perf {
	longTasks: number[]
	frames: number[]
	flightMs: number
}

async function measure(page: Page, query: string, input: 'pointer' | 'keyboard'): Promise<Perf> {
	await open(page, `/e2e/virtual-perf${query}`)
	await page.evaluate(() => {
		const perf: Perf = { longTasks: [], frames: [], flightMs: 0 }
		Object.assign(window, { perf })
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries()) perf.longTasks.push(entry.duration)
		}).observe({ entryTypes: ['longtask'] })
		let last = performance.now()
		let flightStart = 0
		const tick = (now: number) => {
			perf.frames.push(now - last)
			last = now
			const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
			if (ghost?.dataset.status === 'dropping' && flightStart === 0) flightStart = now
			if (!ghost && flightStart !== 0 && perf.flightMs === 0)
				perf.flightMs = now - flightStart
			requestAnimationFrame(tick)
		}
		requestAnimationFrame(tick)
	})
	if (input === 'keyboard') {
		await item(page, 'x').focus()
		await page.keyboard.press('Space')
		await page.keyboard.press('ArrowRight')
		await page.waitForTimeout(1500)
		await page.keyboard.press('Space')
	} else {
		const from = await item(page, 'x').boundingBox()
		const to = await page.locator('[data-unidnd-container="b"]').boundingBox()
		if (!from || !to) throw new Error('No bounding box')
		await page.mouse.move(from.x + 20, from.y + 20)
		await page.mouse.down()
		await page.mouse.move(from.x + 30, from.y + 30, { steps: 4 })
		await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 20 })
		await page.mouse.up()
	}
	await expect(page.locator('.unidnd-ghost')).toHaveCount(0, { timeout: 15_000 })
	await page.waitForTimeout(500)
	return page.evaluate(() => Reflect.get(window, 'perf') as Perf)
}

const report = (name: string, perf: Perf) => {
	const worst = Math.max(...perf.frames)
	const long = perf.longTasks.reduce((sum, d) => sum + d, 0)
	test.info().annotations.push({
		type: 'perf',
		description: `${name}: flight ${Math.round(perf.flightMs)} ms, worst frame ${Math.round(worst)} ms, long tasks ${perf.longTasks.length} (${Math.round(long)} ms)`
	})
}

for (const input of ['pointer', 'keyboard'] as const) {
	for (const mode of ['auto', 'clip', 'scroll']) {
		test(`10000 virtual items, ${input} drop at the end, offscreen ${mode}`, async ({
			page
		}) => {
			const perf = await measure(page, `?offscreen=${mode}`, input)
			report(`${input} ${mode}`, perf)
			await expect(page.getByTestId('last')).toHaveText('x')
			await expect
				.poll(
					() => page.locator('[data-unidnd-container="b"] [data-unidnd-item]').count(),
					{
						timeout: 10_000
					}
				)
				.toBeLessThan(60)
			expect(Math.max(...perf.frames)).toBeLessThan(1000)
		})
	}
}
