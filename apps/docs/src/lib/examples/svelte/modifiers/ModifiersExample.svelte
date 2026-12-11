<script lang="ts">
	import {
		DndProvider,
		Draggable,
		Droppable,
		list,
		type Modifier,
		moveItem,
		restrictToBounds,
		restrictToHorizontalAxis,
		restrictToVerticalAxis,
		snapToGrid
	} from '@unidnd/svelte'

	const options: { label: string; modifiers: Modifier[] }[] = [
		{ label: 'None', modifiers: [] },
		{ label: 'Vertical axis', modifiers: [restrictToVerticalAxis] },
		{ label: 'Horizontal axis', modifiers: [restrictToHorizontalAxis] },
		{ label: 'Restrict to bounds', modifiers: [restrictToBounds] },
		{ label: 'Snap 40px', modifiers: [snapToGrid(40)] },
		{ label: 'Bounds and snap', modifiers: [restrictToBounds, snapToGrid(40)] }
	]

	let active = $state(1)
	let items = $state(
		Array.from({ length: 6 }, (_, i) => ({ id: String(i), label: `Item ${i + 1}` }))
	)
</script>

<div class="demo">
	<div class="buttons" role="radiogroup" aria-label="Modifiers">
		{#each options as option, index (option.label)}
			<button
				type="button"
				role="radio"
				aria-checked={active === index}
				onclick={() => (active = index)}
			>
				{option.label}
			</button>
		{/each}
	</div>

	{#key active}
		<DndProvider options={{ modifiers: options[active]?.modifiers }}>
			<Droppable
				id="modifiers-list"
				strategy={list()}
				class="modifiers-list"
				ondrop={({ item, to }) =>
					(items = moveItem(items, { id: item.id, index: to.place.index }))}
			>
				{#each items as item, index (item.id)}
					<Draggable class="unidnd-item" id={item.id} {index}>{item.label}</Draggable>
				{/each}
			</Droppable>
		</DndProvider>
	{/key}
</div>

<style>
	.demo {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		max-width: 24rem;
	}

	.buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	:global(.modifiers-list) {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.75rem;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
	}
</style>
