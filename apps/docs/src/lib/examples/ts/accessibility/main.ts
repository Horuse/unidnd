import '@unidnd/dom/base.css'
import '@unidnd/dom/theme.css'
import './style.css'
import {
	type CollisionAlgorithm,
	type DomContainer,
	DomDnd,
	DomItem,
	list,
	moveBetween
} from '@unidnd/dom'

function createSlot(label: string): HTMLElement {
	const slot = document.createElement('div')
	const content = document.createElement('div')
	content.className = 'unidnd-item'
	content.textContent = label
	content.tabIndex = 0
	content.setAttribute('role', 'button')
	content.setAttribute('aria-roledescription', 'draggable')
	slot.append(content)
	return slot
}

interface Card {
	id: string
	label: string
}

interface Board {
	columns: Record<string, Card[]>
	place: () => void
	move: (id: string, to: string, index: number) => void
	element: (id: string) => HTMLElement | undefined
}

function createBoard(
	dnd: DomDnd,
	host: HTMLElement,
	titles: Record<string, string>,
	columns: Record<string, Card[]>,
	options: { prefix: string; collisions?: Record<string, CollisionAlgorithm> }
): Board {
	const board = { columns }
	const hosts = new Map<string, HTMLElement>()
	const containers = new Map<string, DomContainer>()
	for (const [id, title] of Object.entries(titles)) {
		const column = document.createElement('div')
		column.className = `${options.prefix}-column`
		const heading = document.createElement('div')
		heading.className = `${options.prefix}-title`
		heading.textContent = title
		const cards = document.createElement('div')
		cards.className = `${options.prefix}-cards`
		column.append(heading, cards)
		host.append(column)
		hosts.set(id, cards)
		containers.set(
			id,
			dnd.addContainer({
				id,
				element: cards,
				strategy: list(),
				collision: options.collisions?.[id]
			})
		)
	}

	const items = new Map<string, DomItem>()
	const removers = new Map<string, () => void>()
	for (const [columnId, cards] of Object.entries(board.columns)) {
		for (const [index, card] of cards.entries()) {
			const slot = createSlot(card.label)
			hosts.get(columnId)?.append(slot)
			const item = new DomItem({ id: card.id, element: slot, index })
			const container = containers.get(columnId)
			if (!container) continue
			items.set(card.id, item)
			removers.set(card.id, dnd.addItem(container, item))
		}
	}

	const place = () => {
		for (const [columnId, cards] of Object.entries(board.columns)) {
			const container = containers.get(columnId)
			for (const [position, card] of cards.entries()) {
				const item = items.get(card.id)
				if (!item || !container) continue
				if (item.container !== container) {
					removers.get(card.id)?.()
					removers.set(card.id, dnd.addItem(container, item))
				}
				item.index = position
				hosts.get(columnId)?.append(item.element)
			}
		}
	}

	return {
		get columns() {
			return board.columns
		},
		set columns(value: Record<string, Card[]>) {
			board.columns = value
		},
		place,
		move(id, to, index) {
			board.columns = moveBetween(board.columns, id, to, index)
			place()
		},
		element: (id) => items.get(id)?.content
	}
}

const TITLES: Record<string, string> = {
	todo: 'To Do',
	'in-progress': 'In Progress',
	done: 'Done'
}

const position = (target: unknown) =>
	typeof target === 'object' && target !== null && 'index' in target
		? Number(target.index) + 1
		: 1

export function mount(root: HTMLElement): () => void {
	const dnd = new DomDnd()
	root.className = 'a11y-demo'
	const keys = document.createElement('p')
	keys.className = 'a11y-keys'
	keys.textContent =
		'Tab to focus a task. Space or Enter picks it up. The arrow keys move it. Escape cancels.'
	const host = document.createElement('div')
	host.className = 'a11y-board'
	const log = document.createElement('div')
	log.className = 'a11y-log'
	log.setAttribute('aria-live', 'polite')
	root.append(keys, host, log)

	const board = createBoard(
		dnd,
		host,
		TITLES,
		{
			todo: [
				{ id: 'a', label: 'Write tests' },
				{ id: 'b', label: 'Fix bug #42' },
				{ id: 'c', label: 'Refactor parser' }
			],
			'in-progress': [{ id: 'd', label: 'Review PR #87' }],
			done: [{ id: 'e', label: 'Deploy v1' }]
		},
		{ prefix: 'a11y' }
	)

	const labelOf = (id: string) =>
		Object.values(board.columns)
			.flat()
			.find((card) => card.id === id)?.label ?? id
	const say = (text: string) => {
		const line = document.createElement('span')
		line.textContent = text
		log.append(line)
		while (log.children.length > 3) log.firstElementChild?.remove()
	}

	dnd.manager.events.on('dragstart', ({ operation }) => {
		const { item } = operation
		say(
			`Picked up "${labelOf(item.id)}" from ${TITLES[operation.originContainerId] ?? operation.originContainerId}.`
		)
	})
	dnd.manager.events.on('dragover', ({ operation, over }) => {
		if (!over) return
		say(
			`"${labelOf(operation.item.id)}" is over ${TITLES[over.containerId] ?? over.containerId}, position ${position(over.target)}.`
		)
	})
	dnd.manager.events.on('dragend', ({ operation, drop }) => {
		const label = labelOf(operation.item.id)
		say(drop ? `Dropped "${label}".` : `Cancelled moving "${label}".`)
	})

	dnd.manager.events.on('drop', ({ item, target }) => {
		const { result } = target
		if (typeof result !== 'object' || result === null || !('index' in result)) return
		if (typeof result.index !== 'number') return
		board.move(item.id, target.containerId, result.index)
	})

	return () => {
		dnd.destroy()
		root.replaceChildren()
	}
}
