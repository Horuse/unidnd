<script lang="ts">
	import {
		delay,
		distance,
		DndProvider,
		Draggable,
		Droppable,
		keyboardSensor,
		list,
		moveItem,
		pointerSensor
	} from '@unidnd/svelte'

	let distanceValue = $state(5)
	let delayValue = $state(300)
	let tolerance = $state(8)
	let items = $state(
		Array.from({ length: 6 }, (_, i) => ({ id: String(i), label: `Item ${i + 1}` }))
	)

	const sensors = [
		pointerSensor({
			conditions: (event) =>
				event.pointerType === 'mouse'
					? [distance(distanceValue)]
					: [delay(delayValue, tolerance)]
		}),
		keyboardSensor()
	]
</script>

<div class="demo">
	<div class="settings">
		<label>
			<span>Mouse distance: <b>{distanceValue}px</b></span>
			<input type="range" min="1" max="50" bind:value={distanceValue} />
			<small>A mouse drag starts after the pointer moves this far.</small>
		</label>
		<label>
			<span>Touch delay: <b>{delayValue}ms</b></span>
			<input type="range" min="0" max="1000" step="50" bind:value={delayValue} />
			<small>A touch drag starts after the finger stays this long.</small>
		</label>
		<label>
			<span>Touch tolerance: <b>{tolerance}px</b></span>
			<input type="range" min="0" max="30" bind:value={tolerance} />
			<small>The finger can move this far during the delay.</small>
		</label>
	</div>

	<p class="hint">
		The distance changes a mouse drag. The delay and the tolerance change only a touch drag, so
		you feel them on a touch screen. Tab to focus, Enter or Space to pick up, arrow keys to
		move, Enter to drop.
	</p>

	<DndProvider options={{ sensors }}>
		<Droppable
			id="sensors-list"
			strategy={list()}
			class="sensors-list"
			ondrop={({ item, to }) =>
				(items = moveItem(items, { id: item.id, index: to.place.index }))}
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

	.settings {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.75rem;
		border: 1px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		font-size: 0.875rem;
		font-weight: 500;
	}

	small,
	.hint {
		font-size: 0.75rem;
		font-weight: 400;
		opacity: 0.6;
	}

	.hint {
		margin: 0;
	}

	:global(.sensors-list) {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.75rem;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
	}
</style>
