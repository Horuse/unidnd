<script lang="ts">
	import { DndProvider, Draggable, Droppable, list, moveItem } from '@unidnd/svelte'

	let items = $state(
		Array.from({ length: 50 }, (_, i) => ({
			id: String(i + 1),
			label: `Item ${i + 1}`,
			width: 60 + ((i * 29) % 80)
		}))
	)
</script>

<DndProvider>
	<Droppable
		id="horizontal-list"
		strategy={list({ direction: 'horizontal' })}
		class="horizontal-list"
		ondrop={({ item, to }) => (items = moveItem(items, { id: item.id, index: to.place.index }))}
	>
		{#each items as item, index (item.id)}
			<Draggable class="unidnd-item" id={item.id} {index} style="width: {item.width}px">
				<span class="label">{item.id}</span>
			</Draggable>
		{/each}
	</Droppable>
</DndProvider>

<style>
	:global(.horizontal-list) {
		box-sizing: border-box;
		display: flex;
		gap: 0.5rem;
		padding: 1rem;
		overflow-x: auto;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
	}

	.label {
		font-size: 1.5rem;
	}
</style>
