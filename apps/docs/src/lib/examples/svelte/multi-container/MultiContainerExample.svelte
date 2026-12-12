<script lang="ts">
	import { DndProvider, Draggable, Droppable, list, moveBetween } from '@unidnd/svelte'

	interface Card {
		id: string
		label: string
	}

	let columns = $state<Record<string, Card[]>>({
		todo: [
			{ id: '1', label: 'Research API design' },
			{ id: '2', label: 'Write unit tests' },
			{ id: '3', label: 'Update documentation' }
		],
		'in-progress': [
			{ id: '4', label: 'Implement drag handler' },
			{ id: '5', label: 'Style drop preview' }
		],
		done: [
			{ id: '6', label: 'Set up project' },
			{ id: '7', label: 'Create components' }
		]
	})

	const titles: Record<string, string> = {
		todo: 'To Do',
		'in-progress': 'In Progress',
		done: 'Done'
	}
</script>

<DndProvider>
	<div data-unidnd-scroll class="board">
		{#each Object.entries(columns) as [columnId, cards] (columnId)}
			<div class="column">
				<h2 class="title">{titles[columnId]}</h2>
				<Droppable
					id={columnId}
					strategy={list()}
					class="multi-cards"
					ondrop={({ item, to }) =>
						(columns = moveBetween(columns, {
							id: item.id,
							to: columnId,
							index: to.place.index
						}))}
				>
					{#each cards as card, index (card.id)}
						<Draggable class="unidnd-item" id={card.id} {index}>
							{card.label}
						</Draggable>
					{/each}
				</Droppable>
			</div>
		{/each}
	</div>
</DndProvider>

<style>
	.board {
		display: flex;
		gap: 1rem;
		height: 31rem;
		overflow-x: auto;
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
		padding: 1.5rem;
		font-size: 1.25rem;
		font-weight: 600;
		opacity: 0.6;
	}

	:global(.multi-cards) {
		box-sizing: border-box;
		display: flex;
		flex: 1;
		flex-direction: column;
		gap: 0.75rem;
		min-height: 0;
		padding: 1rem 0.75rem 0.75rem;
		overflow-y: auto;
		border-top: 2px solid color-mix(in oklab, currentColor 20%, transparent);
	}
</style>
