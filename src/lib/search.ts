export type SearchDocument = {
	id: string
	kind: 'article' | 'page'
	category: string
	title: string
	href: string
	tags: string[]
	summary: string
	content: string
}

export type SearchResult = SearchDocument & {
	excerpt: string
	score: number
}

export type HighlightPart = {
	text: string
	matched: boolean
}

export function normalizeSearchText(value: string) {
	return value.trim().toLocaleLowerCase()
}

export function isPublicBlogMetadata(item: { slug?: unknown; hidden?: boolean; redirect?: unknown }) {
	return typeof item.slug === 'string' && /^[A-Za-z0-9_-]+$/.test(item.slug) && item.hidden !== true && item.redirect === undefined
}

function occurrenceScore(value: string, query: string, weight: number) {
	const normalized = value.toLocaleLowerCase()
	const firstIndex = normalized.indexOf(query)
	if (firstIndex < 0) return 0

	let occurrences = 1
	let index = firstIndex
	while ((index = normalized.indexOf(query, index + query.length)) >= 0 && occurrences < 6) occurrences++

	return weight + (firstIndex === 0 ? weight * 0.25 : 0) + (occurrences - 1) * weight * 0.05
}

function createExcerpt(document: SearchDocument, query: string) {
	const tagText = document.tags.length > 0 ? `标签：${document.tags.join('、')}` : ''
	const matchingSource = [document.summary, document.content, tagText].find(value => value.toLocaleLowerCase().includes(query))
	const fallbackSource = document.title.toLocaleLowerCase().includes(query)
		? [document.title, document.summary || document.content].filter(Boolean).join(' — ')
		: document.summary || document.content || tagText
	const source = (matchingSource || fallbackSource).replace(/\s+/g, ' ').trim()
	if (!source) return '暂无摘要'

	const maxLength = 180
	const matchIndex = source.toLocaleLowerCase().indexOf(query)
	if (matchIndex < 0) {
		if (source.length <= maxLength) return source
		return `${source.slice(0, maxLength).trimEnd()}…`
	}

	const start = Math.max(0, matchIndex - 15)
	const end = Math.min(source.length, start + maxLength)
	return `${start > 0 ? '…' : ''}${source.slice(start, end).trim()}${end < source.length ? '…' : ''}`
}

export function searchDocuments(documents: SearchDocument[], input: string): SearchResult[] {
	const query = normalizeSearchText(input)
	if (!query) return []

	return documents
		.flatMap((document, index) => {
			const title = document.title.toLocaleLowerCase()
			const titleScore = occurrenceScore(document.title, query, 600) + (title === query ? 400 : 0)
			const tagScore = occurrenceScore(document.tags.join(' '), query, 360)
			const summaryScore = occurrenceScore(document.summary, query, 220)
			const contentScore = occurrenceScore(document.content, query, 100)
			const score = titleScore + tagScore + summaryScore + contentScore
			if (score === 0) return []

			return [{ document, index, result: { ...document, excerpt: createExcerpt(document, query), score } }]
		})
		.sort((a, b) => {
			if (a.document.kind !== b.document.kind) return a.document.kind === 'article' ? -1 : 1
			if (a.result.score !== b.result.score) return b.result.score - a.result.score
			return a.index - b.index
		})
		.map(entry => entry.result)
}

export function splitHighlightedText(text: string, input: string): HighlightPart[] {
	const query = normalizeSearchText(input)
	if (!query || !text) return [{ text, matched: false }]

	const normalized = text.toLocaleLowerCase()
	const parts: HighlightPart[] = []
	let cursor = 0
	let matchIndex = normalized.indexOf(query)

	while (matchIndex >= 0) {
		if (matchIndex > cursor) parts.push({ text: text.slice(cursor, matchIndex), matched: false })
		parts.push({ text: text.slice(matchIndex, matchIndex + query.length), matched: true })
		cursor = matchIndex + query.length
		matchIndex = normalized.indexOf(query, cursor)
	}

	if (cursor < text.length) parts.push({ text: text.slice(cursor), matched: false })
	return parts.length > 0 ? parts : [{ text, matched: false }]
}
