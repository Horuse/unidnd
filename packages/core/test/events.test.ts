import { describe, expect, it } from 'bun:test'

import { Emitter } from '../src/events'

interface Events {
	drop: { id: string }
	cancel: undefined
}

describe('Emitter', () => {
	it('calls listeners and removes them', () => {
		const emitter = new Emitter<Events>()
		const seen: string[] = []
		const off = emitter.on('drop', ({ id }) => {
			seen.push(id)
		})
		emitter.emit('drop', { id: 'a' })
		off()
		emitter.emit('drop', { id: 'b' })
		expect(seen).toEqual(['a'])
	})

	it('a listener can remove itself while the emitter runs', () => {
		const emitter = new Emitter<Events>()
		let calls = 0
		const off = emitter.on('cancel', () => {
			calls++
			off()
		})
		emitter.on('cancel', () => {
			calls++
		})
		emitter.emit('cancel', undefined)
		emitter.emit('cancel', undefined)
		expect(calls).toBe(3)
	})
})

describe('Emitter edges', () => {
	it('emit without listeners does nothing', () => {
		expect(() => {
			new Emitter<Events>().emit('drop', { id: 'x' })
		}).not.toThrow()
	})

	it('clear removes every listener', () => {
		const emitter = new Emitter<Events>()
		let calls = 0
		emitter.on('drop', () => {
			calls++
		})
		emitter.clear()
		emitter.emit('drop', { id: 'a' })
		expect(calls).toBe(0)
	})

	it('a listener that is added during emit waits for the next emit', () => {
		const emitter = new Emitter<Events>()
		const seen: string[] = []
		emitter.on('drop', () => {
			seen.push('first')
			emitter.on('drop', () => {
				seen.push('late')
			})
		})
		emitter.emit('drop', { id: 'a' })
		expect(seen).toEqual(['first'])
	})

	it('the same function added twice is one subscription', () => {
		const emitter = new Emitter<Events>()
		let calls = 0
		const listener = () => {
			calls++
		}
		emitter.on('drop', listener)
		emitter.on('drop', listener)
		emitter.emit('drop', { id: 'a' })
		expect(calls).toBe(1)
	})

	it('a listener that throws does not stop the rest, and the error is reported', () => {
		const errors: unknown[] = []
		const emitter = new Emitter<Events>((error) => errors.push(error))
		let reached = false
		emitter.on('drop', () => {
			throw new Error('boom')
		})
		emitter.on('drop', () => {
			reached = true
		})
		expect(() => {
			emitter.emit('drop', { id: 'a' })
		}).not.toThrow()
		expect(reached).toBe(true)
		expect(errors).toHaveLength(1)
	})
})
