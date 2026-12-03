import '@unidnd/dom/base.css'
import '@unidnd/dom/theme.css'
import './style.css'
import {
	DomDnd,
	DomItem,
	effect,
	type Fly,
	list,
	type Mount,
	moveItem,
	parseEasing,
	tweenPoint
} from '@unidnd/dom'

const MAX_TILT = 12

const tiltGhost: Mount = ({ operation, dragged }) => {
	if (!dragged) return () => undefined
	const ghost = document.createElement('div')
	ghost.className = 'tilt-ghost'
	ghost.append(dragged.content.cloneNode(true))
	document.body.append(ghost)
	let lastX = operation.position.peek().x
	let rest: ReturnType<typeof setTimeout> | undefined
	const stop = effect(() => {
		const { x, y } = operation.position.value
		const { width, height } = operation.size.value
		const dragging = operation.status.value === 'dragging'
		const tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, (x - lastX) * 1.5))
		lastX = x
		clearTimeout(rest)
		rest = setTimeout(() => (ghost.style.rotate = '0deg'), 80)
		Object.assign(ghost.style, {
			width: `${width}px`,
			height: `${height}px`,
			translate: `${x}px ${y}px`,
			rotate: dragging ? `${tilt}deg` : '0deg'
		})
		return undefined
	})
	return () => {
		stop()
		clearTimeout(rest)
		ghost.remove()
	}
}

const springDrop: Fly = ({ operation }, flight) =>
	tweenPoint(
		operation.position.peek(),
		flight.to,
		450,
		parseEasing('cubic-bezier(0.34, 1.56, 0.64, 1)'),
		(point) => {
			operation.position.value = point
		}
	)

export function mount(root: HTMLElement): () => void {
	const dnd = new DomDnd({ visuals: { ghost: tiltGhost, fly: springDrop } })
	const host = document.createElement('div')
	host.className = 'visuals-list'
	root.append(host)
	const container = dnd.addContainer({ id: 'visuals-list', element: host, strategy: list() })

	let order = Array.from({ length: 6 }, (_, i) => String(i + 1))
	const items = new Map<string, DomItem>()
	for (const [index, id] of order.entries()) {
		const slot = document.createElement('div')
		const card = document.createElement('div')
		card.className = 'unidnd-item'
		card.style.height = '64px'
		card.textContent = `Card ${id}`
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
