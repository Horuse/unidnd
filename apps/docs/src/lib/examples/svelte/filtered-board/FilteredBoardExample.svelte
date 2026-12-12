<script lang="ts">
	import {
		type AcceptCheck,
		DndProvider,
		type DragCheck,
		Draggable,
		type DropCheck,
		Droppable,
		type IndexPlace,
		type ItemInfo,
		list,
		moveBetween,
		type PlaceCheck
	} from '@unidnd/svelte'

	interface Card {
		id: string
		label: string
		tag: 'bug' | 'feature'
		author: 'you' | 'Sam' | 'Kim'
		urgent?: boolean
		blocked?: boolean
	}

	type Filter = 'all' | Card['tag']
	type Role = 'admin' | 'member'

	const WIP_LIMIT = 3

	let columns = $state<Record<string, Card[]>>({
		todo: [
			{ id: '1', label: 'Fix login redirect', tag: 'bug', author: 'you', urgent: true },
			{ id: '2', label: 'Add dark mode', tag: 'feature', author: 'Sam' },
			{ id: '3', label: 'Crash on empty list', tag: 'bug', author: 'you' },
			{ id: '4', label: 'Export to CSV', tag: 'feature', author: 'Kim', blocked: true }
		],
		'in-progress': [
			{ id: '5', label: 'Slow search', tag: 'bug', author: 'you' },
			{ id: '6', label: 'Keyboard shortcuts', tag: 'feature', author: 'Sam' }
		],
		review: [{ id: '9', label: 'Rate limit the API', tag: 'feature', author: 'you' }],
		done: [
			{ id: '7', label: 'Typo in the footer', tag: 'bug', author: 'Kim' },
			{ id: '8', label: 'Invite by email', tag: 'feature', author: 'you' }
		]
	})

	const titles: Record<string, string> = {
		todo: 'To Do',
		'in-progress': 'In Progress',
		review: 'Review',
		done: 'Done'
	}

	let role = $state<Role>('admin')
	let filter = $state<Filter>('all')
	let search = $state('')
	let clicks = $state<Record<string, number>>({})

	const filtered = $derived(filter !== 'all' || search.trim() !== '')

	const visible = (cards: Card[]) =>
		cards.filter(
			(card) =>
				(filter === 'all' || card.tag === filter) &&
				card.label.toLowerCase().includes(search.trim().toLowerCase())
		)

	/** A member drags only their own cards. */
	const forbidden = (card: Card) => role === 'member' && card.author !== 'you'

	/** A blocked card, and a card that is done, stays in its column for a member. */
	const canDrag =
		(columnId: string) =>
		({ item }: DragCheck) =>
			role === 'member' && (item.data?.blocked === true || columnId === 'done')
				? 'inside'
				: true

	/** In Progress has a limit. Only a reviewed card can be done, unless you are an admin. */
	const accepts =
		(columnId: string) =>
		({ from }: AcceptCheck) => {
			if (columnId === 'in-progress') return (columns[columnId]?.length ?? 0) < WIP_LIMIT
			if (columnId === 'done') return role === 'admin' || from.containerId === 'review'
			return true
		}

	/** No card can go above the urgent cards. */
	const belowUrgent =
		(columnId: string) =>
		({ item, place }: DropCheck<IndexPlace>) => {
			if (item.data?.urgent === true) return true
			const urgent = (columns[columnId] ?? []).filter((card) => card.urgent).length
			return place.index >= urgent
		}

	/** Own cards stay where they are. A card from another column goes to the end. */
	const lockOrder =
		() =>
		({ origin }: PlaceCheck<IndexPlace>) =>
			origin ?? { index: Number.POSITIVE_INFINITY }
</script>

<div class="toolbar">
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
	<input
		class="search"
		type="search"
		aria-label="Search"
		placeholder="Search"
		bind:value={search}
	/>
	<div class="filters" role="radiogroup" aria-label="Role">
		{#each ['admin', 'member'] as const as option (option)}
			<button
				type="button"
				role="radio"
				aria-checked={role === option}
				class={['filter', role === option && 'active']}
				onclick={() => (role = option)}
			>
				{option}
			</button>
		{/each}
	</div>
</div>

<DndProvider>
	<div data-unidnd-scroll class="board">
		{#each Object.entries(columns) as [columnId, cards] (columnId)}
			<div class="column">
				<h2 class="title">
					{titles[columnId]}
					{#if columnId === 'in-progress'}
						<small>{cards.length}/{WIP_LIMIT}</small>
					{/if}
				</h2>
				<Droppable
					id={columnId}
					strategy={list()}
					accepts={accepts(columnId)}
					canDrag={canDrag(columnId)}
					canDrop={filtered ? undefined : belowUrgent(columnId)}
					placeAt={filtered ? lockOrder() : undefined}
					class="filtered-cards"
					ondrop={({ item, from, to }) => {
						if (!filtered) {
							columns = moveBetween(columns, {
								id: item.id,
								to: columnId,
								index: to.place.index
							})
						} else if (from.containerId !== columnId) {
							columns = moveBetween(columns, {
								id: item.id,
								to: columnId,
								index: columns[columnId]?.length ?? 0
							})
						}
					}}
				>
					{#each visible(cards) as card, index (card.id)}
						<Draggable
							class="unidnd-item filtered-card"
							id={card.id}
							{index}
							disabled={forbidden(card)}
							data={{ urgent: card.urgent, blocked: card.blocked }}
							onclick={() => (clicks[card.id] = (clicks[card.id] ?? 0) + 1)}
						>
							<span>{card.label}</span>
							<small>
								{card.author}{card.urgent ? ' · urgent' : ''}{card.blocked
									? ' · blocked'
									: ''} · {clicks[card.id] ?? 0} clicks
							</small>
						</Draggable>
					{/each}
				</Droppable>
			</div>
		{/each}
	</div>
</DndProvider>

<style>
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
		margin-bottom: 1rem;
	}

	.filters {
		display: flex;
		gap: 0.5rem;
	}

	.search {
		flex: 1;
		min-width: 8rem;
		padding: 0.375rem 0.75rem;
		font: inherit;
		font-size: 0.75rem;
		color: inherit;
		background: none;
		border: 1px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.5rem;
	}

	:global(.filtered-card) {
		flex-direction: column;
		gap: 0.25rem;
		text-align: center;
	}

	:global(.filtered-card small) {
		opacity: 0.6;
	}

	:global(.filtered-card[aria-disabled='true']) {
		opacity: 0.45;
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
		flex: 1 0 10rem;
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
