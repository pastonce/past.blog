import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import aboutData from '@/app/about/list.json'
import bloggers from '@/app/bloggers/list.json'
import pictures from '@/app/pictures/list.json'
import projects from '@/app/projects/list.json'
import shares from '@/app/share/list.json'
import snippets from '@/app/snippets/list.json'
import siteContent from '@/config/site-content.json'
import { isPublicBlogMetadata, type SearchDocument } from '@/lib/search'
import { markdownToSearchText } from '@/lib/markdown-to-search-text'

type BlogIndexEntry = {
	slug: string
	title: string
	tags?: string[]
	summary?: string
	hidden?: boolean
	category?: string
	redirect?: string
}

type BlogVisibility = {
	hidden?: boolean
	redirect?: string
}

function text(value: unknown) {
	if (typeof value === 'string') return value.trim()
	if (typeof value === 'number') return String(value)
	return ''
}

function textList(value: unknown) {
	return Array.isArray(value) ? value.map(text).filter(Boolean) : []
}

function joinText(...values: unknown[]) {
	return values.map(text).filter(Boolean).join(' ')
}

function unique(values: unknown[]) {
	return [...new Set(values.map(text).filter(Boolean))]
}

function pageDocument(id: string, category: string, title: string, href: string, content: string, summary = '', tags: string[] = []): SearchDocument {
	return { id, kind: 'page', category, title, href, tags: unique(tags), summary: summary.trim(), content: content.trim() }
}

async function readBlogVisibility(directory: string): Promise<BlogVisibility> {
	try {
		return JSON.parse(await readFile(path.join(directory, 'config.json'), 'utf8')) as BlogVisibility
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {}
		throw error
	}
}

export async function buildSearchIndex(root = process.cwd()): Promise<SearchDocument[]> {
	const blogsRoot = path.join(root, 'public', 'blogs')
	const index = JSON.parse(await readFile(path.join(blogsRoot, 'index.json'), 'utf8')) as BlogIndexEntry[]
	const documents: SearchDocument[] = []
	const seenSlugs = new Set<string>()
	const seenDirectories = new Set<string>()
	const directoryNames = (await readdir(blogsRoot, { withFileTypes: true })).filter(entry => entry.isDirectory()).map(entry => entry.name)
	const exactDirectoryNames = new Set(directoryNames)
	const directoriesByLowercase = new Map<string, string[]>()
	for (const name of directoryNames) {
		const lowercase = name.toLowerCase()
		directoriesByLowercase.set(lowercase, [...(directoriesByLowercase.get(lowercase) ?? []), name])
	}

	for (const item of index) {
		if (!isPublicBlogMetadata(item) || seenSlugs.has(item.slug)) continue

		const caseInsensitiveMatches = directoriesByLowercase.get(item.slug.toLowerCase()) ?? []
		const directoryName = exactDirectoryNames.has(item.slug) ? item.slug : caseInsensitiveMatches.length === 1 ? caseInsensitiveMatches[0] : undefined
		if (!directoryName || seenDirectories.has(directoryName)) continue

		const directory = path.join(blogsRoot, directoryName)
		const visibility = await readBlogVisibility(directory)
		if (!isPublicBlogMetadata({ slug: item.slug, hidden: visibility.hidden ?? item.hidden, redirect: visibility.redirect })) continue

		let markdown: string
		try {
			markdown = await readFile(path.join(directory, 'index.md'), 'utf8')
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
			throw error
		}

		seenSlugs.add(item.slug)
		seenDirectories.add(directoryName)
		documents.push({
			id: `article:${item.slug}`,
			kind: 'article',
			category: item.category?.trim() || '未分类',
			title: item.title.trim() || item.slug,
			href: `/blog/${encodeURIComponent(directoryName)}`,
			tags: unique(item.tags ?? []),
			summary: item.summary?.trim() ?? '',
			content: markdownToSearchText(markdown)
		})
	}

	const { meta } = siteContent
	documents.push(
		pageDocument(
			'page:home',
			'首页',
			meta.title,
			'/',
			`${meta.username} ${meta.description} Good Morning Good Afternoon Good Evening Good Night Nice to meet you`,
			meta.description
		),
		pageDocument('page:blog', '文章', '近期文章', '/blog', '近期文章 全部公开文章 学习记录 标签 分类'),
		pageDocument(
			'page:projects',
			'项目',
			'我的项目',
			'/projects',
			projects.map(project => joinText(project.name, project.year, project.description, textList(project.tags).join(' '))).filter(Boolean).join('\n'),
			projects.map(project => text(project.name)).filter(Boolean).join('、'),
			projects.flatMap(project => textList(project.tags))
		),
		pageDocument('page:about', '关于', aboutData.title, '/about', markdownToSearchText(aboutData.content), aboutData.description),
		pageDocument(
			'page:share',
			'分享',
			'推荐分享',
			'/share',
			shares.map(share => joinText(share.name, share.description, textList(share.tags).join(' '))).filter(Boolean).join('\n'),
			shares.map(share => text(share.name)).filter(Boolean).join('、'),
			shares.flatMap(share => textList(share.tags))
		),
		pageDocument(
			'page:bloggers',
			'博客推荐',
			'优秀博客',
			'/bloggers',
			bloggers.map(blogger => joinText(blogger.name, blogger.description)).filter(Boolean).join('\n'),
			bloggers.map(blogger => text(blogger.name)).filter(Boolean).join('、')
		),
		pageDocument(
			'page:pictures',
			'图片',
			'图片集',
			'/pictures',
			pictures.map(picture => picture.description?.trim() ?? '').filter(Boolean).join('\n')
		),
		pageDocument('page:snippets', '片段', '片段', '/snippets', snippets.join('\n')),
		pageDocument(
			'page:status',
			'状态',
			`${meta.title} Now`,
			'/status',
			`${meta.title} Now 当前状态 历史时间线 每 10 秒自动刷新 在线 离线 正在忙别的 早上好呀 上午好呀 午饭时间 下午好呀 晚上好呀 夜深了喵`,
			'当前状态与历史时间线'
		),
		pageDocument(
			'page:image-toolbox',
			'图片工具',
			'PNG / JPG 转 WEBP',
			'/image-toolbox',
			'Image Toolbox 选择图片 调整质量 一键转换下载 点击或拖拽图片 支持 PNG JPG JPEG HEIC 等常见格式 质量 原图 WEBP 下载',
			'选择图片 → 调整质量 → 一键转换下载'
		),
		pageDocument(
			'page:wuthering-waves',
			'工具',
			'鸣潮 · 抽卡记录分析',
			'/wuthering-waves',
			'使用方法 换取记录 Network query Preview data Copy Value 粘贴抽卡记录 输入框 分析 保底次数 未到 5 星',
			'粘贴抽卡记录并分析保底次数'
		),
		pageDocument('page:clock', '工具', '时钟', '/clock', '秒表 计时器 开始 暂停 重置 计次 小时 分钟 秒', '秒表与计时器'),
		pageDocument(
			'page:svgs',
			'工具',
			'SVG Gallery',
			'/svgs',
			'SVG Gallery Filter icons Click to copy import command Copied',
			'浏览并复制 SVG 图标导入命令'
		)
	)

	return documents
}
