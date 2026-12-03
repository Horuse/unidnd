<script lang="ts">
	import type { DomDnd } from '@unidnd/dom'

	import DndProvider from '../../src/lib/DndProvider.svelte'

	let { onready }: { onready: (dnd: DomDnd | undefined) => void } = $props()

	let dnd = $state<DomDnd>()

	$effect(() => onready(dnd))
</script>

<DndProvider bind:dnd options={{ animation: { drop: 0 } }}>
	<div>content</div>
</DndProvider>
