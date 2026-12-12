/* eslint-disable unicorn/consistent-function-scoping */
import { afterEach, describe, expect, it } from 'bun:test'

import type { Direction, Point, Rect } from '@unidnd/core'

import { DomItem } from '../src/entities'
import { delay, distance } from '../src/sensors/conditions'
import { keyboardSensor } from '../src/sensors/keyboard'
import { pointerSensor } from '../src/sensors/pointer'
import type { InputMode, SensorControls } from '../src/sensors/types'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

interface Log {
	calls: string[]
	moves: { pointer: Point; position: Point }[]
	starts: { pointer: Point; rect: Rect; mode: InputMode }[]
}

function fakeControls(options: { canStart?: boolean; dragging?: () => boolean } = {}): {
	controls: SensorControls
	log: Log
} {
	const log: Log = { calls: [], moves: [], starts: [] }
	return {
		log,
		controls: {
			start: (input) => {
				log.calls.push('start')
				log.starts.push({ pointer: input.pointer, rect: input.rect, mode: input.mode })
				return options.canStart ?? true
			},
			move: (at, position) => {
				log.calls.push('move')
				log.moves.push({ pointer: at, position })
			},
			navigate: (direction: Direction) => {
				log.calls.push(`navigate:${direction}`)
			},
			drop: () => log.calls.push('drop'),
			cancel: () => log.calls.push('cancel'),
			isDragging: () => options.dragging?.() ?? false
		}
	}
}

function makeItem(options: { disabled?: boolean; withHandle?: boolean } = {}) {
	const element = document.createElement('div')
	const content = document.createElement('div')
	content.getBoundingClientRect = () => new DOMRect(100, 200, 120, 40)
	element.getBoundingClientRect = () => new DOMRect(100, 200, 120, 40)
	element.append(content)
	let handle: HTMLElement | undefined
	if (options.withHandle) {
		handle = document.createElement('span')
		handle.dataset.unidndHandle = ''
		content.append(handle)
	}
	document.body.append(element)
	return {
		item: new DomItem({ index: 0, id: 'a', element, content, disabled: options.disabled }),
		element,
		content,
		handle
	}
}

function press(target: Element, x = 110, y = 210, init: PointerEventInit = {}): PointerEvent {
	const event = new PointerEvent('pointerdown', {
		clientX: x,
		clientY: y,
		button: 0,
		pointerType: 'mouse',
		bubbles: true,
		cancelable: true,
		...init
	})
	target.dispatchEvent(event)
	return event
}

function pointer(type: string, x: number, y: number) {
	window.dispatchEvent(
		new PointerEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true })
	)
}

afterEach(() => {
	document.body.innerHTML = ''
})

describe('pointer sensor, more than one pointer', () => {
	function fire(type: string, pointerId: number, x: number, y: number) {
		window.dispatchEvent(
			new PointerEvent(type, {
				clientX: x,
				clientY: y,
				pointerId,
				bubbles: true,
				cancelable: true
			})
		)
	}

	it('follows the pointer that pressed and ignores the others', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(item.handle, 110, 210, { pointerId: 1 })
		fire('pointermove', 2, 200, 300)
		expect(log.calls).toEqual([])
		fire('pointermove', 1, 130, 215)
		expect(log.calls).toEqual(['start'])
		fire('pointermove', 2, 400, 400)
		fire('pointerup', 2, 400, 400)
		expect(log.calls).toEqual(['start'])
		fire('pointerup', 1, 130, 215)
		expect(log.calls).toEqual(['start', 'drop'])
	})
})

describe('pointer sensor, mouse', () => {
	it('does not start before the pointer moves 5 pixels', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(item.handle)
		pointer('pointermove', 113, 210)
		expect(log.calls).toEqual([])
		pointer('pointermove', 115, 210)
		expect(log.calls).toEqual(['start'])
	})

	it('starts with the item rect and keeps the grab point under the pointer', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(item.handle, 110, 210)
		pointer('pointermove', 130, 215)
		expect(log.starts[0]).toEqual({
			pointer: { x: 130, y: 215 },
			rect: { x: 100, y: 200, width: 120, height: 40 },
			mode: 'pointer'
		})
		pointer('pointermove', 150, 240)
		expect(log.moves.at(-1)).toEqual({
			pointer: { x: 150, y: 240 },
			position: { x: 140, y: 230 }
		})
	})

	it('drops on pointerup after a drag', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(item.handle)
		pointer('pointermove', 140, 210)
		pointer('pointerup', 140, 210)
		expect(log.calls.at(-1)).toBe('drop')
	})

	it('a press and release without a move is a click and starts nothing', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(item.handle)
		pointer('pointerup', 110, 210)
		pointer('pointermove', 300, 300)
		expect(log.calls).toEqual([])
	})

	it('stops listening after the release', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(item.handle)
		pointer('pointermove', 140, 210)
		pointer('pointerup', 140, 210)
		pointer('pointermove', 400, 400)
		expect(log.calls).toEqual(['start', 'drop'])
	})

	it('cancels on pointercancel and on Escape', () => {
		for (const stop of [
			() => {
				pointer('pointercancel', 0, 0)
			},
			() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
		]) {
			const { item } = makeItem()
			const { controls: c, log } = fakeControls()
			pointerSensor().attach(item, c)
			press(item.handle)
			pointer('pointermove', 140, 210)
			stop()
			expect(log.calls.at(-1)).toBe('cancel')
			pointer('pointermove', 200, 200)
			expect(log.calls.at(-1)).toBe('cancel')
			document.body.innerHTML = ''
		}
	})

	it('does nothing for another key', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(item.handle)
		pointer('pointermove', 140, 210)
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))
		expect(log.calls).toEqual(['start'])
	})

	it('ignores a press with another button', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(item.handle, 110, 210, { button: 2 })
		pointer('pointermove', 200, 210)
		expect(log.calls).toEqual([])
	})

	it('ignores a disabled item and a drag that already runs', () => {
		const disabled = makeItem({ disabled: true })
		const first = fakeControls()
		pointerSensor().attach(disabled.item, first.controls)
		press(disabled.item.handle)
		pointer('pointermove', 200, 210)
		expect(first.log.calls).toEqual([])

		const busy = makeItem()
		const second = fakeControls({ dragging: () => true })
		pointerSensor().attach(busy.item, second.controls)
		press(busy.item.handle)
		pointer('pointermove', 200, 210)
		expect(second.log.calls).toEqual([])
	})

	it('stops when the manager refuses to start, and does not send moves', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls({ canStart: false })
		pointerSensor().attach(item, c)
		press(item.handle)
		pointer('pointermove', 140, 210)
		pointer('pointermove', 160, 210)
		expect(log.calls).toEqual(['start'])
	})

	it('a press on a no-drag element does not start a drag', () => {
		const { item, content } = makeItem()
		const button = document.createElement('button')
		button.dataset.unidndNoDrag = ''
		content.append(button)
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(button)
		pointer('pointermove', 200, 210)
		expect(log.calls).toEqual([])
	})

	it('with a handle, only a press on the handle starts a drag', () => {
		const { item, content, handle } = makeItem({ withHandle: true })
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(content)
		pointer('pointermove', 200, 210)
		expect(log.calls).toEqual([])
		pointerSensor().attach(item, c)
		if (!handle) throw new Error('no handle')
		press(handle)
		pointer('pointermove', 240, 210)
		expect(log.calls).toContain('start')
	})

	it('a press outside the content box, in the padding, is ignored', () => {
		const { item, content } = makeItem()
		content.style.paddingLeft = '20px'
		const { controls: c, log } = fakeControls()
		pointerSensor().attach(item, c)
		press(content, 110, 210)
		pointer('pointermove', 200, 210)
		expect(log.calls).toEqual([])
	})

	it('a nested item takes the press, and the outer item does not start', () => {
		const outer = makeItem()
		const inner = document.createElement('div')
		inner.getBoundingClientRect = () => new DOMRect(100, 200, 120, 40)
		outer.content.append(inner)
		const innerItem = new DomItem({ index: 0, id: 'b', element: inner, content: inner })
		const a = fakeControls()
		const b = fakeControls()
		pointerSensor().attach(outer.item, a.controls)
		pointerSensor().attach(innerItem, b.controls)
		press(inner)
		pointer('pointermove', 200, 210)
		expect(b.log.calls).toEqual(['start'])
		expect(a.log.calls).toEqual([])
	})

	it('the returned function removes the listener', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		const detach = pointerSensor().attach(item, c)
		detach()
		press(item.handle)
		pointer('pointermove', 200, 210)
		expect(log.calls).toEqual([])
	})

	it('custom conditions replace the default ones', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor({ conditions: () => [distance(30)] }).attach(item, c)
		press(item.handle)
		pointer('pointermove', 130, 210)
		expect(log.calls).toEqual([])
		pointer('pointermove', 141, 210)
		expect(log.calls).toEqual(['start'])
	})

	it('starts at once when a condition is already satisfied', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor({ conditions: () => [distance(0)] }).attach(item, c)
		press(item.handle)
		expect(log.calls).toEqual(['start'])
	})
})

describe('pointer sensor, touch', () => {
	const touch = { conditions: () => [delay(40, 8)] }

	it('starts after the delay when the finger stays', async () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor(touch).attach(item, c)
		press(item.handle, 110, 210, { pointerType: 'touch' })
		expect(log.calls).toEqual([])
		await wait(80)
		expect(log.calls).toEqual(['start'])
	})

	it('does not start when the finger moves too far first, so the page can scroll', async () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor(touch).attach(item, c)
		press(item.handle, 110, 210, { pointerType: 'touch' })
		pointer('pointermove', 110, 240)
		await wait(80)
		expect(log.calls).toEqual([])
	})

	it('a release before the delay starts nothing, also later', async () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor(touch).attach(item, c)
		press(item.handle, 110, 210, { pointerType: 'touch' })
		pointer('pointerup', 110, 210)
		await wait(80)
		expect(log.calls).toEqual([])
	})

	it('a small tremble inside the tolerance still starts the drag', async () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		pointerSensor(touch).attach(item, c)
		press(item.handle, 110, 210, { pointerType: 'touch' })
		pointer('pointermove', 114, 212)
		await wait(80)
		expect(log.calls).toEqual(['start'])
	})
})

describe('keyboard sensor', () => {
	function key(target: Element, name: string): KeyboardEvent {
		const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
		target.dispatchEvent(event)
		return event
	}

	it('Space starts a keyboard drag from the center of the item', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		keyboardSensor().attach(item, c)
		const event = key(item.handle, ' ')
		expect(log.starts[0]).toEqual({
			pointer: { x: 160, y: 220 },
			rect: { x: 100, y: 200, width: 120, height: 40 },
			mode: 'keyboard'
		})
		expect(event.defaultPrevented).toBe(true)
	})

	it('Enter also starts, and other keys do not', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		keyboardSensor().attach(item, c)
		key(item.handle, 'a')
		key(item.handle, 'ArrowDown')
		expect(log.calls).toEqual([])
		key(item.handle, 'Enter')
		expect(log.calls).toEqual(['start'])
	})

	it('maps the arrow keys, Home and End to directions', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		keyboardSensor().attach(item, c)
		key(item.handle, ' ')
		for (const name of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']) {
			key(item.handle, name)
		}
		expect(log.calls.slice(1)).toEqual([
			'navigate:up',
			'navigate:down',
			'navigate:left',
			'navigate:right',
			'navigate:home',
			'navigate:end'
		])
	})

	it('Space or Enter drops, Escape or Tab cancels, and then it can start again', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		keyboardSensor().attach(item, c)
		key(item.handle, ' ')
		key(item.handle, 'Enter')
		key(item.handle, ' ')
		key(item.handle, 'Escape')
		key(item.handle, ' ')
		key(item.handle, 'Tab')
		expect(log.calls).toEqual(['start', 'drop', 'start', 'cancel', 'start', 'cancel'])
	})

	it('an unknown key during a drag does nothing and does not end it', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		keyboardSensor().attach(item, c)
		key(item.handle, ' ')
		const event = key(item.handle, 'a')
		expect(log.calls).toEqual(['start'])
		expect(event.defaultPrevented).toBe(false)
	})

	it('blur cancels an active drag, and does nothing otherwise', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		keyboardSensor().attach(item, c)
		item.handle.dispatchEvent(new FocusEvent('blur'))
		expect(log.calls).toEqual([])
		key(item.handle, ' ')
		item.handle.dispatchEvent(new FocusEvent('blur'))
		expect(log.calls).toEqual(['start', 'cancel'])
	})

	it('ignores a key that comes from a child, such as an input in the item', () => {
		const { item, content } = makeItem()
		const input = document.createElement('input')
		content.append(input)
		const { controls: c, log } = fakeControls()
		keyboardSensor().attach(item, c)
		key(input, ' ')
		expect(log.calls).toEqual([])
	})

	it('does not start a disabled item or while another drag runs', () => {
		const off = makeItem({ disabled: true })
		const a = fakeControls()
		keyboardSensor().attach(off.item, a.controls)
		key(off.item.handle, ' ')
		expect(a.log.calls).toEqual([])

		const busy = makeItem()
		const b = fakeControls({ dragging: () => true })
		keyboardSensor().attach(busy.item, b.controls)
		key(busy.item.handle, ' ')
		expect(b.log.calls).toEqual([])
	})

	it('a refused start leaves the next key as another start attempt', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls({ canStart: false })
		keyboardSensor().attach(item, c)
		key(item.handle, ' ')
		key(item.handle, 'ArrowDown')
		expect(log.calls).toEqual(['start'])
		key(item.handle, ' ')
		expect(log.calls).toEqual(['start', 'start'])
	})

	it('the returned function removes the listeners', () => {
		const { item } = makeItem()
		const { controls: c, log } = fakeControls()
		const detach = keyboardSensor().attach(item, c)
		detach()
		key(item.handle, ' ')
		expect(log.calls).toEqual([])
	})
})

describe('pointer sensor, click after a drag', () => {
	function drag(target: Element) {
		press(target)
		pointer('pointermove', 130, 215)
	}

	function counted() {
		const { item, element } = makeItem()
		const { controls: c } = fakeControls()
		pointerSensor().attach(item, c)
		let clicks = 0
		element.addEventListener('click', () => clicks++)
		document.body.addEventListener('click', () => clicks++)
		return { item, element, clicks: () => clicks }
	}

	it('swallows the click that follows the release of a drag', () => {
		const { item, element, clicks } = counted()
		drag(item.handle)
		pointer('pointerup', 130, 215)
		element.click()
		expect(clicks()).toBe(0)
	})

	it('lets a plain click through when no drag started', () => {
		const { item, element, clicks } = counted()
		press(item.handle)
		pointer('pointerup', 110, 210)
		element.click()
		expect(clicks()).toBe(2)
	})

	it('swallows only one click', () => {
		const { item, element, clicks } = counted()
		drag(item.handle)
		pointer('pointerup', 130, 215)
		element.click()
		element.click()
		expect(clicks()).toBe(2)
	})

	it('stops swallowing at the next press', () => {
		const { item, element, clicks } = counted()
		drag(item.handle)
		pointer('pointerup', 130, 215)
		press(item.handle)
		element.click()
		expect(clicks()).toBe(2)
	})

	it('swallows the click after an Escape cancel and a later release', () => {
		const { item, element, clicks } = counted()
		drag(item.handle)
		window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
		pointer('pointerup', 130, 215)
		element.click()
		expect(clicks()).toBe(0)
	})

	it('does not swallow after a pointercancel', () => {
		const { item, element, clicks } = counted()
		drag(item.handle)
		pointer('pointercancel', 130, 215)
		element.click()
		expect(clicks()).toBe(2)
	})

	it('lets a click through when it comes after the click window', async () => {
		const { item, element, clicks } = counted()
		drag(item.handle)
		pointer('pointerup', 130, 215)
		await new Promise((resolve) => {
			setTimeout(resolve, 150)
		})
		element.click()
		expect(clicks()).toBe(2)
	})
})
