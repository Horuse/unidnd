import { DomDnd, DomItem, list, moveBetween } from '@unidnd/dom'
import '@unidnd/dom/base.css'
import '@unidnd/dom/theme.css'
import './style.css'

const TITLES: Record<string, string> = { todo: 'To Do', progress: 'In Progress', done: 'Done' }

export function mount(root: HTMLElement): () => void {
	const dnd = new DomDnd()
	const board = document.createElement('div')
	board.className = 'board'
	board.dataset.unidndScroll = ''
	root.append(board)

	let columns: Record<string, { id: string }[]> = {
		todo: [
			{ id: 'Research API design' },
			{ id: 'Write unit tests' },
			{ id: 'Update documentation' }
		],
		progress: [{ id: 'Implement drag handler' }, { id: 'Style drop preview' }],
		done: [{ id: 'Set up project' }, { id: 'Create components' }]
	}

	const hosts = new Map<string, HTMLElement>()
	const containers = new Map<string, ReturnType<DomDnd['addContainer']>>()
	for (const columnId of Object.keys(columns)) {
		const column = document.createElement('div')
		column.className = 'board-column'
		const title = document.createElement('div')
		title.className = 'board-title'
		title.textContent = TITLES[columnId] ?? columnId
		const host = document.createElement('div')
		host.className = 'board-cards'
		host.dataset.column = columnId
		column.append(title, host)
		board.append(column)
		hosts.set(columnId, host)
		containers.set(
			columnId,
			dnd.addContainer({ id: columnId, element: host, strategy: list() })
		)
	}

	const items = new Map<string, DomItem>()
	const removers = new Map<string, () => void>()
	for (const [columnId, cards] of Object.entries(columns)) {
		for (const [index, card] of cards.entries()) {
			const slot = document.createElement('div')
			const content = document.createElement('div')
			content.className = 'unidnd-item'
			content.textContent = card.id
			content.tabIndex = 0
			content.setAttribute('role', 'button')
			content.setAttribute('aria-roledescription', 'draggable')
			slot.append(content)
			hosts.get(columnId)?.append(slot)
			const item = new DomItem({ id: card.id, element: slot, index })
			const container = containers.get(columnId)
			if (!container) continue
			items.set(card.id, item)
			removers.set(card.id, dnd.addItem(container, item))
		}
	}

	dnd.manager.events.on('drop', ({ item, source, target }) => {
		const { result } = target
		if (
			typeof result !== 'object' ||
			result === null ||
			!('index' in result) ||
			typeof result.index !== 'number'
		)
			return
		const { index } = result
		const entry = items.get(item.id)
		const destination = containers.get(target.containerId)
		if (entry && destination && source.containerId !== target.containerId) {
			removers.get(item.id)?.()
			removers.set(item.id, dnd.addItem(destination, entry))
		}
		columns = moveBetween(columns, item.id, target.containerId, index)
		for (const [columnId, cards] of Object.entries(columns)) {
			for (const [position, card] of cards.entries()) {
				const moved = items.get(card.id)
				if (!moved) continue
				moved.index = position
				hosts.get(columnId)?.append(moved.element)
			}
		}
	})

	return () => {
		dnd.destroy()
		root.replaceChildren()
	}
}
