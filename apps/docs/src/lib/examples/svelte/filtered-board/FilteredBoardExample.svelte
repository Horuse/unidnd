<script lang="ts">
	import {
		DndProvider,
		Draggable,
		Droppable,
		list,
		moveBetween,
		type PlaceCheck
	} from '@unidnd/svelte'

	interface Card {
		id: string
		label: string
		tag: 'bug' | 'feature'
	}

	type Filter = 'all' | Card['tag']

	let columns = $state<Record<string, Card[]>>({
		todo: [
			{ id: '1', label: 'Fix login redirect', tag: 'bug' },
			{ id: '2', label: 'Add dark mode', tag: 'feature' },
			{ id: '3', label: 'Crash on empty list', tag: 'bug' },
			{ id: '4', label: 'Export to CSV', tag: 'feature' }
		],
		'in-progress': [
			{ id: '5', label: 'Slow search', tag: 'bug' },
			{ id: '6', label: 'Keyboard shortcuts', tag: 'feature' }
		],
		done: [
			{ id: '7', label: 'Typo in the footer', tag: 'bug' },
			{ id: '8', label: 'Invite by email', tag: 'feature' }
		]
	})

	const titles: Record<string, string> = {
		todo: 'To Do',
		'in-progress': 'In Progress',
		done: 'Done'
	}

	let filter = $state<Filter>('all')

	const visible = (cards: Card[]) =>
		filter === 'all' ? cards : cards.filter((card) => card.tag === filter)

	/** Own cards stay where they are. A card from another column goes to the end. */
	const lockOrder =
		(columnId: string) =>
		({ source }: PlaceCheck) =>
			source.containerId === columnId && source.kind === 'list'
				? source.target
				: { index: Number.POSITIVE_INFINITY }
</script>

<div class="filters" role="radiogroup" aria-label="Filter">
	{#each ['all', 'bug', 'feature'] as const as option (option)}
		<button
			type="button"
			role="radio"
			aria-checked={filter === option}
			class={['filter', filter === option && 'active']}
			onclick={() => (filter = option)}
		>
			{option}
		</button>
	{/each}
</div>

<DndProvider>
	<div data-unidnd-scroll class="board">
		{#each Object.entries(columns) as [columnId, cards] (columnId)}
			<div class="column">
				<h2 class="title">{titles[columnId]}</h2>
				<Droppable
					id={columnId}
					strategy={list()}
					placeAt={filter === 'all' ? undefined : lockOrder(columnId)}
					class="filtered-cards"
					ondrop={({ item, result, source }) => {
						if (filter === 'all') {
							columns = moveBetween(columns, item.id, columnId, result.index)
						} else if (source.containerId !== columnId) {
							columns = moveBetween(
								columns,
								item.id,
								columnId,
								columns[columnId]?.length ?? 0
							)
						}
					}}
				>
					{#each visible(cards) as card, index (card.id)}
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
	.filters {
		display: flex;
		gap: 0.5rem;
		margin-bottom: 1rem;
	}

	.filter {
		padding: 0.375rem 0.75rem;
		font: inherit;
		font-size: 0.75rem;
		font-weight: 500;
		color: inherit;
		background: none;
		border: none;
		border-radius: 0.5rem;
		opacity: 0.6;
		cursor: pointer;
	}

	.filter.active {
		background: color-mix(in oklab, currentColor 12%, transparent);
		opacity: 1;
	}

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

	:global(.filtered-cards) {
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
