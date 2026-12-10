import type { Cell, ListTarget } from '@unidnd/core'

declare module '@unidnd/core' {
	interface StrategyTypes {
		list: { target: ListTarget; result: ListTarget }
		grid: { target: ListTarget; result: ListTarget }
		'free-grid': { target: Cell; result: Cell }
		target: { target: true; result: true }
	}
}
