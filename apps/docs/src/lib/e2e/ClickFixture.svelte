<script lang="ts">
	import { DndProvider, Draggable, Droppable, list, moveBetween } from '@unidnd/svelte'
	import { onMount } from 'svelte'

	let columns = $state<Record<string, { id: string }[]>>({
		a: [{ id: '1' }, { id: '2' }, { id: '3' }],
		b: [{ id: '4' }, { id: '5' }]
	})
	let clicks = $state(0)

	onMount(() => {
		document.body.dataset.hydrated = 'true'
	})
</script>

<p data-testid="clicks">{clicks}</p>
<DndProvider>
	<div class="flex gap-8">
		{#each Object.keys(columns) as id (id)}
			<Droppable
				{id}
				strategy={list()}
				class="flex h-80 w-64 flex-col gap-2 rounded-xl border-2 border-border p-4"
				ondrop={({ item, to }) =>
					(columns = moveBetween(columns, {
						id: item.id,
						to: id,
						index: to.place.index
					}))}
			>
				{#each columns[id] ?? [] as card, index (card.id)}
					<Draggable class="unidnd-item" id={card.id} {index} onclick={() => clicks++}>
						{card.id}
					</Draggable>
				{/each}
			</Droppable>
		{/each}
	</div>
</DndProvider>
