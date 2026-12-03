<script lang="ts">
	import { DndProvider, Draggable, Droppable, list } from '@unidnd/svelte'

	interface Task {
		id: string
		label: string
	}

	const TEAMS = {
		blue: { title: 'Blue Team', color: '#3b82f6', icon: '🐳' },
		green: { title: 'Green Team', color: '#22c55e', icon: '🌿' }
	} as const
	type TeamId = keyof typeof TEAMS

	let columns = $state<Record<TeamId, Task[]>>({
		blue: [
			{ id: '1', label: 'Design mockups' },
			{ id: '2', label: 'Write specs' },
			{ id: '3', label: 'Review PRs' }
		],
		green: [
			{ id: '4', label: 'Run tests' },
			{ id: '5', label: 'Deploy staging' },
			{ id: '6', label: 'Update docs' }
		]
	})
	let over = $state<string | null>(null)

	const isTeam = (id: unknown): id is TeamId => id === 'blue' || id === 'green'

	function move(id: string, to: TeamId, index: number) {
		const next: Record<TeamId, Task[]> = { blue: [], green: [] }
		let moved: Task | undefined
		for (const team of Object.keys(columns) as TeamId[]) {
			moved ??= columns[team].find((task) => task.id === id)
			next[team] = columns[team].filter((task) => task.id !== id)
		}
		if (moved) next[to].splice(index, 0, moved)
		columns = next
	}
</script>

<DndProvider
	ondragover={(event) => (over = event.over?.containerId ?? null)}
	ondragend={() => (over = null)}
>
	{#snippet ghost({ item })}
		{@const team =
			TEAMS[isTeam(over) ? over : isTeam(item.data?.team) ? item.data.team : 'blue']}
		<div class="ghost" style="background-color: {team.color}">
			<span class="icon">{team.icon}</span>
			<span class="text">{item.data?.label ?? item.id}</span>
		</div>
	{/snippet}

	<div data-unidnd-scroll class="board">
		{#each Object.entries(TEAMS) as [teamId, team] (teamId)}
			{#if isTeam(teamId)}
				<div class="column {teamId}" class:over={over === teamId}>
					<h2 class="title">{team.title}</h2>
					<Droppable
						id={teamId}
						strategy={list()}
						class="ghost-cards"
						ondrop={({ item, result }) => move(item.id, teamId, result.index)}
					>
						{#each columns[teamId] as task, index (task.id)}
							<Draggable
								class="unidnd-item card"
								id={task.id}
								data={{ label: task.label, team: teamId }}
								{index}
								style="border-left-color: {team.color}"
							>
								{task.label}
							</Draggable>
						{/each}
					</Droppable>
				</div>
			{/if}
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
		border: 2px solid color-mix(in oklab, var(--team) 40%, transparent);
		border-radius: 1rem;
		transition:
			background-color 0.25s,
			border-color 0.25s;
	}

	.column.blue {
		--team: #3b82f6;
	}

	.column.green {
		--team: #22c55e;
	}

	.column.over {
		background: color-mix(in oklab, var(--team) 8%, transparent);
		border-color: var(--team);
	}

	.title {
		margin: 0;
		padding: 1.5rem;
		font-size: 1.25rem;
		font-weight: 600;
		opacity: 0.6;
	}

	:global(.ghost-cards) {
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

	:global(.card) {
		border-left: 4px solid;
		transition: border-color 0.25s;
	}

	.ghost {
		box-sizing: border-box;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		height: 100%;
		padding: 0.75rem 1.25rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: white;
		border-radius: 0.75rem;
		box-shadow: 0 8px 20px rgb(0 0 0 / 0.35);
		transition: background-color 0.25s;
	}

	.icon {
		font-size: 1.125rem;
	}

	:global(.unidnd-placeholder[data-container='blue']) {
		background: color-mix(in oklab, #3b82f6 15%, transparent);
		border: 2px solid color-mix(in oklab, #3b82f6 50%, transparent);
	}

	:global(.unidnd-placeholder[data-container='green']) {
		background: color-mix(in oklab, #22c55e 15%, transparent);
		border: 2px solid color-mix(in oklab, #22c55e 50%, transparent);
	}
</style>
