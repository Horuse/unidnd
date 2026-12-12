<script lang="ts">
	import { DndProvider, Draggable, Droppable, list, moveItem } from '@unidnd/svelte'
	import { VList, type VListHandle } from 'virtua/svelte'

	let items = $state(
		Array.from({ length: 5000 }, (_, i) => ({
			id: String(i + 1),
			height: 40 + ((i * 37) % 60)
		}))
	)
	let handle = $state<VListHandle>()
	let dragged = $state<number | null>(null)
	const keepMounted = $derived(dragged === null ? [] : [dragged])
</script>

<DndProvider
	ondragstart={({ operation }) => (dragged = items.findIndex((i) => i.id === operation.item.id))}
	ondragend={() => (dragged = null)}
>
	<Droppable
		id="virtual-list"
		strategy={list({ count: () => items.length })}
		class="virtual-list"
		ondrop={({ item, to }) => {
			items = moveItem(items, { id: item.id, index: to.place.index })
			if (handle) {
				const from = handle.findItemIndex(handle.getScrollOffset())
				handle.scrollToIndex(to.place.index, {
					align: 'end',
					smooth: Math.abs(from - to.place.index) < 100
				})
			}
		}}
	>
		<VList
			bind:this={handle}
			data={items}
			getKey={(item) => item.id}
			{keepMounted}
			style="height: 100%; padding: 12px;"
			data-unidnd-scroll
		>
			{#snippet children(item, index)}
				<div class="gap">
					<Draggable
						class="unidnd-item"
						id={item.id}
						{index}
						style="height: {item.height}px"
					>
						{item.id}
					</Draggable>
				</div>
			{/snippet}
		</VList>
	</Droppable>
</DndProvider>

<style>
	:global(.virtual-list) {
		box-sizing: border-box;
		height: 32rem;
		max-width: 36rem;
		overflow: hidden;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 0.75rem;
	}

	.gap {
		padding-bottom: 0.75rem;
	}
</style>
