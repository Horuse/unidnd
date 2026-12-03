<script lang="ts">
	import { DndProvider as Provider } from '@unidnd/svelte'
	import type { ComponentProps } from 'svelte'

	import { dndOptions } from './settings.svelte'

	let { options, children, ...rest }: ComponentProps<typeof Provider> = $props()
</script>

<Provider {...rest} options={dndOptions(options)}>
	{@render children()}
</Provider>
