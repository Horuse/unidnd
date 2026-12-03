<script lang="ts">
	import { DndProvider, Draggable, Droppable, list, moveItem } from '@unidnd/svelte'

	import { radial } from './radial'

	interface Tile {
		id: string
		icon: string
		color: string
	}

	const SIZE = 320
	const TILE = 56
	const RADIUS = 110

	let ring = $state<Tile[]>([
		{ id: 'sun', icon: '☀️', color: 'linear-gradient(135deg,#f59e0b,#f97316)' },
		{ id: 'moon', icon: '🌙', color: 'linear-gradient(135deg,#6366f1,#8b5cf6)' },
		{ id: 'leaf', icon: '🍃', color: 'linear-gradient(135deg,#22c55e,#4ade80)' },
		{ id: 'wave', icon: '🌊', color: 'linear-gradient(135deg,#0ea5e9,#22d3ee)' },
		{ id: 'fire', icon: '🔥', color: 'linear-gradient(135deg,#ef4444,#f43f5e)' },
		{ id: 'star', icon: '⭐', color: 'linear-gradient(135deg,#eab308,#facc15)' },
		{ id: 'bolt', icon: '⚡', color: 'linear-gradient(135deg,#a855f7,#ec4899)' },
		{ id: 'gem', icon: '💎', color: 'linear-gradient(135deg,#14b8a6,#06b6d4)' }
	])
	let tray = $state<Tile[]>([])
	let open = $state(true)

	function place(index: number, count: number): string {
		if (!open)
			return `left:calc(50% - ${TILE / 2}px);top:calc(50% - ${TILE / 2}px);opacity:0;pointer-events:none`
		const angle = (index / count) * Math.PI * 2 - Math.PI / 2
		const dx = Math.cos(angle) * RADIUS - TILE / 2
		const dy = Math.sin(angle) * RADIUS - TILE / 2
		return `left:calc(50% + ${dx}px);top:calc(50% + ${dy}px);opacity:1`
	}

	function toTray(id: string, index: number) {
		const tile = ring.find((t) => t.id === id)
		if (tile) {
			ring = ring.filter((t) => t.id !== id)
			tray = tray.toSpliced(index, 0, tile)
			return
		}
		const at = tray.findIndex((t) => t.id === id)
		const [moved] = tray.splice(at, 1)
		if (moved) tray.splice(index, 0, moved)
	}

	function toRing(id: string, index: number) {
		const tile = tray.find((t) => t.id === id)
		if (tile) {
			tray = tray.filter((t) => t.id !== id)
			ring = ring.toSpliced(index, 0, tile)
			return
		}
		ring = moveItem(ring, id, index)
	}
</script>

{#snippet tile(item: Tile)}
	<div class="tile" style="background: {item.color}">
		{item.icon}
	</div>
{/snippet}

<DndProvider>
	<div class="hud">
		<Droppable
			id="ring"
			strategy={radial()}
			class="hud-ring"
			style="width:{SIZE}px;height:{SIZE}px"
			ondrop={({ item, result }) => toRing(item.id, result.index)}
		>
			{#each ring as item, index (item.id)}
				<Draggable
					id={item.id}
					{index}
					style="position:absolute;transition:left 300ms ease,top 300ms ease,opacity 200ms;{place(
						index,
						ring.length
					)}"
				>
					{@render tile(item)}
				</Draggable>
			{/each}
			<button type="button" class="toggle" onclick={() => (open = !open)}>
				{open ? 'Close' : 'Open'}
			</button>
		</Droppable>

		<Droppable
			id="tray"
			strategy={list({ direction: 'horizontal' })}
			class="hud-tray"
			ondrop={({ item, result }) => toTray(item.id, result.index)}
		>
			{#each tray as item, index (item.id)}
				<Draggable id={item.id} {index}>
					{@render tile(item)}
				</Draggable>
			{/each}
		</Droppable>
	</div>
</DndProvider>

<style>
	.tile {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 3.5rem;
		height: 3.5rem;
		font-size: 1.5rem;
		border-radius: 50%;
		box-shadow: 0 4px 8px rgb(0 0 0 / 0.25);
		cursor: grab;
		user-select: none;
	}

	.hud {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2rem;
		max-width: 36rem;
	}

	:global(.hud-ring) {
		position: relative;
		border: 2px dashed color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 50%;
	}

	.toggle {
		position: absolute;
		top: 50%;
		left: 50%;
		z-index: 10;
		width: 4rem;
		height: 4rem;
		font: inherit;
		font-size: 0.875rem;
		color: inherit;
		background: color-mix(in oklab, currentColor 10%, transparent);
		border: 1px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 50%;
		transform: translate(-50%, -50%);
		cursor: pointer;
	}

	:global(.hud-tray) {
		box-sizing: border-box;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		height: 5.25rem;
		padding: 0.75rem;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 9999px;
	}

	:global(.unidnd-placeholder[data-container='ring']),
	:global(.unidnd-placeholder[data-container='tray']) {
		border: 2px dashed rgba(148, 163, 184, 0.6);
		border-radius: 9999px;
		background: rgba(148, 163, 184, 0.15);
	}
</style>
