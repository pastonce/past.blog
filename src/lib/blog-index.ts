'use client'

import { putFile, toBase64Utf8, readTextFileFromRepo } from '@/lib/github-client'

import type { BlogIndexItem } from '@/app/blog/types'

export type { BlogIndexItem } from '@/app/blog/types'

export async function upsertBlogsIndex(token: string, owner: string, repo: string, item: BlogIndexItem, branch: string): Promise<void> {
	const indexPath = 'public/blogs/index.json'
	let list: BlogIndexItem[] = []
	try {
		const txt = await readTextFileFromRepo(token, owner, repo, indexPath, branch)
		if (txt) list = JSON.parse(txt)
	} catch {
		// ignore parse errors and start from empty list
	}
	const map = new Map<string, BlogIndexItem>(list.map(i => [i.slug, i]))
	map.set(item.slug, item)
	const next = Array.from(map.values()).sort((a, b) => (b.date || '').localeCompare(a.date || ''))
	const base64 = toBase64Utf8(JSON.stringify(next, null, 2))
	await putFile(token, owner, repo, indexPath, base64, 'Update blogs index', branch)
}

export function parseBlogsIndexStrict(text: string | null): BlogIndexItem[] {
	if (!text) throw new Error('文章索引不存在或为空')
	let list: unknown
	try {
		list = JSON.parse(text)
	} catch {
		throw new Error('文章索引 JSON 解析失败')
	}
	if (!Array.isArray(list) || list.some(item => !item || typeof item.slug !== 'string')) {
		throw new Error('文章索引格式无效')
	}
	return list as BlogIndexItem[]
}

// 发布流程必须严格读取索引，避免读错或解析失败时按空列表覆盖全站索引
export async function readBlogsIndexStrict(token: string, owner: string, repo: string, ref: string): Promise<BlogIndexItem[]> {
	const txt = await readTextFileFromRepo(token, owner, repo, 'public/blogs/index.json', ref)
	return parseBlogsIndexStrict(txt)
}

export function buildBlogsIndex(list: BlogIndexItem[], item: BlogIndexItem, removeSlugs: string[] = []): BlogIndexItem[] {
	const removed = new Set([item.slug, ...removeSlugs].filter(Boolean))
	const next = [...list.filter(existing => !removed.has(existing.slug)), item]
	return next.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
}

export async function prepareBlogsIndex(token: string, owner: string, repo: string, item: BlogIndexItem, branch: string): Promise<string> {
	const list = await readBlogsIndexStrict(token, owner, repo, branch)
	return JSON.stringify(buildBlogsIndex(list, item), null, 2)
}

export async function removeBlogsFromIndex(token: string, owner: string, repo: string, slugs: string[], branch: string): Promise<string> {
	const indexPath = 'public/blogs/index.json'
	let list: BlogIndexItem[] = []
	try {
		const txt = await readTextFileFromRepo(token, owner, repo, indexPath, branch)
		if (txt) list = JSON.parse(txt)
	} catch {
		// ignore parse errors and keep empty list
	}
	const slugSet = new Set(slugs.filter(Boolean))
	if (slugSet.size === 0) {
		return JSON.stringify(list, null, 2)
	}
	const next = list.filter(item => !slugSet.has(item.slug))
	return JSON.stringify(next, null, 2)
}

export async function removeBlogFromIndex(token: string, owner: string, repo: string, slug: string, branch: string): Promise<string> {
	return removeBlogsFromIndex(token, owner, repo, [slug], branch)
}
