<script lang="ts">
	import { DndProvider, Draggable, Droppable, grid, moveItem } from '@unidnd/svelte'

	let items = $state(Array.from({ length: 24 }, (_, i) => ({ id: String(i + 1) })))
</script>

<DndProvider>
	<Droppable
		id="grid"
		strategy={grid()}
		class="grid-board"
		ondrop={({ item, to }) => (items = moveItem(items, { id: item.id, index: to.place.index }))}
	>
		{#each items as item, index (item.id)}
			<Draggable class="unidnd-item" id={item.id} {index} style="height: 100%">
				<span class="label">{item.id}</span>
			</Draggable>
		{/each}
	</Droppable>
</DndProvider>

<style>
	:global(.grid-board) {
		box-sizing: border-box;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
		gap: 1rem;
		max-width: 42rem;
		padding: 1rem;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
	}

	.label {
		font-size: 1.5rem;
	}
</style>
