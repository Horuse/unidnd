<script lang="ts" generics="TPlace">
	import type { DragCheck, Strategy } from '@unidnd/core'
	import type { DomContainerOptions } from '@unidnd/dom'
	import { onDestroy, untrack } from 'svelte'

	import { getDnd, setContainer, setDragBlock } from './context'
	import type { DroppableProps } from './types'

	let {
		id,
		strategy,
		accepts,
		canDrag,
		canDrop,
		placeAt,
		disabled = false,
		data,
		collision,
		offscreen,
		ondrop,
		children,
		...rest
	}: DroppableProps<TPlace> = $props()

	const dnd = getDnd()
	const container = untrack(() =>
		dnd.addContainer({
			id,
			strategy: strategy as Strategy,
			accepts,
			canDrag,
			canDrop: canDrop as DomContainerOptions['canDrop'],
			placeAt: placeAt as DomContainerOptions['placeAt'],
			disabled,
			data,
			collision,
			offscreen
		})
	)
	setContainer(container)
	setDragBlock((item) => {
		if (disabled) return true
		if (typeof canDrag !== 'function') return canDrag === false
		// The kinds of custom strategies are open, so the check needs a cast.
		// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
		const check = {
			item,
			from: { kind: strategy.kind, containerId: id, place: null, data }
		} as DragCheck
		return canDrag(check) === false
	})

	$effect(() => {
		container.options = {
			strategy: strategy as Strategy,
			accepts,
			canDrag,
			canDrop: canDrop as DomContainerOptions['canDrop'],
			placeAt: placeAt as DomContainerOptions['placeAt'],
			disabled,
			data,
			collision,
			offscreen
		}
	})

	$effect(() =>
		dnd.manager.events.on('drop', (e) => {
			if (e.to.containerId !== id) return
			ondrop?.({ item: e.item, from: e.from, to: { ...e.to, place: e.to.place as TPlace } })
		})
	)

	onDestroy(() => {
		dnd.removeContainer(container)
	})

	const attach = (element: HTMLDivElement) => {
		container.element = element
	}
</script>

<div {...rest} data-unidnd-container={id} {@attach attach}>
	{@render children?.()}
</div>
