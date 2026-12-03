<script lang="ts">
	import { DndProvider, Draggable, Droppable, freeGrid, list, moveItem } from '@unidnd/svelte'

	import Controls from './Controls.svelte'
	import LibraryItem from './LibraryItem.svelte'
	import WidgetCard from './WidgetCard.svelte'
	import { initialLibrary, initialWidgets, type Widget } from './widgets'

	let widgets = $state<Widget[]>(initialWidgets.map((w) => ({ ...w })))
	let library = $state<Widget[]>(initialLibrary.map((w) => ({ ...w })))

	let collision = $state<'push' | 'swap' | 'none'>('push')
	let reflow = $state<'live' | 'settle' | 'drop'>('settle')
	let compact = $state(true)
	let editing = $state(false)
	let dragging = $state(false)
	let overId = $state<string | null>(null)

	const strategy = $derived(
		freeGrid({
			columns: 4,
			items: () => widgets,
			sizeOf: (id) => library.find((w) => w.id === id) ?? { w: 1, h: 1 },
			collision,
			reflow,
			compact
		})
	)

	const jiggling = $derived(editing || dragging)

	function dropOnGrid(id: string, cell: { col: number; row: number }) {
		const incoming = library.find((w) => w.id === id)
		widgets = strategy.apply(widgets, id, cell, incoming)
		if (incoming && widgets.some((w) => w.id === id)) {
			library = library.filter((w) => w.id !== id)
		}
	}

	function dropOnLibrary(id: string, index: number) {
		const fromGrid = widgets.find((w) => w.id === id)
		if (fromGrid) {
			widgets = strategy.remove(widgets, id)
			library = library.toSpliced(index, 0, fromGrid)
			return
		}
		library = moveItem(library, id, index)
	}

	function removeWidget(id: string) {
		const widget = widgets.find((w) => w.id === id)
		if (!widget) return
		widgets = strategy.remove(widgets, id)
		library = [...library, widget]
	}

	const overGrid = (id: string) =>
		overId ? overId === 'widgets' : widgets.some((w) => w.id === id)
</script>

<Controls bind:editing bind:collision bind:reflow bind:compact />

{#snippet ghost({ item }: { item: { id: string } })}
	{@const widget = widgets.find((w) => w.id === item.id) ?? library.find((w) => w.id === item.id)}
	<div class="widget-ghost">
		{#if widget}
			{#if overGrid(item.id)}
				<WidgetCard {widget} ghost />
			{:else}
				<LibraryItem {widget} ghost />
			{/if}
		{/if}
	</div>
{/snippet}

<DndProvider
	{ghost}
	ondragstart={() => (dragging = true)}
	ondragover={(e) => (overId = e.over?.containerId ?? null)}
	ondragend={() => {
		dragging = false
		overId = null
	}}
>
	<div class="layout">
		<Droppable
			id="widgets"
			{strategy}
			class="widgets-board"
			ondrop={({ item, result }) => dropOnGrid(item.id, result)}
		>
			{#each widgets as widget, index (widget.id)}
				<Draggable
					id={widget.id}
					{index}
					style="height: 100%"
					slotStyle="grid-column: {widget.col +
						1} / span {widget.w}; grid-row: {widget.row + 1} / span {widget.h}"
				>
					<WidgetCard
						{widget}
						{editing}
						jiggle={jiggling}
						delay={(index % 4) * -0.07}
						onremove={() => removeWidget(widget.id)}
					/>
				</Draggable>
			{/each}
		</Droppable>

		<div class="library">
			<h3 class="library-title">Widget library</h3>
			<Droppable
				id="library"
				strategy={list()}
				class="widgets-library"
				ondrop={({ item, result }) => dropOnLibrary(item.id, result.index)}
			>
				{#each library as widget, index (widget.id)}
					<Draggable id={widget.id} {index}>
						<LibraryItem {widget} />
					</Draggable>
				{/each}
			</Droppable>
		</div>
	</div>
</DndProvider>

<style>
	.widget-ghost {
		display: contents;
	}
	:global(.unidnd-ghost[data-status='dragging']:has(.widget-ghost)) {
		scale: 1.08;
	}
	.layout {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 1rem;
	}

	:global(.widgets-board) {
		box-sizing: border-box;
		display: grid;
		grid-auto-rows: 80px;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.75rem;
		width: 100%;
		max-width: 28rem;
		padding: 1rem;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 1.5rem;
	}

	.library {
		flex-shrink: 0;
		width: 14rem;
	}

	.library-title {
		margin: 0 0 0.5rem;
		font-size: 0.875rem;
		font-weight: 600;
		opacity: 0.7;
	}

	:global(.widgets-library) {
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		min-height: 6rem;
		padding: 0.75rem;
		border: 2px solid color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 1rem;
	}

	:global(.unidnd-placeholder[data-container='widgets']),
	:global(.unidnd-placeholder[data-container='library']) {
		border: 2px dashed color-mix(in oklab, currentColor 20%, transparent);
		border-radius: 22px;
		background: rgba(255, 255, 255, 0.08);
	}
</style>
