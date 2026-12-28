import { buildSearchIndex } from '@/lib/build-search-index'

export const dynamic = 'force-static'

export async function GET() {
	const documents = await buildSearchIndex()
	return Response.json(
		{ version: 1, documents },
		{
			headers: {
				'Cache-Control': 'public, max-age=0, must-revalidate'
			}
		}
	)
}
