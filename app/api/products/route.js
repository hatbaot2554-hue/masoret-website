// app/api/products/route.js
// שולף מוצרים ממסד הנתונים דרך לוח הבקרה. גיבוי: קובץ הקטלוג ב-GitHub.
import { NextResponse } from 'next/server'

const DASHBOARD_URL = process.env.DASHBOARD_URL || 'https://masoret-dashboard.vercel.app'
const CATALOG_URL = 'https://raw.githubusercontent.com/hatbaot2554-hue/masoret-automation/refs/heads/main/products.json'

export const dynamic = 'force-dynamic'

function filterProducts(all, { q, category, tag }) {
  let list = Array.isArray(all) ? all : []
  if (category) {
    list = list.filter(
      (p) => p.category === category || p.parent_category === category || p.child_category === category
    )
  }
  if (tag) list = list.filter((p) => Array.isArray(p.tags) && p.tags.includes(tag))
  if (q) {
    const needle = q.toLowerCase()
    list = list.filter((p) =>
      [p.name, p.sku, p.description].filter(Boolean).some((value) => String(value).toLowerCase().includes(needle))
    )
  }
  return list
}

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)
  const perPage = Math.min(2000, Math.max(1, parseInt(searchParams.get('per_page') || '50', 10) || 50))
  const mode = searchParams.get('mode') || ''
  const q = searchParams.get('q') || ''
  const category = searchParams.get('category') || ''
  const tag = searchParams.get('tag') || ''
  const ids = searchParams.get('ids') || ''

  const passthrough = new URLSearchParams()
  if (mode) passthrough.set('mode', mode)
  if (q) passthrough.set('q', q)
  if (category) passthrough.set('category', category)
  if (tag) passthrough.set('tag', tag)
  if (ids) passthrough.set('ids', ids)
  const sort = searchParams.get('sort')
  if (sort) passthrough.set('sort', sort)
  passthrough.set('page', String(page))
  passthrough.set('per_page', String(perPage))

  try {
    const response = await fetch(DASHBOARD_URL + '/api/products?' + passthrough.toString(), {
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    })
    if (response.ok) {
      const data = await response.json()
      if (Array.isArray(data) && data.length > 0) return NextResponse.json(data)
      if (data && Array.isArray(data.products) && data.products.length > 0) return NextResponse.json(data.products)
    }
  } catch {}

  try {
    const response = await fetch(CATALOG_URL, { next: { revalidate: 300 } })
    if (!response.ok) return NextResponse.json({ error: 'שגיאה בשליפת מוצרים' }, { status: 502 })
    const all = await response.json()
    const filtered = filterProducts(all, { q, category, tag })
    const start = (page - 1) * perPage
    return NextResponse.json(filtered.slice(start, start + perPage))
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
