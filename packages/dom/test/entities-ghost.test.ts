/* eslint-disable unicorn/consistent-function-scoping */
import { afterEach, describe, expect, it } from 'bun:test'

import type { AcceptCheck } from '@unidnd/core'
import { DragOperation } from '@unidnd/core'

import { asDomContainer, DomContainer, DomItem } from '../src/entities'
import type { DomContainerOptions } from '../src/entities'
import { cloneGhost } from '../src/ghost'
import { list } from '../src/strategies/list'
import { target } from '../src/strategies/target'

function el(tag = 'div'): HTMLElement {
	return document.createElement(tag)
}

function operation(width = 100, height = 40) {
	return new DragOperation({
		item: { id: 'a', type: undefined, data: undefined },
		originContainerId: 'c',
		sessions: new Map(),
		pointer: { x: 0, y: 0 },
		rect: { x: 10, y: 20, width, height }
	})
}

afterEach(() => {
	document.body.innerHTML = ''
})

describe('DomContainer.accepts', () => {
	const info = (type?: string) => ({ id: 'x', type, data: undefined })
	const checkFor = (item: ReturnType<typeof info>): AcceptCheck => ({
		item,
		from: { kind: 'list', containerId: 'o', place: null, data: undefined },
		to: { containerId: 'c', data: undefined }
	})
	const container = (accepts?: DomContainerOptions['accepts']) =>
		new DomContainer({ id: 'c', element: el(), strategy: list(), accepts })

	it('accepts everything without a rule', () => {
		expect(container().accepts(checkFor(info()))).toBe(true)
		expect(container().accepts(checkFor(info('card')))).toBe(true)
	})

	it('a string rule needs the same type', () => {
		const c = container('card')
		expect(c.accepts(checkFor(info('card')))).toBe(true)
		expect(c.accepts(checkFor(info('note')))).toBe(false)
		expect(c.accepts(checkFor(info()))).toBe(false)
	})

	it('a list rule needs one of the types', () => {
		const c = container(['card', 'note'])
		expect(c.accepts(checkFor(info('note')))).toBe(true)
		expect(c.accepts(checkFor(info('file')))).toBe(false)
		expect(c.accepts(checkFor(info()))).toBe(false)
	})

	it('a function rule decides, also for an item without a type', () => {
		const c = container(({ item }) => item.id === 'x')
		expect(c.accepts(checkFor(info()))).toBe(true)
		expect(container(() => false).accepts(checkFor(info('card')))).toBe(false)
	})

	it('an empty list rule accepts nothing', () => {
		expect(container([]).accepts(checkFor(info('card')))).toBe(false)
	})
})

describe('DomContainer items', () => {
	function item(id: string, index: number): DomItem {
		return new DomItem({ id, element: el(), index })
	}

	it('sortedItems orders by index, not by insertion', () => {
		const c = new DomContainer({ id: 'c', element: el(), strategy: list() })
		for (const [id, index] of [
			['b', 1],
			['c', 2],
			['a', 0]
		] as const) {
			c.addItem(item(id, index))
		}
		expect(c.sortedItems().map((i) => i.id)).toEqual(['a', 'b', 'c'])
	})

	it('sortedItems does not change the order of the map', () => {
		const c = new DomContainer({ id: 'c', element: el(), strategy: list() })
		c.addItem(item('b', 1))
		c.addItem(item('a', 0))
		void c.sortedItems()
		expect([...c.items.keys()]).toEqual(['b', 'a'])
	})

	it('addItem sets the container, and the returned function removes it', () => {
		const c = new DomContainer({ id: 'c', element: el(), strategy: list() })
		const i = item('a', 0)
		const remove = c.addItem(i)
		expect(i.containerId()).toBe('c')
		remove()
		expect(c.items.size).toBe(0)
		expect(i.containerId()).toBe('')
	})

	it('removing a stale item does not remove the new item with the same id', () => {
		const c = new DomContainer({ id: 'c', element: el(), strategy: list() })
		const first = item('a', 0)
		const second = item('a', 0)
		const removeFirst = c.addItem(first)
		c.addItem(second)
		removeFirst()
		expect(c.items.get('a')).toBe(second)
		expect(second.containerId()).toBe('c')
	})

	it('moving an item to another container is seen by the item', () => {
		const a = new DomContainer({ id: 'a', element: el(), strategy: list() })
		const b = new DomContainer({ id: 'b', element: el(), strategy: list() })
		const i = item('x', 0)
		const removeFromA = a.addItem(i)
		b.addItem(i)
		removeFromA()
		expect(i.containerId()).toBe('b')
	})

	it('the content is the first child, and the handle is the content', () => {
		const slot = el()
		const child = el('span')
		slot.append(child)
		const i = new DomItem({ index: 0, id: 'a', element: slot })
		expect(i.content).toBe(child)
		expect(i.handle).toBe(child)
	})

	it('throws for an item without an integer index', () => {
		// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
		const options = { id: 'a', element: el() } as unknown as ConstructorParameters<
			typeof DomItem
		>[0]
		expect(() => new DomItem(options)).toThrow('index')
		expect(() => new DomItem({ ...options, index: 1.5 })).toThrow('index')
	})

	it('without a child the content is the element itself', () => {
		const slot = el()
		expect(new DomItem({ index: 0, id: 'a', element: slot }).content).toBe(slot)
	})

	it('a given content and handle win over the defaults', () => {
		const slot = el()
		const content = el()
		const handle = el()
		slot.append(el())
		const i = new DomItem({ index: 0, id: 'a', element: slot, content, handle })
		expect([i.content, i.handle]).toEqual([content, handle])
	})

	it('disabled follows the option and can be changed', () => {
		const i = new DomItem({ index: 0, id: 'a', element: el(), disabled: true })
		expect(i.disabled()).toBe(true)
		i.options.disabled = false
		expect(i.disabled()).toBe(false)
	})

	it('asDomContainer returns a DomContainer and rejects others by id', () => {
		const c = new DomContainer({ id: 'c', element: el(), strategy: list() })
		expect(asDomContainer(c)).toBe(c)
		expect(() =>
			asDomContainer({
				id: 'foreign',
				data: undefined,
				strategy: () => list(),
				disabled: () => false,
				accepts: () => true,
				collision: () => undefined,
				bounds: () => null
			})
		).toThrow('Container "foreign" is not a DomContainer')
	})

	it('bounds are the viewport rect of the element', () => {
		const element = el()
		element.getBoundingClientRect = () => new DOMRect(5, 6, 70, 80)
		const c = new DomContainer({ id: 'c', element, strategy: list() })
		expect(c.bounds()).toEqual({ x: 5, y: 6, width: 70, height: 80 })
	})
})

describe('cloneGhost', () => {
	function source(): HTMLElement {
		const s = el()
		s.id = 'original'
		s.style.opacity = '0'
		s.style.transform = 'translate3d(0, 50px, 0)'
		s.textContent = 'hello'
		return s
	}

	it('adds a hidden fixed copy to the body, without the id', () => {
		cloneGhost(operation(), source())
		const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
		expect(ghost?.getAttribute('aria-hidden')).toBe('true')
		expect(ghost?.style.position).toBe('fixed')
		expect(ghost?.style.pointerEvents).toBe('none')
		expect(ghost?.textContent).toBe('hello')
		expect(document.querySelectorAll('#original')).toHaveLength(0)
	})

	it('shows the copy fully, whatever the source hides or moves', () => {
		cloneGhost(operation(), source())
		const copy = document.querySelector<HTMLElement>('.unidnd-ghost > div')
		expect(copy?.style.opacity).toBe('1')
		expect(copy?.style.transform).toBe('none')
		expect(copy?.style.width).toBe('100%')
	})

	it('resets the layout position of the copy, so left and top of the source do not move it', () => {
		const s = source()
		s.style.position = 'absolute'
		s.style.left = '132px'
		s.style.top = '22px'
		cloneGhost(operation(), s)
		const copy = document.querySelector<HTMLElement>('.unidnd-ghost > div')
		expect(copy?.style.position).toBe('static')
		expect(copy?.style.getPropertyValue('inset')).toBe('auto')
	})

	it('does not change the source', () => {
		const s = source()
		cloneGhost(operation(), s)
		expect(s.id).toBe('original')
		expect(s.style.opacity).toBe('0')
	})

	it('follows the position and the size of the operation', () => {
		const op = operation(100, 40)
		cloneGhost(op, source())
		const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
		expect(ghost?.style.translate).toBe('10px 20px')
		expect(ghost?.style.width).toBe('100px')
		op.position.value = { x: 55, y: 66 }
		expect(ghost?.style.translate).toBe('55px 66px')
	})

	it('moves with translate and not with transform, so a scale does not move it', () => {
		cloneGhost(operation(), source())
		const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
		expect(ghost?.style.transform).toBe('')
	})

	it('sets the status of the drag, so the CSS can lift the ghost', () => {
		const op = operation()
		cloneGhost(op, source())
		const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
		expect(ghost?.dataset.status).toBe('dragging')
		op.status.value = 'dropping'
		expect(ghost?.dataset.status).toBe('dropping')
	})

	it('does not set the opacity or the scale, so the CSS decides', () => {
		cloneGhost(operation(), source())
		const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
		expect(ghost?.style.opacity).toBe('')
		expect(ghost?.style.scale).toBe('')
	})

	it('gives the timing of the resize and the lift as CSS variables, not the position', () => {
		cloneGhost(operation(), source())
		const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
		expect(ghost?.style.getPropertyValue('--unidnd-resize')).toBe('150ms ease')
		expect(ghost?.style.getPropertyValue('--unidnd-lift')).toBe('200ms ease-out')
		expect(ghost?.style.transition).toBe('')
	})

	it('the cleanup removes the ghost and stops following', () => {
		const op = operation()
		const cleanup = cloneGhost(op, source())
		const ghost = document.querySelector<HTMLElement>('.unidnd-ghost')
		cleanup()
		expect(document.querySelector('.unidnd-ghost')).toBeNull()
		op.position.value = { x: 1, y: 1 }
		expect(ghost?.style.translate).toBe('10px 20px')
	})

	it('two ghosts do not share state', () => {
		const a = operation()
		const b = operation()
		cloneGhost(a, source())
		cloneGhost(b, source())
		a.position.value = { x: 300, y: 300 }
		const ghosts = document.querySelectorAll<HTMLElement>('.unidnd-ghost')
		expect([ghosts[0]?.style.translate, ghosts[1]?.style.translate]).toEqual([
			'300px 300px',
			'10px 20px'
		])
	})
})

describe('target strategy', () => {
	function session(item = { x: 0, y: 0, width: 40, height: 20 }) {
		const element = el()
		element.getBoundingClientRect = () => new DOMRect(100, 100, 200, 100)
		const container = new DomContainer({ id: 't', element, strategy: target() })
		return target().createSession({
			container,
			item: { id: 'a', type: undefined, data: undefined },
			rect: item,
			originContainerId: 'o',
			isOrigin: false
		})
	}

	it('has no origin and one zone over the whole container', () => {
		const s = session()
		expect(s.origin()).toBeNull()
		expect(s.zones()).toEqual([
			{ containerId: 't', place: true, rect: { x: 100, y: 100, width: 200, height: 100 } }
		])
	})

	it('places the item in the center, with its own size', () => {
		expect(session().placement(true)?.rect).toEqual({ x: 180, y: 140, width: 40, height: 20 })
	})

	it('has no placement without a target', () => {
		expect(session().placement(null)).toBeNull()
	})

	it('moves nothing and grows nothing', () => {
		const s = session()
		expect(s.displacement(true).size).toBe(0)
		expect(s.growth(true)).toBeNull()
	})

	it('the keyboard enters the target once, and then stays', () => {
		const s = session()
		expect(s.navigate(null, 'down')).toBe(true)
		expect(s.navigate(true, 'down')).toBeNull()
	})

	it('every place equals every other', () => {
		const s = session()
		expect(s.equals(true, true)).toBe(true)
	})
})
