<script lang="ts">
	import Basic from './Basic.svelte'

	let { initial }: { initial: Record<string, unknown> } = $props()

	// eslint-disable-next-line svelte/valid-compile
	let current = $state<Record<string, unknown>>({ ...initial })

	export function update(next: Record<string, unknown>) {
		Object.assign(current, next)
	}
</script>

<Basic {...current} dnd={current.dnd as never} />
