/* eslint-disable unicorn/consistent-function-scoping */
import { afterEach, describe, expect, it } from 'bun:test'

import { DomDnd } from '@unidnd/dom'
import { flushSync, mount, unmount } from 'svelte'

import { defaultAnnouncements } from '../src/lib/announcements'
import { useDndOf } from '../src/lib/use-dnd'
import Basic from './fixtures/Basic.svelte'
import Bound from './fixtures/Bound.svelte'
import Two from './fixtures/Two.svelte'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const FAST = { drop: 0, return: 0, slotCollapse: 0, keyboardFlight: 0, layout: 0 }

const apps: ReturnType<typeof mount>[] = []
const created: DomDnd[] = []

function make() {
	const dnd = new DomDnd({ autoScroll: false, animation: FAST })
	created.push(dnd)
	return dnd
}

function key(target: Element, name: string) {
	target.dispatchEvent(
		new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
	)
	flushSync()
}

afterEach(() => {
	for (const app of apps.splice(0)) void unmount(app)
	for (const dnd of created.splice(0)) dnd.destroy()
	document.body.innerHTML = ''
	document.head.innerHTML = ''
})

describe('two droppables', () => {
	function setup() {
		const dnd = make()
		const left: unknown[] = []
		const right: unknown[] = []
		apps.push(
			mount(Two, {
				target: document.body,
				props: {
					dnd,
					onleft: (e: unknown) => left.push(e),
					onright: (e: unknown) => right.push(e)
				}
			})
		)
		flushSync()
		return { dnd, left, right }
	}
	const item = (id: string) => {
		const el = document.querySelector<HTMLElement>(`[data-unidnd-item="${id}"]`)
		if (!el) throw new Error(`no item ${id}`)
		return el
	}

	it('only the droppable that gets the item runs its ondrop', async () => {
		const { dnd, left, right } = setup()
		key(item('a'), ' ')
		dnd.manager.moveTo('right', { index: 1 })
		key(item('a'), ' ')
		await wait(40)
		expect(left).toEqual([])
		expect(right).toEqual([
			{
				item: { id: 'a', type: undefined, data: undefined },
				from: { kind: 'list', containerId: 'left', place: { index: 0 }, data: undefined },
				to: { kind: 'list', containerId: 'right', place: { index: 1 }, data: undefined }
			}
		])
	})

	it('a drop in the own list runs the ondrop of that list once', async () => {
		const { left, right } = setup()
		key(item('a'), ' ')
		key(item('a'), 'ArrowDown')
		key(item('a'), ' ')
		await wait(40)
		expect(left).toHaveLength(1)
		expect(right).toHaveLength(0)
	})

	it('both lists have a session while the item is dragged', () => {
		const { dnd } = setup()
		key(item('a'), ' ')
		expect([...(dnd.manager.operation.value?.sessions.keys() ?? [])].toSorted()).toEqual([
			'left',
			'right'
		])
	})
})

describe('destroy in the middle of a drag', () => {
	it('removes the ghost, the placeholder and the page lock', () => {
		const dnd = make()
		apps.push(mount(Basic, { target: document.body, props: { dnd } }))
		flushSync()
		const first = document.querySelector<HTMLElement>('[data-unidnd-item="a"]')
		if (!first) throw new Error('no item')
		key(first, ' ')
		key(first, 'ArrowDown')
		expect(document.querySelector('.unidnd-ghost')).not.toBeNull()
		dnd.destroy()
		expect(document.querySelector('.unidnd-ghost')).toBeNull()
		expect(document.querySelector('.unidnd-placeholder')).toBeNull()
		expect(document.head.innerHTML).not.toContain('grabbing')
		expect(first.style.opacity).toBe('')
	})
})

describe('useDnd', () => {
	it('gives the size of the ghost as a number while dragging, and none at rest', () => {
		const dnd = make()
		apps.push(mount(Basic, { target: document.body, props: { dnd } }))
		flushSync()
		const size = () => document.querySelector('[data-testid="size"]')?.textContent
		expect(size()).toBe('none')
		const first = document.querySelector<HTMLElement>('[data-unidnd-item="a"]')
		if (!first) throw new Error('no item')
		key(first, ' ')
		expect(size()).toBe('0')
		key(first, 'Escape')
	})

	it('gives the dragged item and the container under the drag', async () => {
		const dnd = make()
		apps.push(mount(Basic, { target: document.body, props: { dnd } }))
		flushSync()
		const first = document.querySelector<HTMLElement>('[data-unidnd-item="a"]')
		if (!first) throw new Error('no item')
		const state = useDndOf(dnd)
		expect(state.item.current).toBeNull()
		expect(state.over.current).toBeNull()
		key(first, ' ')
		expect(state.item.current?.id).toBe('a')
		expect(state.over.current?.containerId).toBeDefined()
		key(first, 'Escape')
		await new Promise((resolve) => setTimeout(resolve, 50))
		expect(state.over.current).toBeNull()
	})
})

describe('defaultAnnouncements', () => {
	const item = { id: 'card-1', type: undefined, data: undefined }

	it('names the item at the start', () => {
		expect(defaultAnnouncements.onDragStart({ item, containerId: 'todo' })).toBe(
			'Started dragging item card-1.'
		)
	})

	it('reads an index target as a position', () => {
		expect(
			defaultAnnouncements.onDragOver({ item, containerId: 'todo', place: { index: 3 } })
		).toBe('Item card-1 is over todo at position 4.')
	})

	it('reads a grid target as a column and a row', () => {
		expect(
			defaultAnnouncements.onDragOver({
				item,
				containerId: 'grid',
				place: { col: 2, row: 5 }
			})
		).toBe('Item card-1 is over grid at column 3, row 6.')
	})

	it('says nothing about a target that it does not know', () => {
		for (const place of [true, null, undefined, 'x', 4, {}]) {
			expect(defaultAnnouncements.onDragOver({ item, containerId: 'zone', place })).toBe(
				'Item card-1 is over zone.'
			)
		}
	})

	it('names the container and the place of a drop', () => {
		expect(
			defaultAnnouncements.onDrop({
				item,
				from: { kind: 'list', containerId: 'a', place: { index: 0 }, data: undefined },
				to: { kind: 'list', containerId: 'b', place: { index: 1 }, data: undefined }
			})
		).toBe('Dropped item card-1 into b at position 2.')
	})

	it('names the item of a cancel', () => {
		expect(defaultAnnouncements.onCancel({ item })).toBe('Dragging card-1 was cancelled.')
	})
})

describe('bind:dnd', () => {
	it('gives the parent the instance that the provider creates', () => {
		const seen: (DomDnd | undefined)[] = []
		apps.push(
			mount(Bound, {
				target: document.body,
				props: { onready: (d: DomDnd | undefined) => seen.push(d) }
			})
		)
		flushSync()
		const dnd = seen.at(-1)
		expect(dnd).toBeInstanceOf(DomDnd)
		expect(dnd?.animation.drop.duration).toBe(0)
	})
})
