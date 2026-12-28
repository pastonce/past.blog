'use client'

import Card from '@/components/card'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { useCenterStore } from '@/hooks/use-center'
import { CARD_SPACING } from '@/consts'
import ScrollOutlineSVG from '@/svgs/scroll-outline.svg'
import ScrollFilledSVG from '@/svgs/scroll-filled.svg'
import ProjectsFilledSVG from '@/svgs/projects-filled.svg'
import ProjectsOutlineSVG from '@/svgs/projects-outline.svg'
import AboutFilledSVG from '@/svgs/about-filled.svg'
import AboutOutlineSVG from '@/svgs/about-outline.svg'
import ShareFilledSVG from '@/svgs/share-filled.svg'
import ShareOutlineSVG from '@/svgs/share-outline.svg'
import WebsiteFilledSVG from '@/svgs/website-filled.svg'
import WebsiteOutlineSVG from '@/svgs/website-outline.svg'
import { usePathname } from 'next/navigation'
import clsx from 'clsx'
import { cn } from '@/lib/utils'
import { useSize } from '@/hooks/use-size'
import { useConfigStore } from '@/app/(home)/stores/config-store'
import { HomeDraggableLayer } from '@/app/(home)/home-draggable-layer'
import SearchButton from '@/components/search-button'

const list = [
	{
		icon: ScrollOutlineSVG,
		iconActive: ScrollFilledSVG,
		label: '近期文章',
		href: '/blog'
	},
	{
		icon: ProjectsOutlineSVG,
		iconActive: ProjectsFilledSVG,
		label: '我的项目',
		href: '/projects'
	},
	{
		icon: AboutOutlineSVG,
		iconActive: AboutFilledSVG,
		label: '关于网站',
		href: '/about'
	},
	{
		icon: ShareOutlineSVG,
		iconActive: ShareFilledSVG,
		label: '推荐分享',
		href: '/share'
	},
	{
		icon: WebsiteOutlineSVG,
		iconActive: WebsiteFilledSVG,
		label: '优秀博客',
		href: '/bloggers'
	}
]

function NavHighlight({ row = false }: { row?: boolean }) {
	return (
		<motion.span
			aria-hidden='true'
			layoutId='nav-hover'
			className={cn('pointer-events-none absolute -z-10 rounded-full border', row ? 'inset-0' : 'size-11')}
			transition={{ type: 'spring', stiffness: 400, damping: 30 }}
			style={{ backgroundImage: 'linear-gradient(to right bottom, var(--color-border) 60%, var(--color-card) 100%)' }}
		/>
	)
}

export default function NavCard() {
	const pathname = usePathname()
	const center = useCenterStore()
	const [show, setShow] = useState(false)
	const { maxSM } = useSize()
	const [hoveredIndex, setHoveredIndex] = useState<number>(0)
	const [searchHovered, setSearchHovered] = useState(false)
	const [focusedIndex, setFocusedIndex] = useState<number | null>(null)
	const { siteContent, cardStyles } = useConfigStore()
	const styles = cardStyles.navCard
	const hiCardStyles = cardStyles.hiCard

	const activeIndex = useMemo(() => {
		const index = list.findIndex(item => pathname === item.href)
		return index >= 0 ? index : undefined
	}, [pathname])

	useEffect(() => {
		setShow(true)
	}, [])

	let form = useMemo<'full' | 'icons' | 'mini'>(() => {
		if (pathname == '/') return 'full'
		else if (pathname == '/write') return 'mini'
		else return 'icons'
	}, [pathname])
	if (maxSM) form = 'icons'

	const highlightedIndex = searchHovered ? list.length : (focusedIndex ?? hoveredIndex)
	const searchButton = (
		<SearchButton
			variant={form}
			highlight={highlightedIndex === list.length ? <NavHighlight /> : null}
			onMouseEnter={() => setSearchHovered(true)}
			onMouseLeave={() => setSearchHovered(false)}
			onFocus={() => setFocusedIndex(list.length)}
			onBlur={() => setFocusedIndex(null)}
		/>
	)

	let position = useMemo(() => {
		if (form === 'full') {
			const x = styles.offsetX !== null ? center.x + styles.offsetX : center.x - hiCardStyles.width / 2 - styles.width - CARD_SPACING
			const y = styles.offsetY !== null ? center.y + styles.offsetY : center.y + hiCardStyles.height / 2 - styles.height
			return { x, y }
		}

		return {
			x: 24,
			y: 16
		}
	}, [form, center, styles, hiCardStyles])

	const size = useMemo(() => {
		if (form === 'mini') return { width: 104, height: 64 }
		else if (form === 'icons') return { width: maxSM ? 320 : 376, height: 64 }
		else return { width: styles.width, height: styles.height }
	}, [form, maxSM, styles])

	useEffect(() => {
		if (form === 'icons' && activeIndex !== undefined && hoveredIndex !== activeIndex) {
			const timer = setTimeout(() => {
				setHoveredIndex(activeIndex)
			}, 1500)
			return () => clearTimeout(timer)
		}
	}, [hoveredIndex, activeIndex, form])

	if (maxSM) position = { x: center.x - size.width / 2, y: 16 }

	const homeLink = (
		<Link className={cn('flex items-center gap-3', form === 'full' ? 'min-w-0 flex-1' : 'shrink-0')} href='/'>
			<Image
				src='/images/avatar.png'
				alt='avatar'
				width={40}
				height={40}
				style={{ boxShadow: ' 0 12px 20px -5px #E2D9CE' }}
				className='rounded-full max-sm:h-8 max-sm:w-8'
			/>
			{form === 'full' && <span className='font-averia mt-1 truncate text-2xl leading-none font-medium'>{siteContent.meta.title}</span>}
			{form === 'full' && <span className='text-brand mt-2 shrink-0 text-xs font-medium'>(开发中)</span>}
		</Link>
	)

	if (show)
		return (
			<HomeDraggableLayer cardKey='navCard' x={position.x} y={position.y} width={styles.width} height={styles.height}>
				<Card
					order={styles.order}
					width={size.width}
					height={size.height}
					x={position.x}
					y={position.y}
					className={clsx(
						form != 'full' && 'overflow-hidden',
						form === 'mini' && 'flex items-center gap-2 p-3',
						form === 'icons' && 'flex items-center justify-center gap-4 p-3 max-sm:gap-3 max-sm:p-2'
					)}>
					{form === 'full' ? (
						<div className='flex items-center gap-2'>
							{homeLink}
							{searchButton}
						</div>
					) : (
						homeLink
					)}

					{(form === 'full' || form === 'icons') && (
						<>
							{form !== 'icons' && <div className='text-secondary mt-6 text-sm uppercase'>General</div>}

							<div className={cn('relative mt-2 space-y-2', form === 'icons' && 'mt-0 flex items-center gap-6 space-y-0 max-sm:gap-4')}>
								{list.map((item, index) => (
									<Link
										key={item.href}
										href={item.href}
										className={cn('text-secondary text-md relative z-10 flex items-center gap-3 rounded-full px-5 py-3', form === 'icons' && 'justify-center p-0')}
										onFocus={() => setFocusedIndex(index)}
										onBlur={() => setFocusedIndex(null)}
										onMouseEnter={() => {
											setFocusedIndex(null)
											setHoveredIndex(index)
										}}>
										{highlightedIndex === index && <NavHighlight row={form === 'full'} />}
										<div className='flex h-7 w-7 items-center justify-center'>
											{highlightedIndex === index ? <item.iconActive className='text-brand absolute h-7 w-7' /> : <item.icon className='absolute h-7 w-7' />}
										</div>
										{form !== 'icons' && <span className={clsx(index === highlightedIndex && 'text-primary font-medium')}>{item.label}</span>}
									</Link>
								))}
								{form === 'icons' && searchButton}
							</div>
						</>
					)}

					{form === 'mini' && searchButton}
				</Card>
			</HomeDraggableLayer>
		)
}
