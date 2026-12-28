import { Marked } from 'marked'
import type { Token, Tokens } from 'marked'

const markdownParser = new Marked()

markdownParser.use({
	extensions: [
		{
			name: 'mathBlock',
			level: 'block',
			start(src: string) {
				const index = src.indexOf('$$')
				return index < 0 ? undefined : index
			},
			tokenizer(src: string) {
				const match = src.match(/^\$\$([\s\S]+?)\$\$(?:\n+|$)/)
				if (!match) return
				return { type: 'mathBlock', raw: match[0], text: match[1] }
			}
		},
		{
			name: 'mathInline',
			level: 'inline',
			start(src: string) {
				const index = src.indexOf('$')
				return index < 0 ? undefined : index
			},
			tokenizer(src: string) {
				if (src.startsWith('$$') || src.startsWith('\\$')) return
				const match = src.match(/^\$([^\n$]+?)\$/)
				if (!match || !match[1].trim()) return
				return { type: 'mathInline', raw: match[0], text: match[1] }
			}
		}
	]
})

function decodeEntities(value: string) {
	const named: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
	return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, code: string) => {
		if (code[0] !== '#') return named[code.toLocaleLowerCase()] ?? entity
		const radix = code[1]?.toLocaleLowerCase() === 'x' ? 16 : 10
		const value = Number.parseInt(code.slice(radix === 16 ? 2 : 1), radix)
		const validCodePoint = Number.isInteger(value) && value >= 0 && value <= 0x10ffff && (value < 0xd800 || value > 0xdfff)
		return validCodePoint ? String.fromCodePoint(value) : entity
	})
}

function htmlText(token: Tokens.HTML) {
	return token.raw
		.replace(/<(script|style|pre|code)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
		.replace(/<!--[\s\S]*?-->/g, ' ')
		.replace(/<[^>]+>/g, ' ')
}

function extractTokens(tokens: Token[]): string {
	return tokens
		.map(token => {
			switch (token.type) {
				case 'code':
				case 'codespan':
				case 'mathBlock':
				case 'mathInline':
					return ''
				case 'image':
					return token.text
				case 'html':
					return htmlText(token as Tokens.HTML)
				case 'br':
				case 'space':
				case 'hr':
					return '\n'
				case 'escape':
					return token.text
				case 'text':
					return 'tokens' in token && token.tokens ? extractTokens(token.tokens) : token.text
				case 'list':
					return token.items.map((item: Tokens.ListItem) => extractTokens(item.tokens)).join('\n')
				case 'table':
					return [...token.header, ...token.rows.flat()]
						.map(cell => extractTokens(cell.tokens))
						.join(' ')
				default:
					return 'tokens' in token && Array.isArray(token.tokens) ? extractTokens(token.tokens) : ''
			}
		})
		.filter(Boolean)
		.join(' ')
}

export function markdownToSearchText(markdown: string) {
	const withoutFrontmatter = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
	const tokens = markdownParser.lexer(withoutFrontmatter)
	return decodeEntities(extractTokens(tokens))
		.replace(/[\t\f\v ]+/g, ' ')
		.replace(/ *\n */g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim()
}
