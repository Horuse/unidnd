import { fileURLToPath } from 'node:url'

import { unified } from '@astrojs/markdown-remark'
import mdx from '@astrojs/mdx'
import sitemap from '@astrojs/sitemap'
import svelte from '@astrojs/svelte'
import tailwindcss from '@tailwindcss/vite'
import { language as bash } from '@twinkleplop/bash'
import { language as css } from '@twinkleplop/css'
import { language as html } from '@twinkleplop/html'
import { language as json } from '@twinkleplop/json'
import rehypeTwinkleplop from '@twinkleplop/rehype'
import { language as svelteLang } from '@twinkleplop/svelte'
import { language as typescript } from '@twinkleplop/typescript'
import { defineConfig } from 'astro/config'
import Icons from 'unplugin-icons/vite'

const shim = fileURLToPath(new URL('./src/lib/playground/shim.ts', import.meta.url))

/** Gives the examples a version of the package that reads the settings of the panel. */
/** @returns {import('vite').Plugin} */
function playgroundShim() {
	return {
		name: 'playground-shim',
		enforce: /** @type {const} */ ('pre'),
		/**
		 * @param {string} source
		 * @param {string | undefined} importer
		 */
		resolveId(source, importer) {
			if (source !== '@unidnd/svelte' || !importer) return null
			return importer.replaceAll('\\', '/').includes('/src/lib/examples/') ? shim : null
		}
	}
}

export default defineConfig({
	devToolbar: { enabled: false },
	site: process.env.SITE_URL ?? 'https://unidnd.vercel.app',
	integrations: [svelte(), mdx(), sitemap({ filter: (page) => !page.includes('/e2e/') })],
	server: { port: 5173 },
	markdown: {
		syntaxHighlight: false,
		processor: unified({
			rehypePlugins: [
				[
					rehypeTwinkleplop,
					{
						languages: {
							ts: typescript(),
							typescript: 'ts',
							js: 'ts',
							javascript: 'ts',
							svelte: svelteLang(),
							bash: bash(),
							sh: 'bash',
							css: css(),
							html: html(),
							json: json()
						},
						on_unknown_language: 'plain'
					}
				]
			]
		})
	},
	vite: { plugins: [tailwindcss(), Icons({ compiler: 'astro' }), playgroundShim()] }
})
