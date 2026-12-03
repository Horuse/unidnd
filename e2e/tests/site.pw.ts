import { expect, test } from '@playwright/test'

import { dragAndDrop } from './helpers'

const PAGES = ['/docs/svelte/installation', '/docs/concepts/visuals', '/examples/svelte/vertical']

test.describe('markdown pages', () => {
	for (const path of PAGES) {
		test(`${path}.md returns clean markdown`, async ({ request }) => {
			const response = await request.get(`${path}.md`)
			expect(response.status()).toBe(200)
			expect(response.headers()['content-type']).toContain('text/markdown')
			const text = await response.text()
			expect(text).toMatch(/^# .+/)
			expect(text).not.toMatch(/^import /m)
			expect(text.replace(/```[\s\S]*?```/g, '')).not.toMatch(/<[A-Z][A-Za-z]*[\s/>]/)
		})
	}

	test('a docs page keeps its code blocks and an example has its source', async ({ request }) => {
		const docs = await (await request.get('/docs/svelte/installation.md')).text()
		expect(docs).toContain('bun add @unidnd/svelte')
		const example = await (await request.get('/examples/svelte/vertical.md')).text()
		expect(example).toContain('```svelte')
		expect(example).toContain('Droppable')
	})
})

test.describe('llms.txt', () => {
	test('lists every page as a markdown link', async ({ request }) => {
		const text = await (await request.get('/llms.txt')).text()
		expect(text).toMatch(/^# unidnd/)
		for (const path of [
			'/docs/introduction',
			'/docs/concepts/visuals',
			'/examples/svelte/filtered-board'
		]) {
			expect(text).toContain(`${path}.md)`)
		}
	})

	test('llms-full.txt has the text of the pages', async ({ request }) => {
		const text = await (await request.get('/llms-full.txt')).text()
		expect(text).toContain('# Visuals')
		expect(text).toContain('# Filtered Board')
	})
})

test.describe('seo', () => {
	test('has canonical, Open Graph, Twitter and JSON-LD tags', async ({ page }) => {
		await page.goto('/docs/concepts/visuals')
		const content = (selector: string) => page.locator(selector).first().getAttribute('content')
		expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toMatch(
			/\/docs\/concepts\/visuals\/$/
		)
		expect(await content('meta[property="og:title"]')).toBe('Visuals · unidnd')
		expect(await content('meta[property="og:image"]')).toMatch(
			/\/og\/docs\/concepts\/visuals\.png$/
		)
		expect(await content('meta[name="twitter:card"]')).toBe('summary_large_image')
		expect(await content('meta[name="description"]')).toBeTruthy()
		const raw = (await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}'
		const json: unknown = JSON.parse(raw)
		expect(json).toMatchObject({ '@type': 'TechArticle' })
	})

	test('serves an Open Graph image', async ({ request }) => {
		const response = await request.get('/og/docs/concepts/visuals.png')
		expect(response.status()).toBe(200)
		expect(response.headers()['content-type']).toBe('image/png')
	})
})

test.describe('copy page menu', () => {
	test.beforeEach(async ({ context, page }) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined)
		await page.goto('/docs/svelte/installation')
	})

	test('copies the page as markdown', async ({ page }) => {
		await page.getByRole('button', { name: 'Copy page' }).click()
		await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
		const text = await page.evaluate(() => navigator.clipboard.readText())
		expect(text).toContain('# Installation')
		expect(text).toContain('bun add @unidnd/svelte')
	})

	test('the menu opens, links to the AI tools and closes on Escape', async ({ page }) => {
		const toggle = page.getByRole('button', { name: 'More options' })
		await expect(toggle).toHaveAttribute('aria-expanded', 'false')
		await toggle.click()
		await expect(toggle).toHaveAttribute('aria-expanded', 'true')
		const chatgpt = page.getByRole('menuitem', { name: 'Open in ChatGPT' })
		await expect(chatgpt).toHaveAttribute(
			'href',
			/^https:\/\/chatgpt\.com\/\?q=.*installation\.md/
		)
		await expect(page.getByRole('menuitem', { name: 'Open in Claude' })).toHaveAttribute(
			'href',
			/^https:\/\/claude\.ai\/new\?q=.*installation\.md/
		)
		await expect(page.getByRole('menuitem', { name: 'View as Markdown' })).toHaveAttribute(
			'href',
			'/docs/svelte/installation.md'
		)
		await page.keyboard.press('Escape')
		await expect(chatgpt).toBeHidden()
		await expect(toggle).toHaveAttribute('aria-expanded', 'false')
	})

	test('copies the link to the markdown page', async ({ page }) => {
		await page.getByRole('button', { name: 'More options' }).click()
		await page.getByRole('menuitem', { name: 'Copy link to Markdown' }).click()
		expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(
			/^https:\/\/.+\/docs\/svelte\/installation\.md$/
		)
	})
})

test.describe('landing page', () => {
	test('is a real page with SEO tags and links to both guides', async ({ page, request }) => {
		const response = await page.goto('/')
		expect(response?.status()).toBe(200)
		await expect(page).toHaveURL(/\/$/)
		await expect(page.getByRole('heading', { level: 1 })).toContainText('Drag and drop')
		await expect(page.locator('[data-nav]')).toHaveCount(0)
		expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toMatch(/\/$/)
		expect(await page.locator('meta[property="og:type"]').getAttribute('content')).toBe(
			'website'
		)
		expect(await page.locator('meta[property="og:image"]').getAttribute('content')).toMatch(
			/\/og\/default\.png$/
		)
		await expect(page.getByRole('link', { name: 'Get started with Svelte' })).toHaveAttribute(
			'href',
			'/docs/svelte/quick-start'
		)
		await page.locator('[data-switch="hero-framework"] [data-option="typescript"]').click()
		await expect(
			page.getByRole('link', { name: 'Get started with TypeScript' })
		).toHaveAttribute('href', '/docs/typescript/quick-start')
		await expect(page.getByText('npm install @unidnd/dom')).toBeVisible()
		expect((await request.get('/og/default.png')).status()).toBe(200)
	})
})

test.describe('hero demo', () => {
	test.use({ viewport: { width: 1280, height: 1100 } })

	test('a friend falls asleep in the nap zone and wakes up on the playground', async ({
		page
	}) => {
		await page.goto('/')
		await expect(page.locator('astro-island[ssr]')).toHaveCount(0)
		const friend = (id: string) => page.locator(`[data-unidnd-item="${id}"]`)
		const nap = page.locator('[data-unidnd-container="nap"]')
		const play = page.locator('[data-unidnd-container="play"]')
		await expect(play.locator('[data-unidnd-item]')).toHaveCount(5)

		await dragAndDrop(page, friend('sunny'), nap, { y: 0 })
		await expect(nap.locator('[data-unidnd-item="sunny"]')).toHaveCount(1)
		await expect(nap.locator('[data-mood="sleepy"]')).toHaveCount(1)
		await expect(play.locator('[data-unidnd-item]')).toHaveCount(4)

		await dragAndDrop(page, friend('sunny'), play.locator('[data-unidnd-item]').first())
		await expect(play.locator('[data-unidnd-item="sunny"]')).toHaveCount(1)
		await expect(nap.locator('[data-unidnd-item]')).toHaveCount(0)
		await expect(play.locator('[data-mood="sleepy"]')).toHaveCount(0)
	})
})

test('the landing page switches the code sample between Svelte and TypeScript', async ({
	page
}) => {
	await page.goto('/')
	const switcher = page.getByRole('tablist', { name: 'Language' })
	await expect(switcher.getByRole('tab', { name: 'Svelte' })).toHaveAttribute(
		'aria-selected',
		'true'
	)
	await expect(page.locator('[data-switch-panel="svelte"]')).toBeVisible()
	await expect(page.locator('[data-switch-panel="typescript"]')).toBeHidden()
	await switcher.getByRole('tab', { name: 'TypeScript' }).click()
	await expect(page.locator('[data-switch-panel="typescript"]')).toBeVisible()
	await expect(page.locator('[data-switch-panel="svelte"]')).toBeHidden()
	await expect(switcher.getByRole('tab', { name: 'TypeScript' })).toHaveAttribute(
		'aria-selected',
		'true'
	)
})
