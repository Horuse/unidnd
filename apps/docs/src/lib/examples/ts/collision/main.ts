import '@unidnd/dom/base.css'
import '@unidnd/dom/theme.css'
import './style.css'
import {
	type CollisionAlgorithm,
	type DomContainer,
	DomDnd,
	DomItem,
	list,
	moveBetween,
	overlap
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

export function mount(root: HTMLElement): () => void {
	const dnd = new DomDnd()
	root.className = 'collision-demo'
	const hint = document.createElement('p')
	hint.className = 'collision-hint'
	hint.textContent =
		'The left column needs the center of the ghost inside it. The right column takes the ghost after it overlaps by 1px.'
	const host = document.createElement('div')
	host.className = 'collision-board'
	root.append(hint, host)

	const board = createBoard(
		dnd,
		host,
		{ left: 'centerPoint (default)', right: 'overlap 1px' },
		{
			left: [
				{ id: 'a', label: 'Alpha' },
				{ id: 'b', label: 'Beta' },
				{ id: 'c', label: 'Gamma' }
			],
			right: [
				{ id: 'd', label: 'Delta' },
				{ id: 'e', label: 'Epsilon' }
			]
		},
		{ prefix: 'collision', collisions: { right: overlap(1) } }
	)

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
