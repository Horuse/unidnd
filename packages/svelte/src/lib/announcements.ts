import type { DropEvent, ItemInfo } from '@unidnd/core'

/** Texts that screen readers read during a drag. Each function returns the text to read. */
export interface Announcements {
	ondragstart?: (event: { item: ItemInfo; containerId: string }) => string
	ondragover?: (event: { item: ItemInfo; containerId: string; place: unknown }) => string
	ondrop?: (event: DropEvent) => string
	oncancel?: (event: { item: ItemInfo }) => string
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
	ondragstart: ({ item }) => `Started dragging item ${item.id}.`,
	ondragover: ({ item, containerId, place }) =>
		`Item ${item.id} is over ${containerId}${position(place)}.`,
	ondrop: ({ item, to }) =>
		`Dropped item ${item.id} into ${to.containerId}${position(to.place)}.`,
	oncancel: ({ item }) => `Dragging ${item.id} was cancelled.`
}
