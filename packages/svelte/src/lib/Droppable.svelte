<script lang="ts" generics="TTarget, TResult">
	import type { Strategy } from '@unidnd/core'
	import type { DomContainerOptions } from '@unidnd/dom'
	import { onDestroy, untrack } from 'svelte'

	import { getDnd, setContainer, setContainerDisabled } from './context'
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
		ondrop,
		children,
		...rest
	}: DroppableProps<TTarget, TResult> = $props()

	const dnd = getDnd()
	const container = untrack(() =>
		dnd.addContainer({
			id,
			strategy: strategy as Strategy,
			accepts,
			canDrag,
			canDrop: canDrop as DomContainerOptions['canDrop'],
			placeAt,
			disabled,
			data,
			collision
		})
	)
	setContainer(container)
	setContainerDisabled(() => disabled)

	$effect(() => {
		container.currentStrategy = strategy as Strategy
		container.acceptRule = accepts
		container.dragRule = canDrag
		container.dropRule = canDrop as DomContainerOptions['canDrop']
		container.placeRule = placeAt
		container.isDisabled = disabled
		container.data = data
		container.collisionAlgorithm = collision
	})

	$effect(() =>
		dnd.manager.events.on('drop', (e) => {
			if (e.target.containerId !== id) return
			ondrop?.({ item: e.item, result: e.target.result as TResult, source: e.source })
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
