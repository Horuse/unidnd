export type Listener<T> = (event: T) => void

function reportListenerError(error: unknown): void {
	if (typeof reportError === 'function') reportError(error)
	// eslint-disable-next-line no-console
	else console.error(error)
}

/** Typed event emitter. `Events` maps each event name to its payload type. */
export class Emitter<Events extends object> {
	#listeners: { [K in keyof Events]?: Set<Listener<Events[K]>> } = {}
	readonly #onError: (error: unknown) => void

	/**
	 * `onError` receives the error of a listener. The default reports it with `reportError`, or
	 * with `console.error` where `reportError` does not exist.
	 */
	constructor(onError: (error: unknown) => void = reportListenerError) {
		this.#onError = onError
	}

	/** Adds `listener` for `name`. Returns a function that removes it. */
	on<K extends keyof Events>(name: K, listener: Listener<Events[K]>): () => void {
		const set = (this.#listeners[name] ??= new Set())
		set.add(listener)
		return () => {
			set.delete(listener)
		}
	}

	/** Calls each listener. An error in one listener does not stop the others or the caller. */
	emit<K extends keyof Events>(name: K, event: Events[K]): void {
		const set = this.#listeners[name]
		if (!set) return
		for (const listener of [...set]) {
			try {
				listener(event)
			} catch (error) {
				this.#onError(error)
			}
		}
	}

	clear(): void {
		this.#listeners = {}
	}
}
