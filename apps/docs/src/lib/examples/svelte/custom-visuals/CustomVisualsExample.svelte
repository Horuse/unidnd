<script lang="ts">
	import {
		DndProvider,
		Draggable,
		Droppable,
		effect,
		type Fly,
		list,
		type Mount,
		moveItem,
		parseEasing,
		tweenPoint
	} from '@unidnd/svelte'

	let items = $state(
		Array.from({ length: 6 }, (_, i) => ({ id: String(i + 1), label: `Card ${i + 1}` }))
	)

	const MAX_TILT = 12

	const tiltGhost: Mount = ({ operation, dragged }) => {
		if (!dragged) return () => undefined
		const ghost = document.createElement('div')
		ghost.className = 'tilt-ghost'
		ghost.append(dragged.content.cloneNode(true))
		document.body.append(ghost)
		let lastX = operation.position.peek().x
		let rest: ReturnType<typeof setTimeout> | undefined
		const stop = effect(() => {
			const { x, y } = operation.position.value
			const { width, height } = operation.size.value
			const dragging = operation.status.value === 'dragging'
			const tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, (x - lastX) * 1.5))
			lastX = x
			clearTimeout(rest)
			rest = setTimeout(() => (ghost.style.rotate = '0deg'), 80)
			Object.assign(ghost.style, {
				width: `${width}px`,
				height: `${height}px`,
				translate: `${x}px ${y}px`,
				rotate: dragging ? `${tilt}deg` : '0deg'
			})
			return undefined
		})
		return () => {
			stop()
			clearTimeout(rest)
			ghost.remove()
		}
	}

	const springDrop: Fly = ({ operation }, flight) =>
		tweenPoint(
			operation.position.peek(),
			flight.to,
			450,
			parseEasing('cubic-bezier(0.34, 1.56, 0.64, 1)'),
			(point) => {
				operation.position.value = point
			}
		)
</script>

<DndProvider options={{ visuals: { ghost: tiltGhost, fly: springDrop } }}>
	<Droppable
		id="visuals-list"
		strategy={list()}
		class="visuals-list"
		ondrop={({ item, to }) => (items = moveItem(items, { id: item.id, index: to.place.index }))}
	>
		{#each items as item, index (item.id)}
			<Draggable class="unidnd-item" id={item.id} {index} style="height: 64px">
				{item.label}
			</Draggable>
		{/each}
	</Droppable>
</DndProvider>

<style>
	:global(.visuals-list) {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		max-width: 28rem;
		padding: 1rem;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 1.5rem;
	}

	:global(.tilt-ghost) {
		position: fixed;
		top: 0;
		left: 0;
		z-index: 9999;
		pointer-events: none;
		scale: 1.06;
		filter: drop-shadow(0 10px 18px rgb(0 0 0 / 0.35));
		transition: rotate 150ms ease-out;
	}

	:global(.tilt-ghost > *) {
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		margin: 0;
	}
</style>
