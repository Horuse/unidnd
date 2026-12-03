import type { Framework } from '../nav'
import { exampleFor as svelteExampleFor, examples as svelteExamples } from './svelte'
import { exampleFor as typescriptExampleFor, examples as typescriptExamples } from './ts'

export function examplesOf(framework: Framework) {
	return framework === 'svelte' ? svelteExamples : typescriptExamples
}

export { svelteExampleFor, typescriptExampleFor }
