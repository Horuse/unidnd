<script lang="ts">
	import {
		autoScroll,
		DndProvider,
		Draggable,
		Droppable,
		fadePlaceholder,
		list,
		moveBetween
	} from '@unidnd/svelte'
	import { onMount } from 'svelte'

	const params = new URLSearchParams(location.search)
	const mode = params.get('offscreen')
	const limit = params.get('limit')
	const offscreen = {
		mode: mode === 'scroll' || mode === 'clip' ? mode : 'auto',
		...(limit ? { limit: Number(limit) } : {})
	} as const

	let columns = $state<Record<string, { id: string }[]>>({
		a: [{ id: 'x' }],
		b: Array.from({ length: 100 }, (_, i) => ({ id: `b${i + 1}` }))
	})

	onMount(() => {
		document.body.dataset.hydrated = 'true'
	})
</script>

<DndProvider options={{ visuals: { placeholder: fadePlaceholder() }, plugins: [autoScroll()] }}>
	<div class="flex gap-8">
		{#each Object.keys(columns) as columnId (columnId)}
			<Droppable
				id={columnId}
				strategy={list()}
				{offscreen}
				placeAt={columnId === 'b' ? () => ({ index: Number.POSITIVE_INFINITY }) : undefined}
				class="flex w-72 flex-col gap-2 overflow-auto rounded-xl border-2 border-border p-4"
				style="height:480px"
				ondrop={({ item, to }) =>
					(columns = moveBetween(columns, {
						id: item.id,
						to: columnId,
						index: to.place.index
					}))}
			>
				{#each columns[columnId] ?? [] as card, index (card.id)}
					<Draggable class="unidnd-item" id={card.id} {index} style="height:50px">
						<span>{card.id}</span>
					</Draggable>
				{/each}
			</Droppable>
		{/each}
	</div>
</DndProvider>
