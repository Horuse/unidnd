import { StyleGuard } from '../style-guard'
import type { Mount } from '../visuals'

/** Makes the dragged element invisible. The ghost shows it. */
export const hideSource: Mount = ({ dragged }) => {
	const guard = new StyleGuard()
	if (dragged) guard.set(dragged.content, 'opacity', '0')
	return () => {
		guard.restore()
	}
}
