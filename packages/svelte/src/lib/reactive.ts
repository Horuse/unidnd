import { subscribe } from '@unidnd/core'
import { createSubscriber } from 'svelte/reactivity'

/** A Svelte-reactive view of a value that signals give. */
export interface Reactive<T> {
	readonly current: T
}

/** Makes `read` reactive in Svelte effects and templates. `read` can read any `@unidnd/core` signal. */
export function reactive<T>(read: () => T): Reactive<T> {
	const track = createSubscriber((update) => subscribe(read, update))
	return {
		get current() {
			track()
			return read()
		}
	}
}
