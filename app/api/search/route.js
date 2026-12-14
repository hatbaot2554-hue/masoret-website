import { NextResponse } from 'next/server'
import { cachedCatalog, slimProduct } from '../../lib/catalogCache'
import { translateProductName, translateText } from '../../lib/i18n'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  const q = (new URL(request.url).searchParams.get('q') || '').trim().toLowerCase()
  if (q.length < 2) return NextResponse.json([])
  try {
    const all = await cachedCatalog()
    const results = all
      .filter((p) =>
        String(p.name || '').toLowerCase().includes(q) ||
        translateProductName(p, 'en').toLowerCase().includes(q) ||
        String(p.sku || '').toLowerCase().includes(q) ||
        String(p.description || '').toLowerCase().includes(q) ||
        translateText(p.description || '', 'en').toLowerCase().includes(q)
      )
      .slice(0, 8)
      .map(slimProduct)
    return NextResponse.json(results)
  } catch {
    return NextResponse.json([])
  }
}
