import '@unidnd/dom/base.css'
import '@unidnd/dom/theme.css'
import './style.css'
import {
	asDomContainer,
	DomDnd,
	DomItem,
	type ItemInfo,
	list,
	type ListTarget,
	moveBetween,
	type Strategy
} from '@unidnd/dom'

declare module '@unidnd/core' {
	interface StrategyTypes {
		'sorted-list': { target: ListTarget; result: ListTarget }
	}
}

/**
 * A list that sorts itself. An item goes to the place that its rank gives, wherever the pointer is.
 * Every zone of the list has the same target, so the placeholder shows the real place.
 */
function sortedList(rank: (data: ItemInfo['data']) => number): Strategy<ListTarget, ListTarget> {
	const base = list()
	return {
		kind: 'sorted-list',
		createSession(context) {
			const inner = base.createSession(context)
			const container = asDomContainer(context.container)
			const ranked = (): ListTarget => ({
				index: container
					.sortedItems()
					.filter((item) => item.id !== context.item.id)
					.filter((item) => rank(item.data) < rank(context.item.data)).length
			})
			return {
				origin: () => inner.origin(),
				zones: () => {
					const target = ranked()
					return inner.zones().map((zone) => Object.assign({}, zone, { target }))
				},
				equals: (a, b) => inner.equals(a, b),
				placement: (target) => inner.placement(target),
				displacement: (target) => inner.displacement(target),
				growth: (target) => inner.growth(target),
				navigate: (current) => current ?? ranked(),
				leavesContainer: (direction) => inner.leavesContainer?.(direction) ?? false,
				leave: () => inner.leave?.() ?? null,
				result: (target) => inner.result(target),
				dispose: () => {
					inner.dispose()
				}
			}
		}
	}
}

interface Task {
	id: string
	label: string
	priority: number
}

export function mount(root: HTMLElement): () => void {
	const dnd = new DomDnd()
	root.className = 'strategy-board'
	let columns: Record<string, Task[]> = {
		inbox: [
			{ id: 'a', label: 'Fix the login bug', priority: 1 },
			{ id: 'b', label: 'Update the logo', priority: 4 },
			{ id: 'c', label: 'Answer the support mail', priority: 3 },
			{ id: 'd', label: 'Plan the release', priority: 2 }
		],
		queue: [
			{ id: 'e', label: 'Deploy the API', priority: 1 },
			{ id: 'f', label: 'Write the docs', priority: 3 },
			{ id: 'g', label: 'Clean the backlog', priority: 5 }
		]
	}
	const titles: Record<string, string> = { inbox: 'Inbox', queue: 'Queue, sorted by priority' }

	const hosts = new Map<string, HTMLElement>()
	const containers = new Map<string, ReturnType<DomDnd['addContainer']>>()
	for (const [id, title] of Object.entries(titles)) {
		const column = document.createElement('div')
		column.className = 'strategy-column'
		const heading = document.createElement('div')
		heading.className = 'strategy-title'
		heading.textContent = title
		const cards = document.createElement('div')
		cards.className = 'strategy-cards'
		column.append(heading, cards)
		root.append(column)
		hosts.set(id, cards)
		const strategy = id === 'queue' ? sortedList((data) => Number(data?.priority)) : list()
		containers.set(id, dnd.addContainer({ id, element: cards, strategy }))
	}

	const items = new Map<string, DomItem>()
	const removers = new Map<string, () => void>()
	for (const [columnId, tasks] of Object.entries(columns)) {
		for (const [index, task] of tasks.entries()) {
			const slot = document.createElement('div')
			const content = document.createElement('div')
			content.className = 'unidnd-item strategy-card'
			const label = document.createElement('span')
			label.textContent = task.label
			const badge = document.createElement('b')
			badge.textContent = `P${task.priority}`
			content.append(label, badge)
			content.tabIndex = 0
			content.setAttribute('role', 'button')
			content.setAttribute('aria-roledescription', 'draggable')
			slot.append(content)
			hosts.get(columnId)?.append(slot)
			const item = new DomItem({
				id: task.id,
				element: slot,
				index,
				data: { priority: task.priority }
			})
			const container = containers.get(columnId)
			if (!container) continue
			items.set(task.id, item)
			removers.set(task.id, dnd.addItem(container, item))
		}
	}

	dnd.manager.events.on('drop', ({ item, target }) => {
		if (target.kind !== 'list' && target.kind !== 'sorted-list') return
		const { result } = target
		columns = moveBetween(columns, item.id, target.containerId, result.index)
		for (const [columnId, tasks] of Object.entries(columns)) {
			const container = containers.get(columnId)
			for (const [position, task] of tasks.entries()) {
				const entry = items.get(task.id)
				if (!entry || !container) continue
				if (entry.container !== container) {
					removers.get(task.id)?.()
					removers.set(task.id, dnd.addItem(container, entry))
				}
				entry.index = position
				hosts.get(columnId)?.append(entry.element)
			}
		}
	})

	return () => {
		dnd.destroy()
		root.replaceChildren()
	}
}
