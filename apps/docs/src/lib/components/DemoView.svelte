<script lang="ts">
	import { onMount } from 'svelte'

	import { svelteExampleFor, typescriptExampleFor } from '../examples'
	import type { Framework } from '../nav'

	let { slug, framework }: { slug: string; framework: Framework } = $props()

	let root: HTMLDivElement | undefined = $state()
	let active = $state(false)
	const Demo = $derived(framework === 'svelte' ? svelteExampleFor(slug)?.component : undefined)

	onMount(() => {
		const html = document.documentElement
		const update = () => (active = html.dataset.framework === framework)
		update()
		const observer = new MutationObserver(update)
		observer.observe(html, { attributes: true, attributeFilter: ['data-framework'] })
		return () => observer.disconnect()
	})

	$effect(() => {
		if (!active || framework !== 'typescript' || !root) return undefined
		return typescriptExampleFor(slug)?.mount(root)
	})
</script>

<div bind:this={root} data-example>
	{#if framework === 'svelte' && active && Demo}
		<Demo />
	{/if}
</div>
