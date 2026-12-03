import type { Strategy, StrategySession, Zone } from '@unidnd/core'

import { asDomContainer } from '../entities'
import { viewportRect } from '../measure'

/** The whole container is one drop target, for example a trash zone. The drop result is `true`. */
export function target(): Strategy<true, true> {
	return {
		kind: 'target',
		createSession(context): StrategySession<true, true> {
			const container = asDomContainer(context.container)
			return {
				origin: () => null,
				zones: (): Zone<true>[] => [
					{
						containerId: container.id,
						target: true,
						rect: viewportRect(container.element)
					}
				],
				equals: () => true,
				placement: (t) => {
					if (!t) return null
					const r = viewportRect(container.element)
					const { width, height } = context.rect
					return {
						rect: {
							x: r.x + (r.width - width) / 2,
							y: r.y + (r.height - height) / 2,
							width,
							height
						}
					}
				},
				displacement: () => new Map(),
				growth: () => null,
				navigate: (current) => (current || context.isOrigin ? null : true),
				leavesContainer: () => true,
				result: () => true,
				dispose: () => {
					/* Nothing to release. */
				}
			}
		}
	}
}
