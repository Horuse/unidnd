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

type Color = 'blue' | 'green' | 'red'

interface Task extends Card {
	color: Color
}

const TITLES: Record<Color, string> = { blue: 'Backend', green: 'Docs', red: 'Design' }
const TASKS: Task[] = [
	{ id: 'b1', label: 'Deploy API', color: 'blue' },
	{ id: 'b2', label: 'Write tests', color: 'blue' },
	{ id: 'b3', label: 'Code review', color: 'blue' },
	{ id: 'g1', label: 'Update docs', color: 'green' },
	{ id: 'g2', label: 'Fix typos', color: 'green' },
	{ id: 'g3', label: 'Add examples', color: 'green' },
	{ id: 'r1', label: 'Design mockup', color: 'red' },
	{ id: 'r2', label: 'User research', color: 'red' },
	{ id: 'r3', label: 'Update icons', color: 'red' }
]

const shuffled = (): Record<Color, Card[]> => {
	const mixed = TASKS.toSorted(() => Math.random() - 0.5)
	return { blue: mixed.slice(0, 3), green: mixed.slice(3, 6), red: mixed.slice(6) }
}

export function mount(root: HTMLElement): () => void {
	const dnd = new DomDnd()
	root.className = 'color-demo'
	const buttons = document.createElement('div')
	buttons.className = 'color-buttons'
	const groupButton = document.createElement('button')
	groupButton.type = 'button'
	groupButton.textContent = 'Group by color'
	const shuffleButton = document.createElement('button')
	shuffleButton.type = 'button'
	shuffleButton.textContent = 'Shuffle'
	buttons.append(groupButton, shuffleButton)
	const host = document.createElement('div')
	host.className = 'color-board'
	root.append(buttons, host)

	const board = createBoard(dnd, host, TITLES, shuffled(), { prefix: 'color' })

	const run = async (next: Record<Color, Card[]>) => {
		groupButton.disabled = true
		shuffleButton.disabled = true
		await dnd.animateLayout(() => {
			board.columns = next
			board.place()
		})
		groupButton.disabled = false
		shuffleButton.disabled = false
	}
	groupButton.addEventListener('click', () => {
		void run({
			blue: TASKS.filter((task) => task.color === 'blue'),
			green: TASKS.filter((task) => task.color === 'green'),
			red: TASKS.filter((task) => task.color === 'red')
		})
	})
	shuffleButton.addEventListener('click', () => {
		void run(shuffled())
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
