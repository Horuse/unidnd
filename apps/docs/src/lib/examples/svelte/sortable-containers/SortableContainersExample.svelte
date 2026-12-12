<script lang="ts">
	import {
		DndProvider,
		DomDnd,
		Draggable,
		Droppable,
		list,
		moveBetween,
		moveItem
	} from '@unidnd/svelte'

	interface Task {
		id: string
		label: string
		height: number
	}

	interface Column {
		id: string
		title: string
	}

	let columns = $state<Column[]>([
		{ id: 'backlog', title: 'Backlog' },
		{ id: 'in-progress', title: 'In Progress' },
		{ id: 'review', title: 'Review' }
	])

	let tasks = $state<Record<string, Task[]>>({
		backlog: [
			{ id: 't1', label: 'Research API design', height: 70 },
			{ id: 't2', label: 'Write migration scripts', height: 110 },
			{ id: 't3', label: 'Set up CI pipeline', height: 60 }
		],
		'in-progress': [
			{ id: 't4', label: 'Implement auth flow', height: 90 },
			{ id: 't5', label: 'Build dashboard UI', height: 130 }
		],
		review: [
			{ id: 't6', label: 'Code review: payments', height: 50 },
			{ id: 't7', label: 'QA: user settings', height: 120 }
		]
	})

	const dnd = new DomDnd()

	async function moveBacklogToInProgress() {
		const task = tasks['backlog']?.[0]
		const target = tasks['in-progress']
		if (!task || !target) return
		const index = target.length
		await dnd.animateItem(task.id, { to: { containerId: 'in-progress', place: { index } } })
		tasks = moveBetween(tasks, { id: task.id, to: 'in-progress', index })
	}
</script>

<button type="button" class="action" onclick={moveBacklogToInProgress}>
	Move backlog[0] → In Progress
</button>

<DndProvider {dnd}>
	<Droppable
		id="board"
		strategy={list({ direction: 'horizontal' })}
		accepts="column"
		class="sortable-board"
		ondrop={({ item, to }) =>
			(columns = moveItem(columns, { id: item.id, index: to.place.index }))}
	>
		{#each columns as column, columnIndex (column.id)}
			<Draggable id={column.id} index={columnIndex} type="column" class="sortable-column">
				<div class="column">
					<h2 data-unidnd-handle class="header">
						<span class="grip">&#x2630;</span>
						{column.title}
					</h2>
					<Droppable
						id={column.id}
						strategy={list()}
						accepts="task"
						class="sortable-cards"
						ondrop={({ item, to }) =>
							(tasks = moveBetween(tasks, {
								id: item.id,
								to: column.id,
								index: to.place.index
							}))}
					>
						{#each tasks[column.id] ?? [] as task, taskIndex (task.id)}
							<Draggable
								id={task.id}
								index={taskIndex}
								type="task"
								class="unidnd-item task"
								style="height: {task.height}px"
							>
								<span class="truncate">{task.label}</span>
							</Draggable>
						{/each}
					</Droppable>
				</div>
			</Draggable>
		{/each}
	</Droppable>
</DndProvider>

<style>
	.action {
		display: block;
		margin-bottom: 1rem;
		padding: 0.375rem 0.75rem;
		font: inherit;
		font-size: 0.875rem;
		color: inherit;
		background: none;
		border: 1px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.5rem;
		cursor: pointer;
	}

	:global(.sortable-board) {
		display: flex;
		gap: 1rem;
		width: 100%;
		height: 31rem;
		overflow-x: auto;
	}

	:global(.sortable-column) {
		height: 100%;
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

	.header {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
		padding: 1rem;
		font-size: 1.125rem;
		font-weight: 600;
		opacity: 0.6;
		cursor: grab;
	}

	.grip {
		font-size: 1rem;
		opacity: 0.6;
	}

	:global(.sortable-cards) {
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

	:global(.task) {
		padding-inline: 1rem;
	}

	.truncate {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
