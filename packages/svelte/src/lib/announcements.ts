import type { DropEvent, ItemInfo } from '@unidnd/core'

/** Texts that screen readers read during a drag. Each function returns the text to read. */
export interface Announcements {
	onDragStart?: (event: { item: ItemInfo; containerId: string }) => string
	onDragOver?: (event: { item: ItemInfo; containerId: string; place: unknown }) => string
	onDrop?: (event: DropEvent) => string
	onCancel?: (event: { item: ItemInfo }) => string
}

/** Counts from 1, as a person does. The strategies count from 0. */
function position(target: unknown): string {
	if (typeof target !== 'object' || target === null) return ''
	if ('index' in target && typeof target.index === 'number')
		return ` at position ${target.index + 1}`
	if (
		'col' in target &&
		'row' in target &&
		typeof target.col === 'number' &&
		typeof target.row === 'number'
	)
		return ` at column ${target.col + 1}, row ${target.row + 1}`
	return ''
}

export const defaultAnnouncements: Required<Announcements> = {
	onDragStart: ({ item }) => `Started dragging item ${item.id}.`,
	onDragOver: ({ item, containerId, place }) =>
		`Item ${item.id} is over ${containerId}${position(place)}.`,
	onDrop: ({ item, to }) =>
		`Dropped item ${item.id} into ${to.containerId}${position(to.place)}.`,
	onCancel: ({ item }) => `Dragging ${item.id} was cancelled.`
}
