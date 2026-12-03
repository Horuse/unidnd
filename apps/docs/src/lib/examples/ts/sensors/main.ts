import '@unidnd/dom/base.css'
import '@unidnd/dom/theme.css'
import './style.css'
import {
	delay,
	distance,
	DomDnd,
	DomItem,
	keyboardSensor,
	list,
	moveItem,
	pointerSensor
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

export function mount(root: HTMLElement): () => void {
	const settings = { distance: 5, delay: 300, tolerance: 8 }
	const dnd = new DomDnd({
		sensors: [
			pointerSensor({
				conditions: (event) =>
					event.pointerType === 'mouse'
						? [distance(settings.distance)]
						: [delay(settings.delay, settings.tolerance)]
			}),
			keyboardSensor()
		]
	})
	root.className = 'sensors-demo'
	const panel = document.createElement('div')
	panel.className = 'sensors-settings'
	const fields = [
		['distance', 'Mouse distance', 'px', 1, 50],
		['delay', 'Touch delay', 'ms', 0, 1000],
		['tolerance', 'Touch tolerance', 'px', 0, 30]
	] as const
	for (const [key, title, unit, min, max] of fields) {
		const label = document.createElement('label')
		const text = document.createElement('span')
		const input = document.createElement('input')
		input.type = 'range'
		input.min = String(min)
		input.max = String(max)
		input.value = String(settings[key])
		const show = () => (text.textContent = `${title}: ${settings[key]}${unit}`)
		input.addEventListener('input', () => {
			settings[key] = Number(input.value)
			show()
		})
		show()
		label.append(text, input)
		panel.append(label)
	}
	const hint = document.createElement('p')
	hint.className = 'sensors-hint'
	hint.textContent =
		'The distance changes a mouse drag. The delay and the tolerance change only a touch drag, so you feel them on a touch screen. Tab to focus, Enter or Space to pick up, arrow keys to move, Enter to drop.'
	const host = document.createElement('div')
	host.className = 'sensors-list'
	root.append(panel, hint, host)

	const container = dnd.addContainer({ id: 'sensors-list', element: host, strategy: list() })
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
