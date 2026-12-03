import {
	computed as alienComputed,
	effect as alienEffect,
	endBatch,
	setActiveSub,
	signal as alienSignal,
	startBatch
} from 'alien-signals'

/** A value that you can read and that tracks its readers. */
export interface ReadonlySignal<T> {
	readonly value: T
	/** Returns the value and does not track the read. */
	peek(): T
}

/** A value that you can read and write. */
export interface Signal<T> extends ReadonlySignal<T> {
	value: T
}

class WritableSignal<T> implements Signal<T> {
	readonly #node: { (): T; (value: T): void }

	constructor(initial: T) {
		this.#node = alienSignal(initial)
	}

	get value(): T {
		return this.#node()
	}

	set value(next: T) {
		this.#node(next)
	}

	peek(): T {
		return untracked(() => this.#node())
	}
}

class ComputedSignal<T> implements ReadonlySignal<T> {
	readonly #node: () => T

	constructor(getter: () => T) {
		this.#node = alienComputed(getter)
	}

	get value(): T {
		return this.#node()
	}

	peek(): T {
		return untracked(() => this.#node())
	}
}

export function signal<T>(initial: T): Signal<T> {
	return new WritableSignal(initial)
}

/** Creates a value that `getter` calculates again when a signal it reads changes. */
export function computed<T>(getter: () => T): ReadonlySignal<T> {
	return new ComputedSignal(getter)
}

/**
 * Runs `fn` now and again each time a signal it reads changes. `fn` can return a cleanup function.
 * Returns a function that stops the effect.
 */
export type Cleanup = () => void

export function effect(fn: () => Cleanup | undefined): Cleanup {
	return alienEffect(fn)
}

/** Runs `fn` and sends all signal changes to readers one time, at the end. */
export function batch<T>(fn: () => T): T {
	startBatch()
	try {
		return fn()
	} finally {
		endBatch()
	}
}

/** Runs `fn` and does not track the signals that it reads. */
export function untracked<T>(fn: () => T): T {
	const previous = setActiveSub(undefined)
	try {
		return fn()
	} finally {
		setActiveSub(previous)
	}
}

/**
 * Calls `listener` each time the value of `read` changes. The first call is not immediate.
 * Framework adapters use this to connect signals to their own reactivity. Returns a function that
 * stops the subscription.
 */
export function subscribe<T>(read: () => T, listener: (value: T) => void): () => void {
	let first = true
	return effect(() => {
		const value = read()
		if (first) {
			first = false
			return
		}
		untracked(() => {
			listener(value)
		})
	})
}
