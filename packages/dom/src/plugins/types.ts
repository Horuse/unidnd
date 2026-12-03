import type { DomDnd } from '../dnd'

/** Extends a `DomDnd`. Returns a function that removes the extension. */
export type Plugin = (dnd: DomDnd) => () => void
