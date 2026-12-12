<script lang="ts">
	import {
		type Announcements,
		DndProvider,
		Draggable,
		Droppable,
		list,
		moveBetween
	} from '@unidnd/svelte'

	interface Task {
		id: string
		label: string
	}

	const titles: Record<string, string> = {
		todo: 'To Do',
		'in-progress': 'In Progress',
		done: 'Done'
	}

	let board = $state<Record<string, Task[]>>({
		todo: [
			{ id: 'a', label: 'Write tests' },
			{ id: 'b', label: 'Fix bug #42' },
			{ id: 'c', label: 'Refactor parser' }
		],
		'in-progress': [{ id: 'd', label: 'Review PR #87' }],
		done: [{ id: 'e', label: 'Deploy v1' }]
	})

	let log = $state<{ id: number; text: string }[]>([])
	let next = 0

	const labelOf = (id: string) =>
		Object.values(board)
			.flat()
			.find((task) => task.id === id)?.label ?? id
	const say = (text: string) => {
		log = [...log, { id: next++, text }].slice(-3)
		return text
	}
	const position = (target: unknown) =>
		typeof target === 'object' && target !== null && 'index' in target
			? Number(target.index) + 1
			: 1

	const announcements: Announcements = {
		ondragstart: ({ item, containerId }) =>
			say(`Picked up "${labelOf(item.id)}" from ${titles[containerId]}.`),
		ondragover: ({ item, containerId, place }) =>
			say(
				`"${labelOf(item.id)}" is over ${titles[containerId]}, position ${position(place)}.`
			),
		ondrop: (event) =>
			say(
				`Dropped "${labelOf(event.item.id)}" into ${titles[event.to.containerId]}, position ${position(event.to.place)}.`
			),
		oncancel: ({ item }) => say(`Cancelled moving "${labelOf(item.id)}".`)
	}
</script>

<div class="demo">
	<p class="keys">
		Tab to focus a task. <kbd>Space</kbd> or <kbd>Enter</kbd> picks it up.
		<kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> move it. <kbd>Esc</kbd> cancels.
	</p>

	<DndProvider {announcements}>
		<div class="board">
			{#each Object.entries(titles) as [columnId, title] (columnId)}
				<div class="column">
					<h2 class="title">{title}</h2>
					<Droppable
						id={columnId}
						strategy={list()}
						class="a11y-cards"
						ondrop={({ item, to }) =>
							(board = moveBetween(board, {
								id: item.id,
								to: columnId,
								index: to.place.index
							}))}
					>
						{#each board[columnId] ?? [] as task, index (task.id)}
							<Draggable class="unidnd-item" id={task.id} {index}
								>{task.label}</Draggable
							>
						{/each}
					</Droppable>
				</div>
			{/each}
		</div>
	</DndProvider>

	<div class="log" aria-hidden="true">
		<span class="log-title">Screen reader log</span>
		{#each log as entry, index (entry.id)}
			<span class:latest={index === log.length - 1}>{entry.text}</span>
		{:else}
			<span class="empty">Announcements appear here.</span>
		{/each}
	</div>
</div>

<style>
	.demo {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.keys {
		margin: 0;
		padding: 0.75rem 1rem;
		font-size: 0.875rem;
		border: 1px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
		opacity: 0.8;
	}

	kbd {
		margin-inline: 0.125rem;
		padding: 0.0625rem 0.375rem;
		font: inherit;
		font-size: 0.75rem;
		border: 1px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.25rem;
	}

	.board {
		display: flex;
		gap: 1rem;
		height: 18rem;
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
		padding: 1rem;
		font-size: 1.125rem;
		font-weight: 600;
		opacity: 0.6;
	}

	:global(.a11y-cards) {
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

	.log {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-height: 5rem;
		padding: 0.75rem 1rem;
		font-size: 0.875rem;
		border: 1px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
	}

	.log-title {
		font-size: 0.75rem;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		opacity: 0.6;
	}

	.log span:not(.log-title) {
		opacity: 0.5;
	}

	.log .latest {
		opacity: 1;
	}

	.empty {
		opacity: 0.4;
	}
</style>
