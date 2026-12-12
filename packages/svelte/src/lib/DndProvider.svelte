<script lang="ts">
	import type { DndEvents, DropEvent, ItemInfo } from '@unidnd/core'
	import { DomDnd, type DomDndOptions } from '@unidnd/dom'
	import { flushSync, onDestroy, type Snippet, tick, untrack } from 'svelte'

	import { type Announcements, defaultAnnouncements } from './announcements'
	import { setDnd } from './context'
	import { useDndOf } from './use-dnd'

	interface Props {
		/** Options for `DomDnd`. Read once, when the provider mounts. */
		options?: DomDndOptions
		/**
		 * The `DomDnd` of the provider. Pass your own to control it, for example to call
		 * `animateLayout`. The provider does not destroy your own and does not read `options`. Use
		 * `bind:dnd` to receive the one that the provider creates.
		 */
		dnd?: DomDnd
		/** Texts for screen readers. Missing functions use the default text. */
		announcements?: Announcements
		/** Draws the ghost. Without it, the provider shows a copy of the item. */
		ghost?: Snippet<[{ item: ItemInfo }]>
		/** Runs when a drag starts. */
		ondragstart?: (event: DndEvents['dragstart']) => void
		/** Runs when the item is released over a target. The ghost flies after this event. */
		onbeforedrop?: (event: DndEvents['beforedrop']) => void
		/** Runs when a drag is cancelled. The ghost flies back after this event. */
		onbeforecancel?: (event: DndEvents['beforecancel']) => void
		/** Runs when a cancelled drag is over, after the ghost has flown back. */
		oncancel?: (event: DndEvents['cancel']) => void
		/** Runs when the dragged item moves over a drop target. */
		ondragover?: (event: DndEvents['dragover']) => void
		/** Runs when an item drops, for any container. It runs after the ghost lands. */
		ondrop?: (event: DropEvent) => void
		/** Runs when a drag ends, after a drop or a cancel. */
		ondragend?: (event: DndEvents['dragend']) => void
		children: Snippet
	}

	let {
		options = {},
		dnd: provided = $bindable(),
		announcements,
		ghost,
		ondragstart,
		ondragover,
		onbeforedrop,
		onbeforecancel,
		oncancel,
		ondrop,
		ondragend,
		children
	}: Props = $props()

	const owned = untrack(() => provided === undefined)
	const dnd = untrack(
		() =>
			provided ??
			new DomDnd({
				...options,
				visuals: { ...options.visuals, ...(ghost ? { ghost: false as const } : {}) },
				afterDrop: options.afterDrop ?? (() => tick()),
				flush: options.flush ?? (() => flushSync())
			})
	)
	if (!owned) {
		if (untrack(() => ghost)) dnd.visuals.ghost = false
		if (dnd.flush === undefined) dnd.flush = () => flushSync()
		if (dnd.afterDrop === undefined) dnd.afterDrop = () => tick()
	}
	if (owned) provided = dnd
	setDnd(dnd)

	let announcement = $state('')
	const texts = $derived({ ...defaultAnnouncements, ...announcements })

	$effect(() =>
		dnd.manager.events.on('dragstart', (e) => {
			announcement = texts.ondragstart({
				item: e.operation.item,
				containerId: e.operation.originContainerId
			})
		})
	)
	$effect(() =>
		dnd.manager.events.on('dragover', (e) => {
			if (!e.over) return
			announcement = texts.ondragover({
				item: e.operation.item,
				containerId: e.over.containerId,
				place: e.over.place
			})
		})
	)
	$effect(() =>
		dnd.manager.events.on('drop', (e) => {
			announcement = texts.ondrop(e)
		})
	)
	$effect(() =>
		dnd.manager.events.on('cancel', (e) => {
			announcement = texts.oncancel({ item: e.operation.item })
		})
	)

	$effect(() => dnd.manager.events.on('dragstart', (e) => ondragstart?.(e)))
	$effect(() => dnd.manager.events.on('dragover', (e) => ondragover?.(e)))
	$effect(() => dnd.manager.events.on('beforedrop', (e) => onbeforedrop?.(e)))
	$effect(() => dnd.manager.events.on('beforecancel', (e) => onbeforecancel?.(e)))
	$effect(() => dnd.manager.events.on('cancel', (e) => oncancel?.(e)))
	$effect(() => dnd.manager.events.on('drop', (e) => ondrop?.(e)))
	$effect(() => dnd.manager.events.on('dragend', (e) => ondragend?.(e)))

	onDestroy(() => {
		if (owned) dnd.destroy()
	})

	const dndState = useDndOf(dnd)
</script>

{@render children()}

<div aria-live="assertive" aria-atomic="true" class="unidnd-sr-only">{announcement}</div>

{#if ghost && dndState.operation.current && dndState.position.current && dndState.size.current}
	{@const p = dndState.position.current}
	{@const s = dndState.size.current}
	{@const resize = dnd.animation.ghostResize}
	{@const lift = dnd.animation.ghostLift}
	<div
		class="unidnd-ghost"
		aria-hidden="true"
		data-status={dndState.status.current}
		style:translate="{p.x}px {p.y}px"
		style:width="{s.width}px"
		style:height="{s.height}px"
		style:--unidnd-resize="{resize.duration}ms {resize.easing}"
		style:--unidnd-lift="{lift.duration}ms {lift.easing}"
		{@attach (node) => {
			document.body.append(node)
			return () => node.remove()
		}}
	>
		{@render ghost({ item: dndState.operation.current.item })}
	</div>
{/if}

<style>
	.unidnd-sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	.unidnd-ghost {
		position: fixed;
		top: 0;
		left: 0;
		z-index: 9999;
		pointer-events: none;
		box-sizing: border-box;
	}

	@starting-style {
		.unidnd-ghost {
			scale: 1;
		}
	}
</style>
