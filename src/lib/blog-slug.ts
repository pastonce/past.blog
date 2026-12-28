export function isValidBlogSlug(slug: unknown): slug is string {
	return typeof slug === 'string' && /^[A-Za-z0-9_-]+$/.test(slug)
}

export function assertValidBlogSlug(slug: unknown, label = 'slug'): asserts slug is string {
	if (!slug || typeof slug !== 'string') {
		throw new Error(`${label}不能为空`)
	}
	if (!isValidBlogSlug(slug)) {
		throw new Error(`${label}仅支持字母、数字、连字符和下划线，且不能包含路径或查询字符`)
	}
}
