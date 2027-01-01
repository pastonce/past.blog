import { Fragment, type ReactNode } from 'react'

// 白名单内联标记：**粗体**、*斜体*、~~删除线~~、++下划线++
// ** 需先于 * 匹配，避免粗体被拆成两个斜体
const INLINE_RE = /(\*\*[^*]+\*\*|~~[^~]+~~|\+\+[^+]+\+\+|\*[^*]+\*)/g

function renderInline(text: string): ReactNode[] {
	const nodes: ReactNode[] = []
	let last = 0
	let key = 0

	for (const match of text.matchAll(INLINE_RE)) {
		const index = match.index ?? 0
		if (index > last) nodes.push(<Fragment key={key++}>{text.slice(last, index)}</Fragment>)

		const token = match[0]
		if (token.startsWith('**')) {
			nodes.push(<strong key={key++}>{token.slice(2, -2)}</strong>)
		} else if (token.startsWith('~~')) {
			nodes.push(<del key={key++}>{token.slice(2, -2)}</del>)
		} else if (token.startsWith('++')) {
			nodes.push(<u key={key++}>{token.slice(2, -2)}</u>)
		} else {
			nodes.push(<em key={key++}>{token.slice(1, -1)}</em>)
		}
		last = index + token.length
	}

	if (last < text.length) nodes.push(<Fragment key={key++}>{text.slice(last)}</Fragment>)
	return nodes
}

// 只把白名单标记渲染为 React 节点，其余内容（含 HTML、URL）一律按纯文本输出，不注入任意 HTML
export function NoteText({ text }: { text: string }) {
	const paragraphs = text.split(/\n\s*\n/)

	return (
		<>
			{paragraphs.map((para, i) => (
				<p key={i} className={i > 0 ? 'mt-2' : undefined}>
					{para.split('\n').map((line, j) => (
						<Fragment key={j}>
							{j > 0 && <br />}
							{renderInline(line)}
						</Fragment>
					))}
				</p>
			))}
		</>
	)
}
