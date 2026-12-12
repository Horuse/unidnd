import type { DomItem } from '../entities'
import { px } from '../measure'
import { TouchScroll } from '../scroll/touch-scroll'
import type { StartCondition } from './conditions'
import { delay, distance } from './conditions'
import type { Sensor, SensorControls } from './types'

export interface PointerSensorOptions {
	/** Conditions for each pointer type. One satisfied condition starts the drag. */
	conditions?: (event: PointerEvent) => readonly StartCondition[]
}

/** Presses that an item already took. A draggable inside another draggable takes the press first. */
const claimed = new WeakSet<Event>()

/** How long after the release a click can still come. */
const CLICK_WINDOW = 100

/**
 * Stops the click that the browser sends after a drag ends. It starts with the drag and ends at the
 * first click, the next press or after `CLICK_WINDOW`, so a later real click goes through.
 */
function swallowClickAfterRelease(): () => void {
	const swallow = (e: Event) => {
		e.preventDefault()
		e.stopImmediatePropagation()
		disarm()
	}
	let timer: ReturnType<typeof setTimeout> | null = null
	const arm = () => {
		window.removeEventListener('pointerup', arm, true)
		window.removeEventListener('pointercancel', disarm, true)
		window.addEventListener('click', swallow, true)
		window.addEventListener('pointerdown', disarm, true)
		timer = setTimeout(disarm, CLICK_WINDOW)
	}
	function disarm() {
		if (timer) clearTimeout(timer)
		window.removeEventListener('pointerup', arm, true)
		window.removeEventListener('pointercancel', disarm, true)
		window.removeEventListener('click', swallow, true)
		window.removeEventListener('pointerdown', disarm, true)
	}
	window.addEventListener('pointerup', arm, true)
	window.addEventListener('pointercancel', disarm, true)
	return disarm
}

const MOUSE = [distance(5)]
const TOUCH = [delay(300, 8)]

/** Starts a drag from a mouse, pen or touch press on the item handle. */
export function pointerSensor(options: PointerSensorOptions = {}): Sensor {
	const conditionsFor = options.conditions ?? ((e) => (e.pointerType === 'mouse' ? MOUSE : TOUCH))

	return {
		attach(item: DomItem, controls: SensorControls) {
			const onDown = (down: PointerEvent) => {
				if (claimed.has(down)) return
				if (down.button !== 0 || item.disabled() || controls.isDragging()) return
				if (down.target instanceof Element) {
					const hasHandle = item.handle.querySelector('[data-unidnd-handle]') !== null
					if (hasHandle) {
						if (!down.target.closest('[data-unidnd-handle]')) return
					} else if (down.target.closest('[data-unidnd-no-drag]')) {
						return
					}
				}
				if (!insideContent(item.handle, down)) return
				claimed.add(down)

				const pointerId = down.pointerId
				const conditions = conditionsFor(down)
				const start = { x: down.clientX, y: down.clientY }
				const startTime = performance.now()
				let current = start
				let dragging = false
				let scrolling = false
				const touch = new TouchScroll()
				let offset = { x: 0, y: 0 }
				let timer: ReturnType<typeof setTimeout> | null = null

				const evaluate = () => {
					let aborted = true
					for (const condition of conditions) {
						const result = condition.evaluate({
							start,
							current,
							elapsed: performance.now() - startTime
						})
						if (result === 'satisfied') return 'satisfied'
						if (result === 'pending') aborted = false
					}
					return aborted ? 'aborted' : 'pending'
				}

				const begin = () => {
					const r = item.content.getBoundingClientRect()
					const rect = { x: r.left, y: r.top, width: r.width, height: r.height }
					offset = { x: start.x - r.left, y: start.y - r.top }
					dragging = controls.start({ item, pointer: current, rect, mode: 'pointer' })
					if (dragging) swallowClickAfterRelease()
					else stop()
				}

				const check = () => {
					const result = evaluate()
					if (result === 'satisfied') {
						begin()
					} else if (result === 'aborted') {
						if (timer) clearTimeout(timer)
						scrolling = true
						touch.start(item.handle, current.x, current.y, start)
					}
				}

				const onMove = (e: PointerEvent) => {
					if (e.pointerId !== pointerId) return
					current = { x: e.clientX, y: e.clientY }
					if (scrolling) {
						touch.update(current.x, current.y)
						return
					}
					if (!dragging) {
						check()
						return
					}
					e.preventDefault()
					controls.move(current, { x: current.x - offset.x, y: current.y - offset.y })
				}

				const onUp = (e: PointerEvent) => {
					if (e.pointerId !== pointerId) return
					if (scrolling) touch.end()
					const wasDragging = dragging
					stop()
					if (wasDragging) controls.drop()
				}

				const onCancel = (e?: PointerEvent) => {
					if (e && e.pointerId !== pointerId) return
					if (scrolling) touch.end()
					const wasDragging = dragging
					stop()
					if (wasDragging) controls.cancel()
				}

				const onKey = (e: KeyboardEvent) => {
					if (e.key !== 'Escape') return
					e.preventDefault()
					onCancel()
				}

				const stop = () => {
					dragging = false
					scrolling = false
					if (timer) clearTimeout(timer)
					window.removeEventListener('pointermove', onMove)
					window.removeEventListener('pointerup', onUp)
					window.removeEventListener('pointercancel', onCancel)
					window.removeEventListener('keydown', onKey)
				}

				window.addEventListener('pointermove', onMove, { passive: false })
				window.addEventListener('pointerup', onUp)
				window.addEventListener('pointercancel', onCancel)
				window.addEventListener('keydown', onKey)

				const wait = Math.max(0, ...conditions.map((c) => c.delay ?? 0))
				if (wait > 0) timer = setTimeout(check, wait)
				check()
			}

			item.handle.addEventListener('pointerdown', onDown)
			return () => {
				item.handle.removeEventListener('pointerdown', onDown)
			}
		}
	}
}

/** Returns `true` when the press is inside the content box of `element`, not in its padding. */
function insideContent(element: HTMLElement, press: PointerEvent): boolean {
	const rect = element.getBoundingClientRect()
	const style = getComputedStyle(element)
	return (
		press.clientX >= rect.left + px(style.paddingLeft) &&
		press.clientX <= rect.right - px(style.paddingRight) &&
		press.clientY >= rect.top + px(style.paddingTop) &&
		press.clientY <= rect.bottom - px(style.paddingBottom)
	)
}
