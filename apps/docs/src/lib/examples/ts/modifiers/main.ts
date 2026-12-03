import '@unidnd/dom/base.css'
import '@unidnd/dom/theme.css'
import './style.css'
import {
	DomDnd,
	DomItem,
	list,
	type Modifier,
	moveItem,
	restrictToBounds,
	restrictToHorizontalAxis,
	restrictToVerticalAxis,
	snapToGrid
} from '@unidnd/dom'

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

const OPTIONS: { label: string; modifiers: Modifier[] }[] = [
	{ label: 'None', modifiers: [] },
	{ label: 'Vertical axis', modifiers: [restrictToVerticalAxis] },
	{ label: 'Horizontal axis', modifiers: [restrictToHorizontalAxis] },
	{ label: 'Restrict to bounds', modifiers: [restrictToBounds] },
	{ label: 'Snap 40px', modifiers: [snapToGrid(40)] },
	{ label: 'Bounds and snap', modifiers: [restrictToBounds, snapToGrid(40)] }
]

export function mount(root: HTMLElement): () => void {
	const dnd = new DomDnd({ modifiers: OPTIONS[1]?.modifiers })
	const buttons = document.createElement('div')
	buttons.className = 'modifiers-buttons'
	buttons.setAttribute('role', 'radiogroup')
	const host = document.createElement('div')
	host.className = 'modifiers-list'
	root.className = 'modifiers-demo'
	root.append(buttons, host)

	for (const [index, option] of OPTIONS.entries()) {
		const button = document.createElement('button')
		button.type = 'button'
		button.setAttribute('role', 'radio')
		button.setAttribute('aria-checked', String(index === 1))
		button.textContent = option.label
		button.addEventListener('click', () => {
			dnd.manager.modifiers = option.modifiers
			for (const other of buttons.children) {
				other.setAttribute('aria-checked', String(other === button))
			}
		})
		buttons.append(button)
	}

	const container = dnd.addContainer({ id: 'modifiers-list', element: host, strategy: list() })
	let order = Array.from({ length: 6 }, (_, i) => String(i))
	const items = new Map<string, DomItem>()
	for (const [index, id] of order.entries()) {
		const slot = card(`Item ${index + 1}`)
		host.append(slot)
		const item = new DomItem({ id, element: slot, index })
		items.set(id, item)
		dnd.addItem(container, item)
	}

	dnd.manager.events.on('drop', ({ item, target }) => {
		const { result } = target
		if (typeof result !== 'object' || result === null || !('index' in result)) return
		if (typeof result.index !== 'number') return
		order = moveItem(order, item.id, result.index)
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
