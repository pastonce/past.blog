'use client'

import dynamic from 'next/dynamic'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react'

const SearchDialog = dynamic(() => import('@/components/search-dialog'), { ssr: false })

type SiteSearchContextValue = {
	openSearch: () => void
}

const SiteSearchContext = createContext<SiteSearchContextValue | null>(null)

export function useSiteSearch() {
	const context = useContext(SiteSearchContext)
	if (!context) throw new Error('useSiteSearch must be used within SiteSearchProvider')
	return context
}

export default function SiteSearchProvider({ children }: PropsWithChildren) {
	const [open, setOpen] = useState(false)
	const returnFocusRef = useRef<HTMLElement | null>(null)

	const openSearch = useCallback(() => {
		returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
		setOpen(true)
	}, [])

	const closeSearch = useCallback(() => {
		setOpen(false)
		window.setTimeout(() => {
			const target = returnFocusRef.current
			if (target?.isConnected) target.focus({ preventScroll: true })
		}, 0)
	}, [])

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if ((event.ctrlKey || event.metaKey) && event.key.toLocaleLowerCase() === 'k') {
				event.preventDefault()
				if (!open) openSearch()
				return
			}

			if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || open) return
			const target = event.target
			if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
			event.preventDefault()
			openSearch()
		}

		window.addEventListener('keydown', handleKeyDown)
		return () => window.removeEventListener('keydown', handleKeyDown)
	}, [open, openSearch])

	useEffect(() => {
		if (!open) return
		const previousOverflow = document.body.style.overflow
		const previousPaddingRight = document.body.style.paddingRight
		const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
		document.body.style.overflow = 'hidden'
		if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`

		return () => {
			document.body.style.overflow = previousOverflow
			document.body.style.paddingRight = previousPaddingRight
		}
	}, [open])

	const value = useMemo(() => ({ openSearch }), [openSearch])

	return (
		<SiteSearchContext.Provider value={value}>
			{children}
			{open && <SearchDialog onClose={closeSearch} />}
		</SiteSearchContext.Provider>
	)
}
