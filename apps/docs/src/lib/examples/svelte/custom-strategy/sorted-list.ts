import { asDomContainer, type ItemInfo, list, type ListTarget, type Strategy } from '@unidnd/svelte'

/**
 * A list that sorts itself. An item goes to the place that its rank gives, wherever the pointer is.
 * Every zone of the list has the same target, so the placeholder shows the real place.
 */
export function sortedList(
	rank: (data: ItemInfo['data']) => number
): Strategy<ListTarget, ListTarget> {
	const base = list()
	return {
		kind: 'sorted-list',
		createSession(context) {
			const inner = base.createSession(context)
			const container = asDomContainer(context.container)
			const ranked = (): ListTarget => ({
				index: container
					.sortedItems()
					.filter((item) => item.id !== context.item.id)
					.filter((item) => rank(item.data) < rank(context.item.data)).length
			})
			return {
				origin: () => inner.origin(),
				zones: () => {
					const target = ranked()
					return inner.zones().map((zone) => Object.assign({}, zone, { target }))
				},
				equals: (a, b) => inner.equals(a, b),
				placement: (target) => inner.placement(target),
				displacement: (target) => inner.displacement(target),
				growth: (target) => inner.growth(target),
				navigate: (current) => current ?? ranked(),
				leavesContainer: (direction) => inner.leavesContainer?.(direction) ?? false,
				leave: () => inner.leave?.() ?? null,
				result: (target) => inner.result(target),
				dispose: () => {
					inner.dispose()
				}
			}
		}
	}
}
