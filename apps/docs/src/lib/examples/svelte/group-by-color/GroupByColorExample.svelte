<script lang="ts">
	import { DndProvider, DomDnd, Draggable, Droppable, list, moveBetween } from '@unidnd/svelte'

	type Color = 'blue' | 'green' | 'red'
	interface Task {
		id: string
		label: string
		color: Color
	}

	const COLORS = {
		blue: { title: 'Backend', value: '#60a5fa' },
		green: { title: 'Docs', value: '#4ade80' },
		red: { title: 'Design', value: '#f87171' }
	} as const
	const tasks: Task[] = [
		{ id: 'b1', label: 'Deploy API', color: 'blue' },
		{ id: 'b2', label: 'Write tests', color: 'blue' },
		{ id: 'b3', label: 'Code review', color: 'blue' },
		{ id: 'g1', label: 'Update docs', color: 'green' },
		{ id: 'g2', label: 'Fix typos', color: 'green' },
		{ id: 'g3', label: 'Add examples', color: 'green' },
		{ id: 'r1', label: 'Design mockup', color: 'red' },
		{ id: 'r2', label: 'User research', color: 'red' },
		{ id: 'r3', label: 'Update icons', color: 'red' }
	]
	const ids = Object.keys(COLORS) as Color[]

	const shuffled = (): Record<Color, Task[]> => {
		const mixed = tasks.toSorted(() => Math.random() - 0.5)
		return { blue: mixed.slice(0, 3), green: mixed.slice(3, 6), red: mixed.slice(6) }
	}

	const dnd = new DomDnd()
	let columns = $state<Record<Color, Task[]>>(shuffled())
	let busy = $state(false)

	async function run(change: () => void) {
		busy = true
		await dnd.animateLayout(change)
		busy = false
	}

	const group = () =>
		run(() => {
			columns = {
				blue: tasks.filter((t) => t.color === 'blue'),
				green: tasks.filter((t) => t.color === 'green'),
				red: tasks.filter((t) => t.color === 'red')
			}
		})
	const shuffle = () =>
		run(() => {
			columns = shuffled()
		})
</script>

<div class="demo">
	<div class="buttons">
		<button type="button" disabled={busy} onclick={group}>Group by color</button>
		<button type="button" disabled={busy} onclick={shuffle}>Shuffle</button>
	</div>

	<DndProvider {dnd}>
		<div class="board">
			{#each ids as id (id)}
				<div class="column">
					<span class="title"
						><i style="background: {COLORS[id].value}"></i>{COLORS[id].title}</span
					>
					<Droppable
						{id}
						strategy={list()}
						class="group-cards"
						style="border-color: {COLORS[id].value}"
						ondrop={({ item, to }) =>
							(columns = moveBetween(columns, {
								id: item.id,
								to: id,
								index: to.place.index
							}))}
					>
						{#each columns[id] as task, index (task.id)}
							<Draggable class="unidnd-item" id={task.id} {index}>
								<i class="dot" style="background: {COLORS[task.color].value}"></i>
								{task.label}
							</Draggable>
						{/each}
					</Droppable>
				</div>
			{/each}
		</div>
	</DndProvider>
</div>

<style>
	.demo {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.buttons {
		display: flex;
		gap: 0.75rem;
	}

	.board {
		display: flex;
		gap: 1rem;
	}

	.column {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		width: 12rem;
	}

	.title {
		display: flex;
		gap: 0.5rem;
		align-items: center;
		font-size: 0.875rem;
		font-weight: 600;
		opacity: 0.7;
	}

	i {
		width: 0.625rem;
		height: 0.625rem;
		border-radius: 50%;
	}

	.dot {
		flex-shrink: 0;
		width: 0.5rem;
		height: 0.5rem;
		margin-right: 0.5rem;
	}

	:global(.group-cards) {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-height: 10rem;
		padding: 0.75rem;
		border: 2px solid;
		border-radius: 0.75rem;
	}
</style>
