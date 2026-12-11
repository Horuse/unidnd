import type { Cell, IndexPlace } from '@unidnd/core'

declare module '@unidnd/core' {
	interface StrategyTypes {
		list: IndexPlace
		grid: IndexPlace
		freeGrid: Cell
		target: true
	}
}
