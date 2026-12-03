/** @param {{ filename: string }} file */
function runes({ filename }) {
	return filename.split(/[/\\]/).includes('node_modules') ? undefined : true
}

export default { compilerOptions: { runes } }
