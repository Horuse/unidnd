import { DomDnd, DomItem, grid, moveItem } from '@unidnd/dom'
import '@unidnd/dom/base.css'
import '@unidnd/dom/theme.css'
import './style.css'

export function mount(root: HTMLElement): () => void {
	const dnd = new DomDnd()
	const host = document.createElement('div')
	host.className = 'grid-board'
	root.append(host)
	const container = dnd.addContainer({ id: 'grid', element: host, strategy: grid() })

	let order = Array.from({ length: 24 }, (_, i) => String(i + 1))
	const items = new Map<string, DomItem>()
	for (const [index, id] of order.entries()) {
		const slot = document.createElement('div')
		const card = document.createElement('div')
		card.className = 'unidnd-item'
		card.textContent = id
		card.tabIndex = 0
		card.setAttribute('role', 'button')
		card.setAttribute('aria-roledescription', 'draggable')
		slot.append(card)
		host.append(slot)
		const item = new DomItem({ id, element: slot, index })
		items.set(id, item)
		dnd.addItem(container, item)
	}

	dnd.manager.events.on('drop', ({ item, target }) => {
		const { result } = target
		if (
			typeof result !== 'object' ||
			result === null ||
			!('index' in result) ||
			typeof result.index !== 'number'
		)
			return
		const { index } = result
		order = moveItem(order, item.id, index)
		for (const [position, id] of order.entries()) {
			const entry = items.get(id)
			if (!entry) continue
			entry.index = position
			host.append(entry.element)
		}
	})

	return () => {
		dnd.destroy()
		root.replaceChildren()
	}
}
