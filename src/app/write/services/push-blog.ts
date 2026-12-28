import {
	toBase64Utf8,
	getRef,
	createTree,
	createCommit,
	updateRef,
	createBlob,
	readTextFileFromRepo,
	listRepoDirEntries,
	type TreeItem
} from '@/lib/github-client'
import { fileToBase64NoPrefix, hashFileSHA256 } from '@/lib/file-utils'
import { buildBlogsIndex, readBlogsIndexStrict } from '@/lib/blog-index'
import { assertValidBlogSlug } from '@/lib/blog-slug'
import { getAuthToken } from '@/lib/auth'
import { GITHUB_CONFIG } from '@/consts'
import type { ImageItem } from '../types'
import type { BlogConfig } from '@/app/blog/types'
import { getFileExt } from '@/lib/utils'
import { toast } from 'sonner'
import { formatDateTimeLocal } from '../stores/write-store'

export type PushBlogParams = {
	form: {
		slug: string
		title: string
		md: string
		tags: string[]
		date?: string
		summary?: string
		hidden?: boolean
		category?: string
	}
	cover?: ImageItem | null
	images?: ImageItem[]
	mode?: 'create' | 'edit'
	originalSlug?: string | null
}

export type PushBlogResult = {
	slug: string
	renamed: boolean
}

export async function pushBlog(params: PushBlogParams): Promise<PushBlogResult> {
	const { form, cover, images, mode = 'create', originalSlug } = params

	assertValidBlogSlug(form?.slug, 'slug')
	const targetSlug = form.slug
	const isEdit = mode === 'edit'
	if (isEdit && !originalSlug) {
		throw new Error('编辑模式缺少 originalSlug，无法确定源文章目录')
	}
	const sourceSlug = isEdit ? originalSlug! : ''
	if (isEdit) assertValidBlogSlug(sourceSlug, '原 slug')
	const isRename = isEdit && sourceSlug !== targetSlug
	if (isRename && sourceSlug.toLowerCase() === targetSlug.toLowerCase()) {
		throw new Error('不支持仅修改大小写的 slug 改名，请使用不同的名称')
	}

	// 获取认证 token（自动从全局认证状态获取）
	const token = await getAuthToken()

	toast.info('正在获取分支信息...')
	const refData = await getRef(token, GITHUB_CONFIG.OWNER, GITHUB_CONFIG.REPO, `heads/${GITHUB_CONFIG.BRANCH}`)
	const latestCommitSha = refData.sha
	const repoArgs = [token, GITHUB_CONFIG.OWNER, GITHUB_CONFIG.REPO] as const

	// 所有读取固定在 latestCommitSha 快照上，且先于任何 blob/tree 写入，失败不会留下部分提交
	let likeSlug: string | undefined
	if (isEdit) {
		const sourceConfigText = await readTextFileFromRepo(...repoArgs, `public/blogs/${sourceSlug}/config.json`, latestCommitSha)
		if (sourceConfigText === null) throw new Error('源文章不存在或已被删除')
		let sourceConfig: BlogConfig
		try {
			sourceConfig = JSON.parse(sourceConfigText)
		} catch {
			throw new Error('源文章配置 JSON 解析失败')
		}
		if (!sourceConfig || typeof sourceConfig !== 'object' || Array.isArray(sourceConfig)) {
			throw new Error('源文章配置格式无效')
		}
		if (typeof sourceConfig.redirect === 'string') {
			throw new Error('源地址是旧别名，请编辑实际文章')
		}
		const sourceMdText = await readTextFileFromRepo(...repoArgs, `public/blogs/${sourceSlug}/index.md`, latestCommitSha)
		if (sourceMdText === null) throw new Error('源文章正文不存在或已被删除')
		likeSlug = sourceConfig.likeSlug || sourceSlug
	}

	const currentIndex = await readBlogsIndexStrict(...repoArgs, latestCommitSha)

	if (isRename) {
		// 与索引中任何条目仅大小写不同也视为冲突，避免 Windows 工作树或 URL 大小写混淆
		const occupiedInIndex = currentIndex.some(item => item.slug.toLowerCase() === targetSlug.toLowerCase())
		if (occupiedInIndex) throw new Error('目标 slug 已被索引或其他文章占用')

		// 浅层枚举 public/blogs 全部直接子项，一次请求即可覆盖未入索引的旧别名/仅含图片目录及其大小写变体
		const blogDirEntries = await listRepoDirEntries(...repoArgs, 'public/blogs', latestCommitSha)
		if (blogDirEntries.some(entry => entry.name.toLowerCase() === targetSlug.toLowerCase())) {
			throw new Error('目标 slug 目录或旧别名已存在，拒绝覆盖')
		}
	}

	const basePath = `public/blogs/${targetSlug}`
	const commitMessage = mode === 'edit' ? `更新文章: ${targetSlug}` : `新增文章: ${targetSlug}`

	// collect all local images (content + cover)
	const allLocalImages: Array<{ img: Extract<ImageItem, { type: 'file' }>; id: string }> = []

	// add content images
	for (const img of images || []) {
		if (img.type === 'file') {
			allLocalImages.push({ img, id: img.id })
		}
	}

	// add cover if local
	if (cover?.type === 'file') {
		allLocalImages.push({ img: cover, id: cover.id })
	}

	toast.info('正在准备文件...')

	const uploadedHashes = new Set<string>()
	let mdToUpload = form.md
	let coverPath: string | undefined

	// prepare tree items for all files
	const treeItems: TreeItem[] = []

	// process all images
	if (allLocalImages.length > 0) {
		toast.info('正在上传图片...')
		for (const { img, id } of allLocalImages) {
			const hash = img.hash || (await hashFileSHA256(img.file))
			const ext = getFileExt(img.file.name)
			const filename = `${hash}${ext}`
			const publicPath = `/blogs/${targetSlug}/${filename}`

			if (!uploadedHashes.has(hash)) {
				const path = `${basePath}/${filename}`
				const contentBase64 = await fileToBase64NoPrefix(img.file)
				// create blob for image
				const blobData = await createBlob(token, GITHUB_CONFIG.OWNER, GITHUB_CONFIG.REPO, contentBase64, 'base64')
				treeItems.push({
					path,
					mode: '100644',
					type: 'blob',
					sha: blobData.sha
				})
				uploadedHashes.add(hash)
			}

			// replace placeholder in markdown
			const placeholder = `local-image:${id}`
			mdToUpload = mdToUpload.split(`(${placeholder})`).join(`(${publicPath})`)

			// set cover path if this is the cover
			if (cover?.type === 'file' && cover.id === id) {
				coverPath = publicPath
			}
		}
	}

	// handle external cover URL
	if (cover?.type === 'url') {
		coverPath = cover.url
	}

	toast.info('正在创建文件...')

	// create blob for index.md
	const mdBlob = await createBlob(token, GITHUB_CONFIG.OWNER, GITHUB_CONFIG.REPO, toBase64Utf8(mdToUpload), 'base64')
	treeItems.push({
		path: `${basePath}/index.md`,
		mode: '100644',
		type: 'blob',
		sha: mdBlob.sha
	})

	// create blob for config.json
	const dateStr = form.date || formatDateTimeLocal()
	const config = {
		title: form.title,
		tags: form.tags,
		date: dateStr,
		summary: form.summary,
		cover: coverPath,
		hidden: form.hidden,
		category: form.category,
		likeSlug
	}

	const configBlob = await createBlob(token, GITHUB_CONFIG.OWNER, GITHUB_CONFIG.REPO, toBase64Utf8(JSON.stringify(config, null, 2)), 'base64')
	treeItems.push({
		path: `${basePath}/config.json`,
		mode: '100644',
		type: 'blob',
		sha: configBlob.sha
	})

	if (isRename) {
		// 保留旧目录图片等既有资源；旧 config 指向新 slug，旧正文删除避免重复内容，全部随本次提交原子生效
		const oldBasePath = `public/blogs/${sourceSlug}`
		const redirectBlob = await createBlob(
			token,
			GITHUB_CONFIG.OWNER,
			GITHUB_CONFIG.REPO,
			toBase64Utf8(JSON.stringify({ redirect: targetSlug }, null, 2)),
			'base64'
		)
		treeItems.push({
			path: `${oldBasePath}/config.json`,
			mode: '100644',
			type: 'blob',
			sha: redirectBlob.sha
		})
		treeItems.push({
			path: `${oldBasePath}/index.md`,
			mode: '100644',
			type: 'blob',
			sha: null
		})
	}

	// prepare and create blob for blogs index
	const nextIndex = buildBlogsIndex(
		currentIndex,
		{
			slug: targetSlug,
			title: form.title,
			tags: form.tags,
			date: dateStr,
			summary: form.summary,
			cover: coverPath,
			hidden: form.hidden,
			category: form.category
		},
		isRename ? [sourceSlug] : []
	)
	const indexBlob = await createBlob(token, GITHUB_CONFIG.OWNER, GITHUB_CONFIG.REPO, toBase64Utf8(JSON.stringify(nextIndex, null, 2)), 'base64')
	treeItems.push({
		path: 'public/blogs/index.json',
		mode: '100644',
		type: 'blob',
		sha: indexBlob.sha
	})

	// create tree
	toast.info('正在创建文件树...')
	const treeData = await createTree(token, GITHUB_CONFIG.OWNER, GITHUB_CONFIG.REPO, treeItems, latestCommitSha)

	// create commit
	toast.info('正在创建提交...')
	const commitMessageFinal = isRename ? `重命名文章 slug: ${sourceSlug} -> ${targetSlug}` : commitMessage
	const commitData = await createCommit(token, GITHUB_CONFIG.OWNER, GITHUB_CONFIG.REPO, commitMessageFinal, treeData.sha, [latestCommitSha])

	// update branch reference
	toast.info('正在更新分支...')
	await updateRef(token, GITHUB_CONFIG.OWNER, GITHUB_CONFIG.REPO, `heads/${GITHUB_CONFIG.BRANCH}`, commitData.sha)

	toast.success(isRename ? '发布成功！新链接与旧链接跳转将在部署后生效' : '发布成功！')
	return { slug: targetSlug, renamed: isRename }
}
