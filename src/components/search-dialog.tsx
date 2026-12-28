'use client'

import { FileText, LoaderCircle, RotateCcw, Search, X } from 'lucide-react'
import { motion } from 'motion/react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { searchDocuments, splitHighlightedText, type SearchDocument } from '@/lib/search'
import { cn } from '@/lib/utils'

let cachedDocuments: SearchDocument[] | null = null
let documentsRequest: Promise<SearchDocument[]> | null = null

function isSearchDocument(value: unknown): value is SearchDocument {
	if (!value || typeof value !== 'object') return false
	const document = value as Partial<SearchDocument>
	return (
		typeof document.id === 'string' &&
		(document.kind === 'article' || document.kind === 'page') &&
		typeof document.category === 'string' &&
		typeof document.title === 'string' &&
		typeof document.href === 'string' &&
		document.href.startsWith('/') &&
		Array.isArray(document.tags) &&
		document.tags.every(tag => typeof tag === 'string') &&
		typeof document.summary === 'string' &&
		typeof document.content === 'string'
	)
}

async function requestDocuments() {
	const response = await fetch('/search-index.json', { cache: 'no-cache' })
	if (!response.ok) throw new Error(`搜索索引请求失败（${response.status}）`)
	const payload = (await response.json()) as { version?: unknown; documents?: unknown }
	if (payload.version !== 1 || !Array.isArray(payload.documents) || !payload.documents.every(isSearchDocument)) {
		throw new Error('搜索索引格式无效')
	}
	return payload.documents
}

function loadDocuments(force = false) {
	if (cachedDocuments && !force) return Promise.resolve(cachedDocuments)
	if (!documentsRequest || force) {
		documentsRequest = requestDocuments()
			.then(documents => {
				cachedDocuments = documents
				return documents
			})
			.catch(error => {
				documentsRequest = null
				throw error
			})
	}
	return documentsRequest
}

function Highlight({ text, query }: { text: string; query: string }) {
	return splitHighlightedText(text, query).map((part, index) =>
		part.matched ? (
			<mark key={index} className='bg-brand/25 rounded-sm px-0.5 text-inherit'>
				{part.text}
			</mark>
		) : (
			part.text
		)
	)
}

export default function SearchDialog({ onClose }: { onClose: () => void }) {
	const router = useRouter()
	const [mounted, setMounted] = useState(false)
	const [query, setQuery] = useState('')
	const [documents, setDocuments] = useState<SearchDocument[]>([])
	const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
	const [retryCount, setRetryCount] = useState(0)
	const [selectedIndex, setSelectedIndex] = useState(0)
	const inputRef = useRef<HTMLInputElement>(null)
	const dialogRef = useRef<HTMLDivElement>(null)

	useEffect(() => setMounted(true), [])

	useEffect(() => {
		if (mounted) inputRef.current?.focus()
	}, [mounted])

	useEffect(() => {
		let active = true
		setStatus('loading')
		loadDocuments(retryCount > 0)
			.then(items => {
				if (!active) return
				setDocuments(items)
				setStatus('ready')
			})
			.catch(() => {
				if (active) setStatus('error')
			})
		return () => {
			active = false
		}
	}, [retryCount])

	const results = useMemo(() => searchDocuments(documents, query), [documents, query])

	useEffect(() => setSelectedIndex(0), [query])

	useEffect(() => {
		if (results.length === 0) return
		document.getElementById(`site-search-result-${selectedIndex}`)?.scrollIntoView({ block: 'nearest' })
	}, [results.length, selectedIndex])

	const navigate = (href: string) => {
		onClose()
		router.push(href)
	}

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.nativeEvent.isComposing && ['Enter', 'Escape', 'ArrowDown', 'ArrowUp'].includes(event.key)) return

		if (event.key === 'Escape') {
			event.preventDefault()
			onClose()
			return
		}

		if (event.key === 'ArrowDown' && results.length > 0) {
			event.preventDefault()
			setSelectedIndex(index => (index + 1) % results.length)
			return
		}
		if (event.key === 'ArrowUp' && results.length > 0) {
			event.preventDefault()
			setSelectedIndex(index => (index - 1 + results.length) % results.length)
			return
		}
		if (event.key === 'Enter' && event.target === inputRef.current && results[selectedIndex]) {
			event.preventDefault()
			navigate(results[selectedIndex].href)
			return
		}

		if (event.key !== 'Tab') return
		const focusable = Array.from(
			event.currentTarget.querySelectorAll<HTMLElement>('input, a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
		).filter(element => !element.hasAttribute('hidden'))
		if (focusable.length === 0) return
		const first = focusable[0]
		const last = focusable[focusable.length - 1]
		if (event.shiftKey && document.activeElement === first) {
			event.preventDefault()
			last.focus()
		} else if (!event.shiftKey && document.activeElement === last) {
			event.preventDefault()
			first.focus()
		}
	}

	if (!mounted) return null

	return createPortal(
		<motion.div
			initial={{ opacity: 0 }}
			animate={{ opacity: 1 }}
			className='bg-bg/70 fixed inset-0 z-[10000] flex items-center justify-center p-4 backdrop-blur-md max-sm:p-3'
			onClick={onClose}>
			<motion.div
				ref={dialogRef}
				role='dialog'
				aria-modal='true'
				aria-labelledby='site-search-title'
				initial={{ opacity: 0, scale: 0.96, y: 12 }}
				animate={{ opacity: 1, scale: 1, y: 0 }}
				transition={{ duration: 0.18 }}
				className='card static flex max-h-[calc(100dvh-2rem)] w-[min(680px,calc(100vw-2rem))] min-w-0 flex-col overflow-hidden rounded-[28px] p-0 max-sm:max-h-[calc(100dvh-1.5rem)] max-sm:w-[calc(100vw-1.5rem)]'
				onClick={event => event.stopPropagation()}
				onKeyDown={handleKeyDown}>
				<h2 id='site-search-title' className='sr-only'>
					全站搜索
				</h2>
				<div className='flex items-center gap-3 border-b p-4 max-sm:p-3'>
					<Search aria-hidden='true' className='text-secondary h-5 w-5 shrink-0' />
					<input
						ref={inputRef}
						type='text'
						value={query}
						onChange={event => setQuery(event.target.value)}
						placeholder='搜索文章、项目与页面…'
						aria-label='搜索关键词'
						role='combobox'
						aria-expanded='true'
						aria-controls='site-search-results'
						aria-activedescendant={results[selectedIndex] ? `site-search-result-${selectedIndex}` : undefined}
						className='min-w-0 flex-1 bg-transparent text-base outline-none'
					/>
					<button type='button' onClick={onClose} aria-label='关闭搜索' className='text-secondary hover:text-brand rounded-full p-1 transition-colors'>
						<X aria-hidden='true' className='h-5 w-5' />
					</button>
				</div>

				<div id='site-search-results' role='listbox' aria-label='搜索结果' className='min-h-0 flex-1 overflow-y-auto p-3'>
					{status === 'loading' && (
						<div className='text-secondary flex items-center justify-center gap-2 py-16 text-sm' role='status'>
							<LoaderCircle aria-hidden='true' className='h-4 w-4 animate-spin' />
							正在加载搜索索引…
						</div>
					)}
					{status === 'error' && (
						<div className='flex flex-col items-center gap-4 py-14 text-sm' role='alert'>
							<p>搜索索引加载失败，请稍后重试。</p>
							<button type='button' onClick={() => setRetryCount(count => count + 1)} className='brand-btn px-4 py-2'>
								<RotateCcw aria-hidden='true' className='h-4 w-4' />
								重试
							</button>
						</div>
					)}
					{status === 'ready' && !query.trim() && (
						<div className='text-secondary flex flex-col items-center gap-3 py-16 text-sm'>
							<Search aria-hidden='true' className='h-7 w-7 opacity-60' />
							<p>输入关键词，支持中文子串与英文大小写不敏感搜索</p>
						</div>
					)}
					{status === 'ready' && query.trim() && results.length === 0 && (
						<div className='text-secondary py-16 text-center text-sm' role='status'>
							没有找到与“{query.trim()}”相关的公开内容
						</div>
					)}
					{status === 'ready' && results.length > 0 && (
						<ul className='space-y-1'>
							{results.map((result, index) => (
								<li key={result.id}>
									<Link
										id={`site-search-result-${index}`}
										href={result.href}
										prefetch={false}
										role='option'
										aria-selected={selectedIndex === index}
										onClick={onClose}
										onMouseEnter={() => setSelectedIndex(index)}
										className={cn(
											'block rounded-2xl border border-transparent px-4 py-3 transition-colors',
											selectedIndex === index ? 'border-brand/30 bg-brand/10' : 'hover:bg-bg/60'
										)}>
										<div className='mb-1 flex items-center gap-2 text-xs'>
											<span className='text-brand shrink-0'>{result.kind === 'article' ? '文章' : result.category}</span>
											{result.kind === 'article' && <span className='text-secondary truncate'>{result.category}</span>}
										</div>
										<div className='flex items-start gap-2'>
											<FileText aria-hidden='true' className='text-secondary mt-0.5 h-4 w-4 shrink-0' />
											<h3 className='min-w-0 flex-1 break-words font-medium leading-snug'>
												<Highlight text={result.title} query={query} />
											</h3>
										</div>
										<p className='text-secondary mt-1.5 line-clamp-3 text-sm leading-relaxed break-words'>
											<Highlight text={result.excerpt} query={query} />
										</p>
									</Link>
								</li>
							))}
						</ul>
					)}
				</div>

				<div className='text-secondary flex items-center justify-between gap-3 border-t px-4 py-2.5 text-xs max-sm:px-3'>
					<span aria-live='polite'>{status === 'ready' && query.trim() ? `${results.length} 条结果` : `${documents.length || '…'} 条公开内容`}</span>
					<span className='flex items-center gap-2 max-sm:hidden'>
						<kbd className='rounded border px-1.5 py-0.5'>↑↓</kbd> 选择
						<kbd className='rounded border px-1.5 py-0.5'>Enter</kbd> 打开
						<kbd className='rounded border px-1.5 py-0.5'>Esc</kbd> 关闭
					</span>
				</div>
			</motion.div>
		</motion.div>,
		document.body
	)
}
