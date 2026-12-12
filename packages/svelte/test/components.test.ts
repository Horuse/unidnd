/* eslint-disable @typescript-eslint/no-unsafe-type-assertion, @typescript-eslint/unbound-method, unicorn/consistent-function-scoping */
import { afterEach, describe, expect, it } from 'bun:test'

import { asDomContainer, DomDnd } from '@unidnd/dom'
import type { AcceptCheck, DropEvent } from '@unidnd/dom'
import { flushSync, mount, unmount } from 'svelte'

import Host from './fixtures/Host.svelte'
import NoProvider from './fixtures/NoProvider.svelte'
import Optional from './fixtures/Optional.svelte'
import Outside from './fixtures/Outside.svelte'

const FAST = { drop: 0, return: 0, slotCollapse: 0, keyboardFlight: 0, layout: 0 }
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const mounted: ReturnType<typeof mount>[] = []
const created: DomDnd[] = []

function render(
	props: Record<string, unknown> = {},
	dnd = new DomDnd({ autoScroll: false, animation: FAST })
) {
	created.push(dnd)
	const app = mount(Host, {
		target: document.body,
		props: { initial: { dnd, ...props } }
	}) as unknown as {
		update(next: Record<string, unknown>): void
	}
	mounted.push(app as ReturnType<typeof mount>)
	flushSync()
	return {
		dnd,
		app,
		update(next: Record<string, unknown>) {
			app.update(next)
			flushSync()
		}
	}
}

const items = () => [...document.querySelectorAll<HTMLElement>('[data-unidnd-item]')]
const ids = () => items().map((el) => el.dataset.unidndItem)
const status = () => document.querySelector('[data-testid="status"]')?.textContent
const live = () => document.querySelector('[aria-live]')?.textContent
const domContainer = (dnd: DomDnd, id: string) => {
	const container = dnd.manager.getContainer(id)
	if (!container) throw new Error(`no container ${id}`)
	return asDomContainer(container)
}

function key(target: Element, name: string) {
	target.dispatchEvent(
		new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })
	)
	flushSync()
}

afterEach(() => {
	for (const app of mounted.splice(0)) void unmount(app)
	for (const dnd of created.splice(0)) dnd.destroy()
	document.body.innerHTML = ''
	document.head.innerHTML = ''
})

describe('DndProvider', () => {
	it('renders the children and a live region for screen readers', () => {
		render()
		expect(items()).toHaveLength(3)
		const region = document.querySelector('[aria-live]')
		expect(region?.getAttribute('aria-live')).toBe('assertive')
		expect(region?.getAttribute('aria-atomic')).toBe('true')
		expect(region?.textContent).toBe('')
	})

	it('does not destroy a dnd that the user gave', () => {
		const given = new DomDnd({ autoScroll: false })
		const { app } = render({}, given)
		void unmount(app as ReturnType<typeof mount>)
		mounted.length = 0
		given.manager.registerItem({
			id: 'late',
			type: undefined,
			data: undefined,
			containerId: () => 'x',
			disabled: () => false
		})
		expect(given.manager.getItem('late')).toBeDefined()
	})

	it('shows no ghost snippet until a drag runs', () => {
		render({ showGhost: true })
		expect(document.querySelector('.custom-ghost')).toBeNull()
	})
})

describe('Droppable', () => {
	it('renders one element with the container id and passes the other attributes', () => {
		render()
		const el = document.querySelector('[data-unidnd-container="list"]')
		expect(el?.classList.contains('column')).toBe(true)
		expect(el?.getAttribute('data-testid')).toBe('list')
	})

	it('registers the container with its element, and removes it on unmount', () => {
		const { dnd, app } = render()
		expect(domContainer(dnd, 'list').element).toBe(
			document.querySelector('[data-unidnd-container="list"]') ?? undefined
		)
		void unmount(app as ReturnType<typeof mount>)
		mounted.length = 0
		expect(dnd.manager.getContainer('list')).toBeUndefined()
	})

	it('follows a change of the accepts rule', () => {
		const { dnd, update } = render({ accepts: 'card' })
		const info = (type?: string) => ({ id: 'x', type, data: undefined })
		const check = (item: ReturnType<typeof info>): AcceptCheck => ({
			item,
			from: { kind: 'list', containerId: 'o', place: null, data: undefined },
			to: { containerId: 'list', data: undefined }
		})
		expect(domContainer(dnd, 'list').accepts(check(info('card')))).toBe(true)
		expect(domContainer(dnd, 'list').accepts(check(info('note')))).toBe(false)
		update({ accepts: 'note' })
		expect(domContainer(dnd, 'list').accepts(check(info('note')))).toBe(true)
	})

	it('throws a clear error outside a provider', () => {
		expect(() => mount(NoProvider, { target: document.body })).toThrow(
			'Put this component inside <DndProvider>'
		)
	})

	it('gives undefined from tryGetDnd outside a provider', () => {
		mounted.push(mount(Optional, { target: document.body }))
		expect(document.querySelector('[data-testid="optional"]')?.textContent).toBe('outside')
	})
})

describe('Draggable', () => {
	it('renders a slot with a focusable button that describes itself', () => {
		render()
		const [first] = items()
		expect(first?.getAttribute('role')).toBe('button')
		expect(first?.getAttribute('tabindex')).toBe('0')
		expect(first?.getAttribute('aria-roledescription')).toBe('draggable')
		expect(first?.getAttribute('aria-disabled')).toBe('false')
		expect(first?.parentElement?.hasAttribute('data-unidnd-slot')).toBe(true)
		expect(first?.classList.contains('card')).toBe(true)
	})

	it('registers each item with its id, index, slot and content', () => {
		const { dnd } = render()
		const dom = [...domContainer(dnd, 'list').items.values()]
		expect(dom.map((i) => [i.id, i.index])).toEqual([
			['a', 0],
			['b', 1],
			['c', 2]
		])
		expect(dom[0]?.content).toBe(items()[0])
		expect(dom[0]?.element).toBe(items()[0]?.parentElement)
	})

	it('a disabled item is out of the tab order and says so', () => {
		render({ disabled: true })
		const [first] = items()
		expect(first?.getAttribute('tabindex')).toBe('-1')
		expect(first?.getAttribute('aria-disabled')).toBe('true')
	})

	it('canDrag false marks the items as disabled, and inside does not', () => {
		render({ canDrag: false })
		expect(items()[0]?.getAttribute('aria-disabled')).toBe('true')
		expect(items()[0]?.getAttribute('tabindex')).toBe('-1')
	})

	it('canDrag inside keeps the items draggable', () => {
		render({ canDrag: 'inside' })
		expect(items()[0]?.getAttribute('aria-disabled')).toBe('false')
		expect(items()[0]?.getAttribute('tabindex')).toBe('0')
	})

	it('a canDrag function decides for each item', () => {
		render({ canDrag: ({ item }: { item: { id: string } }) => item.id !== 'a' })
		expect(items().map((el) => el.getAttribute('aria-disabled'))).toEqual([
			'true',
			'false',
			'false'
		])
	})

	it('disabled and type follow the props after the first render', () => {
		const { dnd, update } = render()
		const first = () => domContainer(dnd, 'list').items.get('a')
		expect(first()?.options.disabled).toBe(false)
		update({ disabled: true, type: 'card' })
		expect(first()?.options.disabled).toBe(true)
		expect(first()?.type).toBe('card')
		expect(items()[0]?.getAttribute('aria-disabled')).toBe('true')
	})

	it('removing an item from the list unregisters it, and adding one registers it', () => {
		const { dnd, update } = render()
		update({ items: ['a', 'c'] })
		expect([...domContainer(dnd, 'list').items.keys()]).toEqual(['a', 'c'])
		expect(ids()).toEqual(['a', 'c'])
		update({ items: ['a', 'x', 'c'] })
		expect([...domContainer(dnd, 'list').items.keys()].toSorted()).toEqual(['a', 'c', 'x'])
	})

	it('a reorder changes the index of the items, and keeps the same registered items', () => {
		const { dnd, update } = render()
		const before = domContainer(dnd, 'list').items.get('a')
		update({ items: ['c', 'a', 'b'] })
		const container = domContainer(dnd, 'list')
		expect(container.sortedItems().map((i) => i.id)).toEqual(['c', 'a', 'b'])
		expect(container.items.get('a')).toBe(before)
	})

	it('throws outside a droppable', () => {
		expect(() => mount(Outside, { target: document.body })).toThrow()
	})
})

describe('a keyboard drag through the components', () => {
	function drag(props: Record<string, unknown> = {}) {
		const view = render(props)
		const first = items()[0]
		if (!first) throw new Error('no item')
		return { ...view, first }
	}

	it('starts on Space, shows the status and announces it', () => {
		const { first } = drag()
		expect(status()).toBe('idle')
		key(first, ' ')
		expect(status()).toBe('dragging')
		expect(live()).toBe('Started dragging item a.')
	})

	it('announces the position while the item moves', () => {
		const { first } = drag()
		key(first, ' ')
		key(first, 'ArrowDown')
		expect(live()).toBe('Item a is over list at position 2.')
	})

	it('does not drag the items of a disabled container, and marks them', () => {
		const { first } = drag({ off: true })
		expect(first.getAttribute('aria-disabled')).toBe('true')
		expect(first.getAttribute('tabindex')).toBe('-1')
		key(first, ' ')
		expect(live()).not.toBe('Started dragging item a.')
	})

	it('skips a place that canDrop rejects', () => {
		const { first } = drag({
			canDrop: ({ place }: { place: unknown }) => (place as { index: number }).index !== 1
		})
		key(first, ' ')
		key(first, 'ArrowDown')
		expect(live()).toBe('Item a is over list at position 3.')
	})

	it('drops on Space and gives the place to the droppable and to the provider', async () => {
		const results: unknown[] = []
		const provider: DropEvent[] = []
		const { first } = drag({
			ondrop: (e: { item: { id: string }; to: { place: unknown } }) =>
				results.push([e.item.id, e.to.place]),
			onprovider: (e: DropEvent) => provider.push(e)
		})
		key(first, ' ')
		key(first, 'ArrowDown')
		key(first, 'ArrowDown')
		key(first, ' ')
		await wait(40)
		expect(results).toEqual([['a', { index: 2 }]])
		expect(provider[0]?.to).toEqual({
			kind: 'list',
			containerId: 'list',
			place: { index: 2 },
			data: undefined
		})
		expect(live()).toBe('Dropped item a into list at position 3.')
		expect(status()).toBe('idle')
	})

	it('cancels on Escape and says so', async () => {
		const results: unknown[] = []
		const { first } = drag({ ondrop: (e: unknown) => results.push(e) })
		key(first, ' ')
		key(first, 'ArrowDown')
		key(first, 'Escape')
		await wait(40)
		expect(results).toEqual([])
		expect(live()).toBe('Dragging a was cancelled.')
		expect(status()).toBe('idle')
	})

	it('uses the texts of the user, and the default for the ones that are missing', () => {
		const { first } = drag({
			announcements: {
				ondragstart: ({ item }: { item: { id: string } }) => `Picked ${item.id}`
			}
		})
		key(first, ' ')
		expect(live()).toBe('Picked a')
		key(first, 'ArrowDown')
		expect(live()).toBe('Item a is over list at position 2.')
	})

	it('a disabled item does not start', () => {
		const { first } = drag({ disabled: true })
		key(first, ' ')
		expect(status()).toBe('idle')
	})

	it('draws the ghost snippet of the user during the drag, and no copy of the item', async () => {
		const { first } = drag({ showGhost: true })
		key(first, ' ')
		expect(document.querySelector('.unidnd-ghost .custom-ghost')?.textContent).toBe('a')
		expect(document.querySelectorAll('.unidnd-ghost')).toHaveLength(1)
		key(first, 'Escape')
		await wait(40)
		expect(document.querySelector('.custom-ghost')).toBeNull()
	})

	it('without a ghost snippet the dom copy of the item is the ghost', async () => {
		const { first } = drag()
		key(first, ' ')
		expect(document.querySelectorAll('.unidnd-ghost')).toHaveLength(1)
		expect(document.querySelector('.unidnd-ghost')?.textContent).toContain('a')
		key(first, 'Escape')
		await wait(40)
		expect(document.querySelector('.unidnd-ghost')).toBeNull()
	})

	it('removes the page lock and the preview when the drag ends', async () => {
		const { first } = drag()
		key(first, ' ')
		key(first, 'ArrowDown')
		expect(document.head.querySelector('style')?.textContent).toContain('grabbing')
		key(first, 'Escape')
		await wait(400)
		expect(document.querySelector('.unidnd-placeholder')).toBeNull()
		expect(document.head.innerHTML).not.toContain('grabbing')
	})
})
