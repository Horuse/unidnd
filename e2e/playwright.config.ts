import { defineConfig, devices } from '@playwright/test'

const port = 5288

export default defineConfig({
	testDir: './tests',
	testMatch: '**/*.pw.ts',
	fullyParallel: true,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	reporter: [['list'], ['html', { open: 'never' }]],
	use: {
		connectOptions: process.env.PW_WS ? { wsEndpoint: process.env.PW_WS } : undefined,
		baseURL: process.env.PW_BASE_URL ?? `http://localhost:${port}`,
		trace: 'retain-on-failure',
		video: 'retain-on-failure'
	},
	expect: {
		toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' }
	},
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL } }
	],
	webServer: process.env.PW_BASE_URL
		? undefined
		: {
				command: `bun run --cwd ../apps/docs dev --port ${port}`,
				url: `http://localhost:${port}/examples/vertical`,
				reuseExistingServer: !process.env.CI
			}
})
