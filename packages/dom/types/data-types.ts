import type { DragCheck, DragManager, DropEvent, ItemInfo } from '@unidnd/core'

import { DomContainer, DomItem, list } from '../src'

declare module '@unidnd/core' {
	interface DataTypes {
		item: { userId: string; urgent?: boolean }
		container: { title: string }
	}
}

export function itemData(item: ItemInfo): [string | undefined, boolean | undefined] {
	// @ts-expect-error `userId` is a string
	const wrong: number | undefined = item.data?.userId
	// @ts-expect-error the key is not in `DataTypes`
	const missing: unknown = item.data?.other
	return [item.data?.userId, wrong === missing ? undefined : item.data?.urgent]
}

export function eventData(event: DropEvent): (string | undefined)[] {
	// @ts-expect-error `title` is a string
	const wrong: number | undefined = event.to.data?.title
	return [event.item.data?.userId, event.from.data?.title, event.to.data?.title, String(wrong)]
}

export function ruleData(check: DragCheck): boolean {
	return check.item.data?.urgent === true && check.from.data?.title !== undefined
}

export function managerEvents(manager: DragManager): void {
	manager.events.on('drop', ({ item }) => {
		const id: string | undefined = item.data?.userId
		return id
	})
}

export function domOptions(element: HTMLElement): (string | undefined)[] {
	const item = new DomItem({ id: 'a', element, data: { userId: 'u1' } })
	// @ts-expect-error `userId` is a string
	const badItem = new DomItem({ id: 'b', element, data: { userId: 1 } })
	const container = new DomContainer({
		id: 'c',
		element,
		strategy: list(),
		data: { title: 'Todo' }
	})
	const badContainer = new DomContainer({
		id: 'd',
		element,
		strategy: list(),
		// @ts-expect-error `title` is a string
		data: { title: 1 }
	})
	return [item.data?.userId, container.data?.title, badItem.id, badContainer.id]
}
