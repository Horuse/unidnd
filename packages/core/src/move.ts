type Identified = string | { id: string }

const idOf = (item: Identified): string => (typeof item === 'string' ? item : item.id)

/**
 * Returns a copy of `items` where the item `id` sits at `index`. The index counts after the item
 * leaves its old place. An unknown `id` returns an unchanged copy.
 */
export function moveItem<T extends Identified>(
	items: readonly T[],
	{ id, index }: { id: string; index: number }
): T[] {
	const from = items.findIndex((item) => idOf(item) === id)
	const moved = items[from]
	if (moved === undefined) return [...items]
	const next = items.toSpliced(from, 1)
	next.splice(index, 0, moved)
	return next
}

/**
 * Returns a copy of `containers` where the item `id` moves to the container `to` at `index`. An
 * unknown `id` or `to` returns an unchanged copy.
 */
export function moveBetween<T extends { id: string }>(
	containers: Readonly<Record<string, readonly T[]>>,
	{ id, to, index }: { id: string; to: string; index: number }
): Record<string, T[]> {
	const next: Record<string, T[]> = {}
	let moved: T | undefined
	for (const [key, items] of Object.entries(containers)) {
		moved ??= items.find((item) => item.id === id)
		next[key] = items.filter((item) => item.id !== id)
	}
	const target = next[to]
	if (!target || !moved)
		return Object.fromEntries(Object.entries(containers).map(([k, v]) => [k, [...v]]))
	target.splice(index, 0, moved)
	return next
}
