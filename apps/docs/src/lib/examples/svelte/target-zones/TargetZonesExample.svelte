<script lang="ts">
	import { DndProvider, DomDnd, Draggable, Droppable, list, target } from '@unidnd/svelte'

	interface Tile {
		id: string
		icon: string
		color: string
	}
	type ZoneId = 'pool' | 'a' | 'b' | 'c'

	let zones = $state<Record<ZoneId, Tile[]>>({
		pool: [
			{ id: 'sun', icon: '☀️', color: 'linear-gradient(135deg,#f59e0b,#f97316)' },
			{ id: 'moon', icon: '🌙', color: 'linear-gradient(135deg,#6366f1,#8b5cf6)' },
			{ id: 'leaf', icon: '🍃', color: 'linear-gradient(135deg,#22c55e,#4ade80)' },
			{ id: 'wave', icon: '🌊', color: 'linear-gradient(135deg,#0ea5e9,#22d3ee)' },
			{ id: 'fire', icon: '🔥', color: 'linear-gradient(135deg,#ef4444,#f43f5e)' }
		],
		a: [],
		b: [],
		c: []
	})
	let over = $state<string | null>(null)
	const dnd = new DomDnd()

	const slots: { id: ZoneId; label: string }[] = [
		{ id: 'a', label: 'Slot A' },
		{ id: 'b', label: 'Slot B' },
		{ id: 'c', label: 'Slot C' }
	]

	async function move(id: string, to: ZoneId, index: number) {
		const from = (Object.keys(zones) as ZoneId[]).find((z) => zones[z].some((t) => t.id === id))
		if (!from) return
		const occupied = to !== 'pool' && from !== to && zones[to].length > 0

		const apply = () => {
			const next = { ...zones, [from]: [...zones[from]], [to]: [...zones[to]] }
			const at = next[from].findIndex((t) => t.id === id)
			const [moved] = next[from].splice(at, 1)
			if (!moved) return
			const [evicted] = occupied ? next[to].splice(0, 1) : []
			if (evicted) next[from].splice(at, 0, evicted)
			next[to].splice(index, 0, moved)
			zones = next
		}

		if (occupied) await dnd.animateLayout(apply)
		else apply()
	}
</script>

{#snippet tile(item: Tile)}
	<div class="tile" style="background: {item.color}">
		{item.icon}
	</div>
{/snippet}

<DndProvider
	{dnd}
	ondragover={(e) => (over = e.over?.containerId ?? null)}
	ondragend={() => (over = null)}
>
	<div class="zones">
		<Droppable
			id="pool"
			strategy={list({ direction: 'horizontal' })}
			class="zone-pool"
			ondrop={({ item, result }) => void move(item.id, 'pool', result.index)}
		>
			{#each zones.pool as item, index (item.id)}
				<Draggable id={item.id} {index}>
					{@render tile(item)}
				</Draggable>
			{/each}
		</Droppable>

		<div class="slots">
			{#each slots as slot (slot.id)}
				<Droppable
					id={slot.id}
					strategy={target()}
					class={['zone-slot', over === slot.id && 'over']}
					ondrop={({ item }) => void move(item.id, slot.id, 0)}
				>
					{#each zones[slot.id] as item, index (item.id)}
						<Draggable id={item.id} {index}>
							{@render tile(item)}
						</Draggable>
					{:else}
						<span class="label">{slot.label}</span>
					{/each}
				</Droppable>
			{/each}
		</div>
	</div>
</DndProvider>

<style>
	.tile {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 4rem;
		height: 4rem;
		font-size: 1.875rem;
		border-radius: 1rem;
		box-shadow: 0 4px 8px rgb(0 0 0 / 0.25);
		cursor: grab;
		user-select: none;
	}

	.zones {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		max-width: 36rem;
	}

	:global(.zone-pool) {
		box-sizing: border-box;
		display: flex;
		gap: 0.75rem;
		min-height: 6rem;
		padding: 0.75rem;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 1.5rem;
	}

	.slots {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 0.75rem;
	}

	:global(.zone-slot) {
		box-sizing: border-box;
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		height: 9rem;
		border: 2px dashed color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 1.5rem;
		transition:
			border-color 0.15s,
			background-color 0.15s;
	}

	:global(.zone-slot.over) {
		border-color: #6366f1;
		background: color-mix(in oklab, #6366f1 10%, transparent);
	}

	.label {
		font-size: 0.875rem;
		opacity: 0.6;
	}
</style>
