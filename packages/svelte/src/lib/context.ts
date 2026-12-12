import type { ItemInfo } from '@unidnd/core'
import type { DomContainer, DomDnd } from '@unidnd/dom'
import { getContext, setContext } from 'svelte'

const DND = Symbol('unidnd')
const CONTAINER = Symbol('unidnd-container')
const DISABLED = Symbol('unidnd-disabled')

export function setDnd(dnd: DomDnd): void {
	setContext(DND, dnd)
}

/** Returns the `DomDnd` of the closest `<DndProvider>`, or `undefined` outside of one. */
export function tryGetDnd(): DomDnd | undefined {
	return getContext<DomDnd | undefined>(DND)
}

export function getDnd(): DomDnd {
	const dnd = tryGetDnd()
	if (!dnd) throw new Error('[unidnd] Put this component inside <DndProvider>.')
	return dnd
}

export function setContainer(container: DomContainer): void {
	setContext(CONTAINER, container)
}

export function getContainer(): DomContainer {
	const container = getContext<DomContainer | undefined>(CONTAINER)
	if (!container) throw new Error('[unidnd] Put <Draggable> inside <Droppable>.')
	return container
}

/** Tells if the container does not let a user drag the item. Reads reactive props. */
export type DragBlock = (item: ItemInfo) => boolean

export function setDragBlock(read: DragBlock): void {
	setContext(DISABLED, read)
}

export function getDragBlock(): DragBlock {
	return getContext<DragBlock>(DISABLED)
}
