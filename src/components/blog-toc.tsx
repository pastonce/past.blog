'use client'

import clsx from 'clsx'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'

type TocItem = {
	id: string
	text: string
	level: number
}

type BlogTocProps = {
	toc: TocItem[]
	delay?: number
}

export function BlogToc({ toc, delay = 0 }: BlogTocProps) {
	const [activeId, setActiveId] = useState<string>('')

	useEffect(() => {
		if (toc.length === 0) {
			setActiveId('')
			return
		}

		// 依据标题与视口顶部距离计算当前章节，避免章节间隔或页尾没有标题相交时高亮丢失
		const updateActive = () => {
			let current = toc[0].id
			for (const item of toc) {
				const element = document.getElementById(item.id)
				if (!element) continue
				if (element.getBoundingClientRect().top <= 120) current = item.id
				else break
			}
			setActiveId(current)
		}

		updateActive()
		window.addEventListener('scroll', updateActive, { passive: true })
		window.addEventListener('resize', updateActive)
		return () => {
			window.removeEventListener('scroll', updateActive)
			window.removeEventListener('resize', updateActive)
		}
	}, [toc])

	return (
		<motion.div
			initial={{ opacity: 0, scale: 0.8 }}
			animate={{ opacity: 1, scale: 1 }}
			transition={{ delay }}
			className='bg-card flex max-h-full min-h-0 w-full flex-col rounded-xl border p-3 text-sm'>
			<h2 className='text-secondary mb-2 shrink-0 font-medium'>目录</h2>
			<div className='relative min-h-0 space-y-2 overflow-y-auto' style={{ maxHeight: 'max(96px, min(300px, calc(100vh - 300px)))' }}>
				{toc.length === 0 && <div className='text-secondary'>暂无</div>}
				{toc.map(item => (
					<a
						key={item.id + item.level}
						href={`#${item.id}`}
						className={clsx('hover:text-brand relative block pl-3 transition-colors', item.id === activeId && 'text-brand')}
						style={{ paddingLeft: (item.level - 1) * 8 }}>
						{item.text}
					</a>
				))}
			</div>
		</motion.div>
	)
}
