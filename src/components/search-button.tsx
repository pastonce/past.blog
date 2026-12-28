'use client'

import { Search } from 'lucide-react'
import { motion } from 'motion/react'
import { useSiteSearch } from '@/components/site-search'
import { cn } from '@/lib/utils'

export default function SearchButton({ variant }: { variant: 'full' | 'icons' | 'mini' }) {
	const { openSearch } = useSiteSearch()

	return (
		<motion.button
			type='button'
			aria-label='全站搜索'
			aria-keyshortcuts='Control+K Meta+K'
			title='全站搜索（Ctrl/⌘ + K）'
			onClick={openSearch}
			whileHover={{ scale: 1.08 }}
			whileTap={{ scale: 0.92 }}
			className={cn(
				'text-secondary hover:text-brand hover:bg-card focus-visible:outline-brand flex shrink-0 items-center justify-center rounded-full border border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
				variant === 'full' ? 'h-9 w-9' : variant === 'mini' ? 'h-8 w-8' : 'h-7 w-7'
			)}>
			<Search aria-hidden='true' className={variant === 'full' ? 'h-[18px] w-[18px]' : 'h-4 w-4'} />
		</motion.button>
	)
}
