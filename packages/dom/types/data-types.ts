import type { DragCheck, DropEvent, ItemInfo } from '@unidnd/core'
import { DragManager } from '@unidnd/core'

import { DomContainer, DomItem, freeGrid, list } from '../src'

declare module '@unidnd/core' {
	interface DataTypes {
		item: { userId: string; urgent?: boolean }
		container: { title: string }
	}
}

export function itemData(item: ItemInfo): void {
	const id: string | undefined = item.data?.userId
	const urgent: boolean | undefined = item.data?.urgent
	// @ts-expect-error `userId` is a string
	const wrong: number | undefined = item.data?.userId
	// @ts-expect-error the key is not in `DataTypes`
	const missing: unknown = item.data?.other
	void [id, urgent, wrong, missing]
}

export function eventData(event: DropEvent): void {
	const userId: string | undefined = event.item.data?.userId
	const from: string | undefined = event.from.data?.title
	const to: string | undefined = event.to.data?.title
	// @ts-expect-error `title` is a string
	const wrong: number | undefined = event.to.data?.title
	void [userId, from, to, wrong]
}

export function ruleData(check: DragCheck): boolean {
	const urgent: boolean | undefined = check.item.data?.urgent
	const title: string | undefined = check.from.data?.title
	return urgent === true && title !== undefined
}

export function managerEvents(manager: DragManager): void {
	manager.events.on('drop', ({ item }) => {
		const id: string | undefined = item.data?.userId
		void id
	})
}

export function domOptions(element: HTMLElement): void {
	const item = new DomItem({ id: 'a', element, data: { userId: 'u1' } })
	const id: string | undefined = item.data?.userId
	// @ts-expect-error `userId` is a string
	new DomItem({ id: 'b', element, data: { userId: 1 } })
	const container = new DomContainer({
		id: 'c',
		element,
		strategy: list(),
		data: { title: 'Todo' }
	})
	const title: string | undefined = container.data?.title
	// @ts-expect-error `title` is a string
	new DomContainer({ id: 'd', element, strategy: list(), data: { title: 1 } })
	void [id, title]
}

export function freeGridSize(): void {
	freeGrid({
		columns: 4,
		items: () => [],
		sizeOf: (_id, data) => {
			const userId: string | undefined = data?.userId
			return { w: userId === undefined ? 1 : 2, h: 1 }
		}
	})
}
