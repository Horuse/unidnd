<script lang="ts">
	import { DndProvider, Draggable, Droppable, list, moveBetween, overlap } from '@unidnd/svelte'

	let columns = $state<Record<string, { id: string; label: string }[]>>({
		left: [
			{ id: 'a', label: 'Alpha' },
			{ id: 'b', label: 'Beta' },
			{ id: 'c', label: 'Gamma' }
		],
		right: [
			{ id: 'd', label: 'Delta' },
			{ id: 'e', label: 'Epsilon' }
		]
	})

	const rules = [
		{ id: 'left', title: 'centerPoint', note: 'default', collision: undefined },
		{ id: 'right', title: 'overlap 1px', note: '', collision: overlap(1) }
	]
</script>

<p class="hint">
	The left column needs the center of the ghost inside it. The right column takes the ghost after
	it overlaps by 1px.
</p>

<DndProvider>
	<div class="board">
		{#each rules as rule (rule.id)}
			<div class="column">
				<h2 class="title">{rule.title} <small>{rule.note}</small></h2>
				<Droppable
					id={rule.id}
					strategy={list()}
					collision={rule.collision}
					class="collision-cards"
					ondrop={({ item, to }) =>
						(columns = moveBetween(columns, {
							id: item.id,
							to: rule.id,
							index: to.place.index
						}))}
				>
					{#each columns[rule.id] ?? [] as card, index (card.id)}
						<Draggable class="unidnd-item" id={card.id} {index}>{card.label}</Draggable>
					{/each}
				</Droppable>
			</div>
		{/each}
	</div>
</DndProvider>

<style>
	.hint {
		margin: 0 0 1rem;
		font-size: 0.875rem;
		opacity: 0.6;
	}

	.board {
		display: flex;
		gap: 1rem;
		height: 18rem;
	}

	.column {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
		width: 14rem;
		height: 100%;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 1rem;
	}

	.title {
		margin: 0;
		padding: 1rem;
		font-size: 1rem;
		font-weight: 600;
		opacity: 0.6;
	}

	small {
		font-size: 0.75rem;
		opacity: 0.6;
	}

	:global(.collision-cards) {
		box-sizing: border-box;
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.5rem;
		min-height: 0;
		padding: 0.75rem;
		overflow-y: auto;
		border-top: 2px solid color-mix(in oklab, currentColor 20%, transparent);
	}
</style>
