// app/api/products/route.js
// Serves products from the shared automation catalog. No WooCommerce dependency.
import { NextResponse } from 'next/server'

const CATALOG_URL = 'https://raw.githubusercontent.com/hatbaot2554-hue/masoret-automation/refs/heads/main/products.json'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)
  const perPage = Math.min(50, Math.max(1, parseInt(searchParams.get('per_page') || '50', 10) || 50))
  const category = searchParams.get('category') || ''

  try {
    const res = await fetch(CATALOG_URL, { next: { revalidate: 300 } })
    if (!res.ok) {
      return NextResponse.json({ error: 'שגיאה בשליפת מוצרים' }, { status: 502 })
    }
    const all = await res.json()
    const filtered = category
      ? all.filter(
          (p) =>
            p.category === category ||
            p.parent_category === category ||
            p.child_category === category
        )
      : all
    const start = (page - 1) * perPage
    return NextResponse.json(filtered.slice(start, start + perPage))
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
