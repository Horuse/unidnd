import type { Mount } from '../visuals'

/** Shows the grab cursor, blocks text selection and clears the current selection. */
export const lockPage: Mount = () => {
	const style = document.createElement('style')
	style.textContent = '* { cursor: grabbing !important; user-select: none !important; }'
	document.head.append(style)
	document.getSelection()?.removeAllRanges()
	return () => {
		style.remove()
	}
}
