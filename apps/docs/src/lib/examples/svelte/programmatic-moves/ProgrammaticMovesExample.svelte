<script lang="ts">
	import { DndProvider, DomDnd, Draggable, Droppable, list, moveItem } from '@unidnd/svelte'

	let items = $state(
		['Delta', 'Alpha', 'Gamma', 'Beta', 'Epsilon'].map((label, i) => ({ id: String(i), label }))
	)
	let history = $state<{ id: string; from: number; to: number }[]>([])
	let busy = $state(false)

	const dnd = new DomDnd()

	async function sort() {
		busy = true
		const sorted = items.toSorted((a, b) => a.label.localeCompare(b.label))
		await dnd.animateLayout(() => {
			items = sorted
		})
		busy = false
	}

	async function undo() {
		const last = history.at(-1)
		if (!last) return
		busy = true
		await dnd.animateItem(last.id, {
			to: { containerId: 'moves-list', place: { index: last.from } },
			style: 'return'
		})
		items = moveItem(items, { id: last.id, index: last.from })
		history = history.slice(0, -1)
		busy = false
	}
</script>

<div class="demo">
	<div class="buttons">
		<button type="button" disabled={busy} onclick={sort}>Sort A to Z</button>
		<button type="button" disabled={busy || history.length === 0} onclick={undo}>
			Undo ({history.length})
		</button>
	</div>

	<DndProvider {dnd}>
		<Droppable
			id="moves-list"
			strategy={list()}
			class="moves-list"
			ondrop={({ item, to }) => {
				history = [
					...history,
					{
						id: item.id,
						from: items.findIndex((i) => i.id === item.id),
						to: to.place.index
					}
				]
				items = moveItem(items, { id: item.id, index: to.place.index })
			}}
		>
			{#each items as item, index (item.id)}
				<Draggable class="unidnd-item" id={item.id} {index}>{item.label}</Draggable>
			{/each}
		</Droppable>
	</DndProvider>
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
		gap: 0.75rem;
	}

	:global(.moves-list) {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.75rem;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
	}
</style>
