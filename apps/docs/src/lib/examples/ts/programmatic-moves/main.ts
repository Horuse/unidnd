import '@unidnd/dom/base.css'
import '@unidnd/dom/theme.css'
import './style.css'
import { DomDnd, DomItem, list, moveItem } from '@unidnd/dom'

function card(label: string): HTMLElement {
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

const LABELS = ['Delta', 'Alpha', 'Gamma', 'Beta', 'Epsilon']
const labelOf = (id: string) => LABELS[Number(id)] ?? ''

export function mount(root: HTMLElement): () => void {
	const dnd = new DomDnd()
	root.className = 'moves-demo'
	const buttons = document.createElement('div')
	buttons.className = 'moves-buttons'
	const sortButton = document.createElement('button')
	sortButton.type = 'button'
	sortButton.textContent = 'Sort A to Z'
	const undoButton = document.createElement('button')
	undoButton.type = 'button'
	buttons.append(sortButton, undoButton)
	const host = document.createElement('div')
	host.className = 'moves-list'
	root.append(buttons, host)

	const container = dnd.addContainer({ id: 'moves-list', element: host, strategy: list() })
	let order = LABELS.map((_, i) => String(i))
	const items = new Map<string, DomItem>()
	for (const [index, label] of LABELS.entries()) {
		const slot = card(label)
		host.append(slot)
		const item = new DomItem({ id: String(index), element: slot, index })
		items.set(item.id, item)
		dnd.addItem(container, item)
	}

	const history: { id: string; from: number }[] = []
	let busy = false
	const refresh = () => {
		sortButton.disabled = busy
		undoButton.disabled = busy || history.length === 0
		undoButton.textContent = `Undo (${history.length})`
	}
	const apply = () => {
		for (const [position, id] of order.entries()) {
			const entry = items.get(id)
			if (!entry) continue
			entry.index = position
			host.append(entry.element)
		}
	}
	refresh()

	const sort = async () => {
		busy = true
		refresh()
		await dnd.animateLayout(() => {
			order = order.toSorted((a, b) => labelOf(a).localeCompare(labelOf(b)))
			apply()
		})
		busy = false
		refresh()
	}

	sortButton.addEventListener('click', () => {
		void sort()
	})

	const undo = async () => {
		const last = history.pop()
		if (!last) return
		busy = true
		refresh()
		await dnd.animateItem(last.id, {
			to: { containerId: 'moves-list', target: { index: last.from } },
			style: 'return'
		})
		order = moveItem(order, last.id, last.from)
		apply()
		busy = false
		refresh()
	}

	undoButton.addEventListener('click', () => {
		void undo()
	})

	dnd.manager.events.on('drop', ({ item, target }) => {
		const { result } = target
		if (typeof result !== 'object' || result === null || !('index' in result)) return
		if (typeof result.index !== 'number') return
		history.push({ id: item.id, from: order.indexOf(item.id) })
		order = moveItem(order, item.id, result.index)
		apply()
		refresh()
	})

	return () => {
		dnd.destroy()
		root.replaceChildren()
	}
}
