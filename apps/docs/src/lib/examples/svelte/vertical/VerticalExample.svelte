<script lang="ts">
	import { DndProvider, Draggable, Droppable, list, moveItem } from '@unidnd/svelte'

	let items = $state(
		Array.from({ length: 50 }, (_, i) => ({
			id: String(i + 1),
			label: `Item ${i + 1}`,
			height: 50 + ((i * 37) % 51)
		}))
	)
</script>

<DndProvider>
	<Droppable
		id="vertical-list"
		strategy={list()}
		class="vertical-list"
		ondrop={({ item, to }) => (items = moveItem(items, { id: item.id, index: to.place.index }))}
	>
		{#each items as item, index (item.id)}
			<Draggable class="unidnd-item" id={item.id} {index} style="height: {item.height}px">
				<span class="label">{item.id}</span>
			</Draggable>
		{/each}
	</Droppable>
</DndProvider>

<style>
	:global(.vertical-list) {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		max-width: 36rem;
		height: max(31rem, calc(100vh - 550px));
		padding: 1rem;
		overflow-y: auto;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
	}

	.label {
		font-size: 1.5rem;
	}
</style>
