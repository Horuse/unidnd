<script lang="ts">
	import { onMount } from 'svelte'

	import { typescriptExampleFor } from '../examples'

	let { slug }: { slug: string } = $props()

	let root: HTMLDivElement
	const example = $derived(typescriptExampleFor(slug))

	onMount(() => {
		document.body.dataset.hydrated = 'true'
		return example?.mount(root)
	})
</script>

<div
	bind:this={root}
	data-typescript-example
	data-example
	class="flex min-h-64 w-full flex-col rounded-xl border bg-card p-4 lg:p-8"
></div>
