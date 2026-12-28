'use client'

import { Search } from 'lucide-react'
import { motion } from 'motion/react'
import type { ComponentProps, ReactElement } from 'react'
import { useSiteSearch } from '@/components/site-search'
import { cn } from '@/lib/utils'

type SearchButtonProps = Pick<ComponentProps<'button'>, 'onMouseEnter' | 'onMouseLeave' | 'onFocus' | 'onBlur'> & {
	variant: 'full' | 'icons' | 'mini'
	highlight: ReactElement | null
}

export default function SearchButton({ variant, highlight, ...events }: SearchButtonProps) {
	const { openSearch } = useSiteSearch()

	return (
		<motion.button
			{...events}
			type='button'
			aria-label='全站搜索'
			aria-keyshortcuts='Control+K Meta+K'
			title='全站搜索（Ctrl/⌘ + K）'
			onClick={openSearch}
			whileTap={{ scale: 0.92 }}
			className={cn(
				'relative z-10 flex shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none',
				highlight ? 'text-brand' : 'text-secondary',
				variant === 'full' ? 'h-9 w-9' : variant === 'mini' ? 'h-8 w-8' : 'h-7 w-7'
			)}>
			{highlight}
			<Search aria-hidden='true' className='size-6 shrink-0' fill={highlight ? 'currentColor' : 'none'} strokeWidth={highlight ? 2.5 : 2} />
		</motion.button>
	)
}
