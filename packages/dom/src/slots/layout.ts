import type { Layout } from '../visuals'

/**
 * FLIP: measures the items, lets `apply` change the layout, puts each item back at its old place
 * with a transform, and removes the transform with a transition.
 */
export const flipLayout: Layout = async ({ items, current, apply, morph, timing }) => {
	const before = new Map(
		items.map((i) => [
			i.id,
			{ rect: i.content.getBoundingClientRect(), classes: Array.from(i.content.classList) }
		])
	)
	const patched: { element: HTMLElement; added: string[] }[] = []
	try {
		await apply()
		for (const item of current()) {
			const old = before.get(item.id)
			if (!old) continue
			const element = item.content
			const now = element.getBoundingClientRect()
			const dx = old.rect.left - now.left
			const dy = old.rect.top - now.top
			let added: string[] = []
			if (morph) {
				const present = new Set(element.classList)
				added = old.classes.filter((c) => !present.has(c))
				for (const c of added) element.classList.add(c)
			}
			if (dx === 0 && dy === 0 && added.length === 0) continue
			element.style.transition = 'none'
			if (dx !== 0 || dy !== 0) element.style.transform = `translate(${dx}px, ${dy}px)`
			patched.push({ element, added })
		}
		if (patched.length === 0) return
		await new Promise<void>((resolve) => {
			requestAnimationFrame(() => {
				requestAnimationFrame(() => {
					resolve()
				})
			})
		})
		const property = morph ? 'all' : 'transform'
		for (const { element, added } of patched) {
			element.style.transition = `${property} ${timing.duration}ms ${timing.easing}`
			element.style.transform = ''
			for (const c of added) element.classList.remove(c)
		}
		await new Promise<void>((resolve) => setTimeout(resolve, timing.duration + 50))
	} finally {
		for (const { element, added } of patched) {
			element.style.transition = ''
			for (const c of added) element.classList.remove(c)
		}
	}
}

/**
 * Same as `flipLayout`, but moves copies of the items in a fixed layer on the body. A parent with
 * `overflow` does not clip the copies. The copies come from the DOM after `apply`, so the last
 * frame is the real item. A style rule that depends on an ancestor does not match in the copy.
 */
export const overlayLayout: Layout = async ({ items, current, apply, timing }) => {
	const before = new Map(items.map((i) => [i.id, i.content.getBoundingClientRect()]))
	const hidden: { element: HTMLElement; visibility: string }[] = []
	const layer = document.createElement('div')
	layer.setAttribute('aria-hidden', 'true')
	Object.assign(layer.style, {
		position: 'fixed',
		inset: '0',
		pointerEvents: 'none',
		zIndex: '9999'
	})
	const copies: HTMLElement[] = []
	try {
		await apply()
		for (const item of current()) {
			const old = before.get(item.id)
			if (!old) continue
			const element = item.content
			const now = element.getBoundingClientRect()
			const dx = old.left - now.left
			const dy = old.top - now.top
			if (dx === 0 && dy === 0) continue
			const copy = element.cloneNode(true)
			if (!(copy instanceof HTMLElement)) continue
			copy.removeAttribute('id')
			Object.assign(copy.style, {
				position: 'fixed',
				margin: '0',
				boxSizing: 'border-box',
				left: `${now.left}px`,
				top: `${now.top}px`,
				width: `${now.width}px`,
				height: `${now.height}px`,
				transition: 'none',
				transform: `translate(${dx}px, ${dy}px)`
			})
			layer.append(copy)
			copies.push(copy)
			hidden.push({ element, visibility: element.style.visibility })
		}
		if (copies.length === 0) return
		document.body.append(layer)
		for (const { element } of hidden) element.style.visibility = 'hidden'
		await new Promise<void>((resolve) => {
			requestAnimationFrame(() => {
				requestAnimationFrame(() => {
					resolve()
				})
			})
		})
		for (const copy of copies) {
			copy.style.transition = `transform ${timing.duration}ms ${timing.easing}`
			copy.style.transform = ''
		}
		await new Promise<void>((resolve) => setTimeout(resolve, timing.duration + 50))
	} finally {
		layer.remove()
		for (const { element, visibility } of hidden) element.style.visibility = visibility
	}
}
