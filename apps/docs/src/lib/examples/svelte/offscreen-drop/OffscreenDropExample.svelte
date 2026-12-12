<script lang="ts">
	import {
		DndProvider,
		Draggable,
		Droppable,
		list,
		moveBetween,
		type Offscreen
	} from '@unidnd/svelte'

	const modes = ['auto', 'scroll', 'clip'] as const

	let mode = $state<(typeof modes)[number]>('auto')
	let columns = $state<Record<string, { id: string }[]>>({
		inbox: [{ id: 'New task' }],
		backlog: Array.from({ length: 100 }, (_, i) => ({ id: `Task ${i + 1}` }))
	})
	const titles: Record<string, string> = { inbox: 'Inbox', backlog: 'Backlog (100 tasks)' }
	const offscreen = $derived<Offscreen>(mode)
</script>

<div class="flex flex-col gap-4">
	<fieldset class="flex flex-wrap items-center gap-4">
		<legend class="mb-2 text-sm text-muted-foreground">
			Drop the task on the backlog. It goes to the end, far below the visible part.
		</legend>
		{#each modes as value (value)}
			<label class="flex items-center gap-2">
				<input type="radio" name="offscreen" {value} bind:group={mode} />
				<code>{value}</code>
			</label>
		{/each}
	</fieldset>

	<DndProvider>
		<div class="flex gap-6">
			{#each Object.keys(columns) as columnId (columnId)}
				<div class="flex w-64 flex-col gap-2">
					<h3 class="font-medium">{titles[columnId]}</h3>
					<Droppable
						id={columnId}
						strategy={list()}
						{offscreen}
						placeAt={columnId === 'backlog'
							? () => ({ index: Number.POSITIVE_INFINITY })
							: undefined}
						class="flex h-96 flex-col gap-2 overflow-auto rounded-xl border-2 border-border p-3"
						ondrop={({ item, to }) =>
							(columns = moveBetween(columns, {
								id: item.id,
								to: columnId,
								index: to.place.index
							}))}
					>
						{#each columns[columnId] ?? [] as card, index (card.id)}
							<Draggable
								id={card.id}
								{index}
								class="unidnd-item h-12 shrink-0"
								style="padding: 0"
							>
								<span class="flex h-full w-full items-center justify-center"
									>{card.id}</span
								>
							</Draggable>
						{/each}
					</Droppable>
				</div>
			{/each}
		</div>
	</DndProvider>
</div>
