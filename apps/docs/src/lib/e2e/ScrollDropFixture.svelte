<script lang="ts">
	import {
		autoScroll,
		DndProvider,
		Draggable,
		Droppable,
		fadePlaceholder,
		list,
		moveItem,
		slidePlaceholder
	} from '@unidnd/svelte'
	import { onMount } from 'svelte'

	const params = new URLSearchParams(location.search)
	const horizontal = params.get('axis') === 'x'
	const mode = params.get('mode') === 'slide' ? 'slide' : 'fade'
	const stopOnDrop = params.get('stop') === 'on'

	let items = $state(
		Array.from({ length: 200 }, (_, i) => ({
			id: String(i + 1),
			size: horizontal ? 60 + ((i * 29) % 80) : 50 + ((i * 37) % 51)
		}))
	)

	onMount(() => {
		document.body.dataset.hydrated = 'true'
	})
</script>

<DndProvider
	options={{
		visuals: { placeholder: mode === 'slide' ? slidePlaceholder() : fadePlaceholder() },
		plugins: [autoScroll({ stopOnDrop })]
	}}
>
	<Droppable
		id="scroll-list"
		offscreen="scroll"
		strategy={list({ direction: horizontal ? 'horizontal' : 'vertical' })}
		class="flex gap-4 overflow-auto rounded-xl border-2 border-border bg-background p-4 {horizontal
			? ''
			: 'flex-col'}"
		style={horizontal ? 'width:640px' : 'height:480px;width:320px'}
		ondrop={({ item, to }) => (items = moveItem(items, { id: item.id, index: to.place.index }))}
	>
		{#each items as item, index (item.id)}
			<Draggable
				class="unidnd-item"
				id={item.id}
				{index}
				style={horizontal ? `width: ${item.size}px` : `height: ${item.size}px`}
			>
				<span class="text-2xl">{item.id}</span>
			</Draggable>
		{/each}
	</Droppable>
</DndProvider>
