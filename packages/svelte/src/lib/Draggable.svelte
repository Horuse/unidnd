<script lang="ts">
	import { DomItem } from '@unidnd/dom'
	import { type Snippet, untrack } from 'svelte'
	import type { HTMLAttributes } from 'svelte/elements'

	import { getContainer, getContainerDisabled, getDnd } from './context'

	interface Props extends HTMLAttributes<HTMLDivElement> {
		/** The unique id of the item. */
		id: string
		/** Place of the item in its container list. */
		index?: number
		/** The type of the item. Containers use it to accept or reject the item. */
		type?: string
		/** The data that the item carries. */
		data?: Record<string, unknown>
		/** Turns the item off. A user cannot drag it. */
		disabled?: boolean
		/** Class of the layout element (the grid or flex item). */
		slotClass?: string
		/** Style of the layout element, for example `grid-column: span 2`. */
		slotStyle?: string
		children: Snippet
	}

	let {
		id,
		index = 0,
		type,
		data,
		disabled = false,
		slotClass = '',
		slotStyle = '',
		class: className = '',
		children,
		...rest
	}: Props = $props()

	const dnd = getDnd()
	const container = getContainer()
	const containerDisabled = getContainerDisabled()
	const off = $derived(disabled || containerDisabled())
	let item: DomItem | null = null

	$effect(() => {
		if (!item) return
		item.index = index
		item.type = type
		item.data = data
		item.isDisabled = disabled
	})

	const attach = (content: HTMLDivElement) =>
		untrack(() => {
			const element = content.parentElement
			if (!element) return
			const created = new DomItem({ id, element, content, index, type, data, disabled })
			item = created
			const remove = dnd.addItem(container, created)
			return () => {
				remove()
				if (item === created) item = null
			}
		})
</script>

<div class="unidnd-slot {slotClass}" style={slotStyle} data-unidnd-slot>
	<div
		role="button"
		tabindex={off ? -1 : 0}
		aria-roledescription="draggable"
		aria-disabled={off}
		{...rest}
		class={className}
		data-unidnd-item={id}
		{@attach attach}
	>
		{@render children()}
	</div>
</div>
