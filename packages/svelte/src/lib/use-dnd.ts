import type {
	DragOperation,
	ItemInfo,
	OperationStatus,
	Over,
	Placement,
	Point,
	Size
} from '@unidnd/core'
import type { DomDnd } from '@unidnd/dom'

import { getDnd } from './context'
import type { Reactive } from './reactive'
import { reactive } from './reactive'

export interface DndState {
	readonly operation: Reactive<DragOperation | null>
	readonly status: Reactive<OperationStatus | null>
	/** The item that the user drags. */
	readonly item: Reactive<ItemInfo | null>
	/** The container and the strategy target that the drag is over. */
	readonly over: Reactive<Over | null>
	readonly position: Reactive<Point | null>
	readonly size: Reactive<Size | null>
	readonly placement: Reactive<Placement | null>
}

/** Reactive state of the current drag, for components inside `<DndProvider>`. */
export function useDnd(): DndState {
	return useDndOf(getDnd())
}

/** Same as `useDnd`, for a known `DomDnd`. */
export function useDndOf(dnd: DomDnd): DndState {
	const { manager } = dnd
	return {
		operation: reactive(() => manager.operation.value),
		status: reactive(() => manager.operation.value?.status.value ?? null),
		item: reactive(() => manager.operation.value?.item ?? null),
		over: reactive(() => manager.operation.value?.over.value ?? null),
		position: reactive(() => manager.operation.value?.position.value ?? null),
		size: reactive(() => manager.operation.value?.size.value ?? null),
		placement: reactive(() => manager.operation.value?.placement.value ?? null)
	}
}
