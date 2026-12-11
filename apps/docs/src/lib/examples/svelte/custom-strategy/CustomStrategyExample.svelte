<script lang="ts">
	import { DndProvider, Draggable, Droppable, list, moveBetween } from '@unidnd/svelte'

	import { sortedList } from './sorted-list'

	interface Task {
		id: string
		label: string
		priority: number
	}

	let columns = $state<Record<string, Task[]>>({
		inbox: [
			{ id: 'a', label: 'Fix the login bug', priority: 1 },
			{ id: 'b', label: 'Update the logo', priority: 4 },
			{ id: 'c', label: 'Answer the support mail', priority: 3 },
			{ id: 'd', label: 'Plan the release', priority: 2 }
		],
		queue: [
			{ id: 'e', label: 'Deploy the API', priority: 1 },
			{ id: 'f', label: 'Write the docs', priority: 3 },
			{ id: 'g', label: 'Clean the backlog', priority: 5 }
		]
	})
	const titles = { inbox: 'Inbox', queue: 'Queue, sorted by priority' }
	const strategies = { inbox: list(), queue: sortedList((data) => Number(data?.priority)) }
</script>

<DndProvider>
	<div class="board">
		{#each Object.entries(titles) as [id, title] (id)}
			<div class="column">
				<div class="title">{title}</div>
				<Droppable
					{id}
					strategy={id === 'queue' ? strategies.queue : strategies.inbox}
					class="strategy-cards"
					ondrop={({ item, to }) =>
						(columns = moveBetween(columns, {
							id: item.id,
							to: id,
							index: to.place.index
						}))}
				>
					{#each columns[id] ?? [] as task, index (task.id)}
						<Draggable
							class="unidnd-item strategy-card"
							id={task.id}
							data={{ priority: task.priority }}
							{index}
						>
							<span>{task.label}</span>
							<b>P{task.priority}</b>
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
		height: 24rem;
		overflow-x: auto;
	}

	.column {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		flex-shrink: 0;
		width: 17rem;
		height: 100%;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 1rem;
	}

	.title {
		padding: 1rem;
		font-size: 0.875rem;
		font-weight: 600;
		opacity: 0.7;
	}

	:global(.strategy-cards) {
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

	:global(.strategy-card) {
		justify-content: space-between;
		gap: 0.75rem;
		text-align: left;
	}

	:global(.strategy-card) b {
		padding: 0.125rem 0.5rem;
		font-size: 0.75rem;
		background: color-mix(in oklab, currentColor 14%, transparent);
		border-radius: 0.5rem;
	}
</style>
