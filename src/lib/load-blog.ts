import type { BlogConfig } from '@/app/blog/types'
import { assertValidBlogSlug, isValidBlogSlug } from '@/lib/blog-slug'

export type { BlogConfig } from '@/app/blog/types'

export type LoadedBlog = {
	/** 跟随重定向后的实际文章 slug */
	slug: string
	config: BlogConfig
	markdown: string
	cover?: string
}

/**
 * Load blog data from public/blogs/{slug}, following legacy slug redirects.
 * Used by both view page and edit page
 */
export async function loadBlog(slug: string, options?: { maxRedirects?: number }): Promise<LoadedBlog> {
	assertValidBlogSlug(slug)
	const maxRedirects = options?.maxRedirects ?? 5
	const visited = new Set<string>()
	let currentSlug = slug

	for (let hop = 0; ; hop++) {
		visited.add(currentSlug)

		let config: BlogConfig = {}
		const configRes = await fetch(`/blogs/${encodeURIComponent(currentSlug)}/config.json`)
		if (configRes.ok) {
			let parsed: unknown
			try {
				parsed = await configRes.json()
			} catch {
				throw new Error('文章配置 JSON 解析失败')
			}
			if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
				throw new Error('文章配置格式无效')
			}
			config = parsed as BlogConfig
		}

		if (config.redirect !== undefined) {
			if (typeof config.redirect !== 'string' || !isValidBlogSlug(config.redirect.trim())) {
				throw new Error('非法的重定向目标')
			}
			const target = config.redirect.trim()
			if (visited.has(target)) {
				throw new Error(`检测到循环重定向: ${currentSlug} -> ${target}`)
			}
			if (hop >= maxRedirects) {
				throw new Error('文章重定向次数过多')
			}
			currentSlug = target
			continue
		}

		const mdRes = await fetch(`/blogs/${encodeURIComponent(currentSlug)}/index.md`)
		if (!mdRes.ok) {
			throw new Error('Blog not found')
		}
		const markdown = await mdRes.text()

		return {
			slug: currentSlug,
			config,
			markdown,
			cover: config.cover
		}
	}
}
