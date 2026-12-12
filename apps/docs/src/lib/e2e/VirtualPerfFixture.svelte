<script lang="ts">
	import {
		DndProvider,
		Draggable,
		Droppable,
		list,
		moveBetween,
		type Offscreen
	} from '@unidnd/svelte'
	import { onMount } from 'svelte'
	import { VList, type VListHandle } from 'virtua/svelte'

	const params = new URLSearchParams(location.search)
	const count = Number(params.get('count') ?? 10_000)
	const mode = params.get('offscreen')
	const offscreen: Offscreen = mode === 'scroll' || mode === 'clip' ? mode : 'auto'

	let columns = $state<Record<string, { id: string; height: number }[]>>({
		a: [{ id: 'x', height: 50 }],
		b: Array.from({ length: count }, (_, i) => ({
			id: `b${i + 1}`,
			height: 40 + ((i * 37) % 60)
		}))
	})
	let handle = $state<VListHandle>()
	let dragged = $state<string | null>(null)
	const keepMounted = $derived.by(() => {
		const index =
			dragged === null ? -1 : (columns.b?.findIndex((card) => card.id === dragged) ?? -1)
		return index === -1 ? [] : [index]
	})
	const last = $derived(columns.b?.at(-1)?.id ?? '')

	onMount(() => {
		document.body.dataset.hydrated = 'true'
	})
</script>

<p data-testid="last">{last}</p>
<DndProvider
	ondragstart={({ operation }) => (dragged = operation.item.id)}
	ondragend={() => (dragged = null)}
>
	<div class="flex gap-8">
		<Droppable
			id="a"
			strategy={list()}
			class="flex w-72 flex-col gap-2 rounded-xl border-2 border-border p-4"
			style="height:480px"
			ondrop={({ item, to }) =>
				(columns = moveBetween(columns, {
					id: item.id,
					to: 'a',
					index: to.place.index
				}))}
		>
			{#each columns.a ?? [] as card, index (card.id)}
				<Draggable class="unidnd-item" id={card.id} {index} style="height:50px">
					{card.id}
				</Draggable>
			{/each}
		</Droppable>
		<Droppable
			id="b"
			strategy={list({ count: () => columns.b?.length ?? 0 })}
			{offscreen}
			placeAt={() => ({ index: Number.POSITIVE_INFINITY })}
			class="w-72 overflow-hidden rounded-xl border-2 border-border"
			style="height:480px"
			ondrop={({ item, to }) => {
				columns = moveBetween(columns, {
					id: item.id,
					to: 'b',
					index: to.place.index
				})
				if (handle) {
					const from = handle.findItemIndex(handle.getScrollOffset())
					handle.scrollToIndex(to.place.index, {
						align: 'start',
						smooth: Math.abs(from - to.place.index) < 100
					})
				}
			}}
		>
			<VList
				bind:this={handle}
				data={columns.b ?? []}
				getKey={(card) => card.id}
				{keepMounted}
				style="height: 100%; padding: 12px;"
				data-unidnd-scroll
			>
				{#snippet children(card, index)}
					<div style="padding-bottom: 8px">
						<Draggable
							class="unidnd-item"
							id={card.id}
							{index}
							style="height: {card.height}px"
						>
							{card.id}
						</Draggable>
					</div>
				{/snippet}
			</VList>
		</Droppable>
	</div>
</DndProvider>
