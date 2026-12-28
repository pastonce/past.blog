export type BlogIndexItem = {
	slug: string
	title: string
	tags: string[]
	date: string
	summary?: string
	cover?: string
	hidden?: boolean
	category?: string
}

export type BlogConfig = {
	title?: string
	tags?: string[]
	date?: string
	summary?: string
	cover?: string
	hidden?: boolean
	category?: string
	// 首次改名前的点赞 slug，后续编辑/再次改名保持不变
	likeSlug?: string
	// 旧 slug 目录保留的重定向标记，指向当前 canonical slug
	redirect?: string
}
