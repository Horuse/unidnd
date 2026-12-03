import '@unidnd/dom/base.css'
import '@unidnd/dom/theme.css'
import './style.css'
import { autoScroll, DomDnd, DomItem, list, moveItem, type Plugin } from '@unidnd/dom'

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

const itemElement = (id: string) =>
	document.querySelector<HTMLElement>(`[data-unidnd-item="${id}"]`)

const NAMES = ['sound', 'ripple', 'confetti'] as const

export function mount(root: HTMLElement): () => void {
	const enabled = { sound: true, ripple: true, confetti: true }
	let audio: AudioContext | undefined

	const dropSound: Plugin = (dnd) =>
		dnd.manager.events.on('dragend', ({ drop }) => {
			if (!enabled.sound || !drop) return
			audio ??= new AudioContext()
			void audio.resume()
			const oscillator = audio.createOscillator()
			const gain = audio.createGain()
			oscillator.connect(gain).connect(audio.destination)
			oscillator.frequency.value = 660
			gain.gain.setValueAtTime(0.15, audio.currentTime)
			gain.gain.exponentialRampToValueAtTime(0.01, audio.currentTime + 0.15)
			oscillator.start()
			oscillator.stop(audio.currentTime + 0.15)
		})

	const ripple: Plugin = (dnd) =>
		dnd.manager.events.on('dragend', ({ drop }) => {
			if (!enabled.ripple || !drop) return
			itemElement(drop.item.id)?.animate(
				[{ backgroundColor: 'rgb(99 102 241 / 0.4)' }, { backgroundColor: 'transparent' }],
				{ duration: 600, easing: 'ease-out' }
			)
		})

	const confetti: Plugin = (dnd) =>
		dnd.manager.events.on('dragend', ({ drop }) => {
			const element = drop && enabled.confetti ? itemElement(drop.item.id) : null
			if (!element) return
			const rect = element.getBoundingClientRect()
			for (let i = 0; i < 6; i++) {
				const piece = document.createElement('span')
				piece.textContent = '🎉'
				piece.style.cssText = `position:fixed;left:${rect.left + rect.width / 2}px;top:${rect.top + rect.height / 2}px;font-size:22px;pointer-events:none;z-index:9999`
				document.body.append(piece)
				const angle = (Math.PI * 2 * i) / 6
				const distance = 60 + Math.random() * 40
				const animation = piece.animate(
					[
						{ transform: 'translate(-50%, -50%) scale(0.5)', opacity: 1 },
						{
							transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px), calc(-50% + ${Math.sin(angle) * distance - 20}px)) scale(1.2)`,
							opacity: 0
						}
					],
					{ duration: 700, easing: 'ease-out' }
				)
				animation.addEventListener('finish', () => {
					piece.remove()
				})
			}
		})

	const dnd = new DomDnd({ plugins: [autoScroll(), dropSound, ripple, confetti] })
	root.className = 'plugins-demo'
	const toggles = document.createElement('div')
	toggles.className = 'plugins-toggles'
	for (const name of NAMES) {
		const label = document.createElement('label')
		const input = document.createElement('input')
		input.type = 'checkbox'
		input.checked = true
		input.addEventListener('change', () => (enabled[name] = input.checked))
		label.append(input, ` ${name}`)
		toggles.append(label)
	}
	const host = document.createElement('div')
	host.className = 'plugins-list'
	root.append(toggles, host)

	const container = dnd.addContainer({ id: 'plugins-list', element: host, strategy: list() })
	let order = Array.from({ length: 30 }, (_, i) => String(i))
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
