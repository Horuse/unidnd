const TOKEN = /(#.*$)|("[^"]*"|'[^']*')|(&&|\|\||[|;])|(\s+)|([^\s"'|;&#]+)/y

const escape = (text: string) =>
	text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

const span = (kind: string, text: string) => `<span class="tok ${kind}">${escape(text)}</span>`

function highlightLine(line: string): string {
	let out = ''
	let position = 0
	let word = 0
	TOKEN.lastIndex = 0
	for (let match = TOKEN.exec(line); match; match = TOKEN.exec(line)) {
		position = TOKEN.lastIndex
		const [text = '', comment, string, punctuation, space, bare] = match
		if (comment) out += span('comment', comment)
		else if (string) out += span('string', string)
		else if (punctuation) {
			out += span('punctuation', punctuation)
			word = 0
		} else if (space) out += space
		else if (bare) {
			if (bare.startsWith('-')) out += span('attr_name', bare)
			else if (word === 0) out += span('function', bare)
			else if (word === 1) out += span('keyword', bare)
			else out += span(/^[@./~]/.test(bare) ? 'string' : 'identifier', bare)
			word++
		} else out += escape(text)
	}
	return position < line.length ? out + escape(line.slice(position)) : out
}

/** Highlights shell commands in the markup of the twinkleplop highlighter. */
export function highlightShell(code: string): string {
	const lines = code
		.replace(/\n$/, '')
		.split('\n')
		.map((line) => `<span class="l">${highlightLine(line)}</span>`)
	return `<pre class="twinkleplop"><code>${lines.join('\n')}</code></pre>`
}
