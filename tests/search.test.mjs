import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import ts from 'typescript'

const root = fileURLToPath(new URL('..', import.meta.url))

const moduleUrls = new Map()

function typeScriptDataUrl(relativePath) {
	if (moduleUrls.has(relativePath)) return moduleUrls.get(relativePath)
	let source = readFileSync(path.join(root, relativePath), 'utf8')
	source = source.replace(/import\s+(\w+)\s+from\s+'@\/([^']+\.json)'/g, (_, name, jsonPath) => {
		const json = JSON.parse(readFileSync(path.join(root, 'src', jsonPath), 'utf8'))
		return `const ${name} = ${JSON.stringify(json)}`
	})
	for (const alias of ['search', 'markdown-to-search-text']) {
		const specifier = `@/lib/${alias}`
		if (source.includes(`'${specifier}'`)) {
			source = source.replaceAll(`'${specifier}'`, `'${typeScriptDataUrl(`src/lib/${alias}.ts`)}'`)
		}
	}
	if (relativePath.includes('markdown-to-search-text')) {
		source = source.replace("from 'marked'", `from '${import.meta.resolve('marked')}'`)
	}
	const output = ts.transpileModule(source, {
		compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
	}).outputText
	const url = `data:text/javascript;base64,${Buffer.from(output).toString('base64')}`
	moduleUrls.set(relativePath, url)
	return url
}

async function importTypeScript(relativePath) {
	return import(typeScriptDataUrl(relativePath))
}

const { isPublicBlogMetadata, searchDocuments, splitHighlightedText } = await importTypeScript('src/lib/search.ts')
const { markdownToSearchText } = await importTypeScript('src/lib/markdown-to-search-text.ts')
const { buildSearchIndex } = await importTypeScript('src/lib/build-search-index.ts')

function document(id, overrides = {}) {
	return {
		id,
		kind: 'article',
		category: '测试',
		title: id,
		href: `/blog/${id}`,
		tags: [],
		summary: '',
		content: '',
		...overrides
	}
}

test('中文按子串匹配，英文忽略大小写', () => {
	const documents = [document('chinese', { content: '这是一段中文检索语料' }), document('english', { title: 'Learning Rust' })]
	assert.equal(searchDocuments(documents, '文检索')[0].id, 'chinese')
	assert.equal(searchDocuments(documents, 'rUsT')[0].id, 'english')
	assert.deepEqual(searchDocuments(documents, '   '), [])
})

test('文章优先于非文章，即使非文章标题命中', () => {
	const results = searchDocuments(
		[
			document('page', { kind: 'page', title: '独特检索词', href: '/projects' }),
			document('article', { content: '正文包含独特检索词' })
		],
		'独特检索词'
	)
	assert.deepEqual(results.map(result => result.id), ['article', 'page'])
	assert.ok(results[1].excerpt.includes('独特检索词'))
})

test('同类文章按标题、标签、摘要、正文相关度排序，同分保持原顺序', () => {
	const results = searchDocuments(
		[
			document('body-first', { content: 'needle' }),
			document('body-second', { content: 'needle' }),
			document('summary', { summary: 'needle' }),
			document('tag', { tags: ['needle'] }),
			document('title', { title: 'Needle guide' })
		],
		'needle'
	)
	assert.deepEqual(results.map(result => result.id), ['title', 'tag', 'summary', 'body-first', 'body-second'])
})

test('仅正文命中和非文章命中均生成带关键词的摘要，命中前最多保留约 15 字符', () => {
	const [article] = searchDocuments([document('body', { content: `开头 ${'内容'.repeat(80)} 正文暗号 结尾` })], '正文暗号')
	assert.ok(article.excerpt.includes('正文暗号'))
	const articlePrefix = article.excerpt.slice(0, article.excerpt.indexOf('正文暗号')).replace(/^…/, '')
	assert.ok(articlePrefix.length <= 15)

	const [shortSummary] = searchDocuments([document('short', { summary: '这是一个长度超过十五个字符但仍属短摘要的末尾命中词' })], '命中词')
	const summaryPrefix = shortSummary.excerpt.slice(0, shortSummary.excerpt.indexOf('命中词')).replace(/^…/, '')
	assert.ok(summaryPrefix.length <= 15)

	const [page] = searchDocuments([document('project', { kind: 'page', title: '我的项目', content: 'Pixel Motion 支持像素绘画' })], '像素')
	assert.ok(page.excerpt.includes('像素'))
})

test('高亮拆分保留原始文本，不需要 HTML 注入', () => {
	const parts = splitHighlightedText('<Rust> 与 rust', 'RUST')
	assert.equal(parts.map(part => part.text).join(''), '<Rust> 与 rust')
	assert.deepEqual(parts.filter(part => part.matched).map(part => part.text), ['Rust', 'rust'])
})

test('Markdown 仅提取可见正文，排除公式、代码、标签、链接地址和 frontmatter', () => {
	const text = markdownToSearchText(`---
private: frontmatterSecret
---
# 可见标题
正文有 **粗体** 和 [链接文字](https://example.com/private-url)。
行内代码已被排除：\`inlineCodeSecret\`。

\`\`\`js
const blockCodeSecret = true
\`\`\`

$$
blockMathSecret
$$

行内公式 $inlineMathSecret$ 后继续。
![图片说明](image.png)
<span>行内 HTML 文本</span>
<figure><figcaption>HTML 图片说明</figcaption></figure>
<script>scriptSecret</script>`)

	for (const visible of ['可见标题', '正文有', '粗体', '链接文字', '图片说明', '行内 HTML 文本', 'HTML 图片说明', '后继续']) {
		assert.ok(text.includes(visible), `缺少可见文本：${visible}`)
	}
	for (const excluded of ['frontmatterSecret', 'inlineCodeSecret', 'blockCodeSecret', 'blockMathSecret', 'inlineMathSecret', 'scriptSecret', 'private-url', '<span>']) {
		assert.ok(!text.includes(excluded), `不应索引：${excluded}`)
	}
})

test('数字 HTML 实体仅解码合法 Unicode 码点', () => {
	assert.doesNotThrow(() => markdownToSearchText('合法 &#65; &#x42;，非法 &#x110000; &#xD800;'))
	const text = markdownToSearchText('合法 &#65; &#x42;，非法 &#x110000; &#xD800;')
	assert.ok(text.includes('合法 A B'))
	assert.ok(text.includes('&#x110000;'))
	assert.ok(text.includes('&#xD800;'))
})

test('隐藏、重定向和非法 slug 不进入公开文章候选', () => {
	assert.equal(isPublicBlogMetadata({ slug: 'public', hidden: false }), true)
	assert.equal(isPublicBlogMetadata({ slug: 'hidden', hidden: true }), false)
	assert.equal(isPublicBlogMetadata({ slug: 'old', redirect: 'new' }), false)
	assert.equal(isPublicBlogMetadata({ slug: '../private' }), false)
})

function expectedPublicArticleSlugs() {
	const blogsRoot = path.join(root, 'public/blogs')
	const index = JSON.parse(readFileSync(path.join(blogsRoot, 'index.json'), 'utf8'))
	const directoryNames = readdirSync(blogsRoot, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name)
	const candidates = new Set()
	const seenDirectories = new Set()
	for (const item of index) {
		if (!isPublicBlogMetadata(item) || candidates.has(item.slug)) continue
		const exactMatch = directoryNames.find(name => name === item.slug)
		const caseInsensitiveMatches = directoryNames.filter(name => name.toLowerCase() === item.slug.toLowerCase())
		const directoryName = exactMatch ?? (caseInsensitiveMatches.length === 1 ? caseInsensitiveMatches[0] : undefined)
		if (!directoryName || seenDirectories.has(directoryName)) continue
		const directory = path.join(blogsRoot, directoryName)
		const configPath = path.join(directory, 'config.json')
		const config = existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : {}
		if (!isPublicBlogMetadata({ slug: item.slug, hidden: config.hidden ?? item.hidden, redirect: config.redirect })) continue
		if (existsSync(path.join(directory, 'index.md'))) {
			candidates.add(item.slug)
			seenDirectories.add(directoryName)
		}
	}
	return candidates
}

test('真实文章语料可检索正文且不泄露被排除文章元数据', () => {
	const index = JSON.parse(readFileSync(path.join(root, 'public/blogs/index.json'), 'utf8'))
	const candidates = expectedPublicArticleSlugs()
	assert.ok(candidates.size > 0)
	const excludedSlugs = index.map(item => item.slug).filter(slug => !candidates.has(slug))
	for (const slug of excludedSlugs) assert.equal(candidates.has(slug), false)

	const markdown = readFileSync(path.join(root, 'public/blogs/first-article/index.md'), 'utf8')
	const text = markdownToSearchText(markdown)
	assert.ok(text.includes('没有付诸实践'))
	assert.ok(text.includes('开源 blog 项目'))
	assert.ok(!text.includes('bilibili.com'))
})

test('索引 slug 与实际目录大小写不同时使用真实目录并排除隐藏文章', async t => {
	const temporaryRoot = mkdtempSync(path.join(tmpdir(), 'past-blog-search-'))
	t.after(() => rmSync(temporaryRoot, { recursive: true, force: true }))
	const blogsRoot = path.join(temporaryRoot, 'public/blogs')
	const visibleDirectory = path.join(blogsRoot, 'container-list')
	const hiddenDirectory = path.join(blogsRoot, 'hidden-entry')
	mkdirSync(visibleDirectory, { recursive: true })
	mkdirSync(hiddenDirectory, { recursive: true })
	writeFileSync(
		path.join(blogsRoot, 'index.json'),
		JSON.stringify([
			{ slug: 'Container-list', title: '容器列表' },
			{ slug: 'Hidden-entry', title: '隐藏文章' }
		])
	)
	writeFileSync(path.join(visibleDirectory, 'index.md'), '# 容器列表\n容器正文')
	writeFileSync(path.join(hiddenDirectory, 'index.md'), '# 隐藏文章\n隐藏正文')
	writeFileSync(path.join(hiddenDirectory, 'config.json'), JSON.stringify({ hidden: true }))

	const documents = await buildSearchIndex(temporaryRoot)
	const articles = documents.filter(document => document.kind === 'article')
	assert.equal(articles.length, 1)
	assert.equal(articles[0].id, 'article:Container-list')
	assert.equal(articles[0].href, '/blog/container-list')
	assert.ok(articles[0].content.includes('容器正文'))
	assert.equal(articles.some(document => document.id === 'article:Hidden-entry'), false)
})

test('真实静态索引覆盖全部公开文章和主要页面，且链接唯一', async t => {
	const documents = await buildSearchIndex(root)
	const articles = documents.filter(document => document.kind === 'article')
	const pages = documents.filter(document => document.kind === 'page')
	const expectedArticles = expectedPublicArticleSlugs()
	const blogIndex = JSON.parse(readFileSync(path.join(root, 'public/blogs/index.json'), 'utf8'))
	const excludedSlugs = blogIndex.map(item => item.slug).filter(slug => !expectedArticles.has(slug))
	assert.equal(articles.length, expectedArticles.size)
	assert.deepEqual(articles.map(document => document.id).sort(), [...expectedArticles].map(slug => `article:${slug}`).sort())
	for (const slug of excludedSlugs) assert.equal(articles.some(document => document.id === `article:${slug}`), false)
	assert.equal(new Set(documents.map(document => document.id)).size, documents.length)
	assert.equal(new Set(documents.map(document => document.href)).size, documents.length)
	for (const href of ['/', '/blog', '/projects', '/about', '/share', '/bloggers', '/pictures', '/snippets', '/status', '/image-toolbox', '/wuthering-waves', '/clock', '/svgs']) {
		assert.ok(pages.some(document => document.href === href), `缺少公开页面：${href}`)
	}
	for (const [href, title, visibleText] of [
		['/status', 'Now', '历史时间线'],
		['/image-toolbox', 'PNG / JPG 转 WEBP', '一键转换下载'],
		['/wuthering-waves', '鸣潮 · 抽卡记录分析', '保底次数'],
		['/clock', '时钟', '计时器'],
		['/svgs', 'SVG Gallery', 'Click to copy import command']
	]) {
		const page = pages.find(document => document.href === href)
		assert.ok(page.title.includes(title), `公开页面标题不符：${href}`)
		assert.ok(page.content.includes(visibleText), `公开页面缺少可见介绍词：${href}`)
	}
	for (const document of documents) {
		assert.ok(document.href.startsWith('/'))
		assert.ok(!document.href.startsWith('/write'))
	}
	for (const document of pages.filter(document => ['page:projects', 'page:share', 'page:bloggers'].includes(document.id))) {
		for (const value of [document.title, document.summary, document.content, ...document.tags]) {
			assert.ok(!value.includes('undefined'), `可选字段缺失不应产生 undefined：${document.id}`)
		}
	}
	assert.ok(searchDocuments(documents, '没有付诸实践').some(document => document.id === 'article:first-article'))
	t.diagnostic(`索引覆盖：${articles.length} 篇文章，${pages.length} 个主要公开页面，共 ${documents.length} 条`)
})
