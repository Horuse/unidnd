import type { DomContainer, DomDnd } from '@unidnd/dom'
import { getContext, setContext } from 'svelte'

const DND = Symbol('unidnd')
const CONTAINER = Symbol('unidnd-container')

export function setDnd(dnd: DomDnd): void {
	setContext(DND, dnd)
}

export function getDnd(): DomDnd {
	const dnd = getContext<DomDnd | undefined>(DND)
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
