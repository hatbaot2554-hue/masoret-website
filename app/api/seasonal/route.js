import { NextResponse } from 'next/server'
import { cachedCatalog, slimProduct } from '../../lib/catalogCache'

export const dynamic = 'force-dynamic'

function normalize(value) {
  return String(value || '').toLowerCase()
}

function scoreProduct(product, keywords) {
  const text = normalize([
    product.name,
    product.sku,
    product.description,
    product.full_description,
    product.category,
    product.parent_category,
    product.child_category,
    ...(product.categories || []),
    ...(product.tags || []),
  ].join(' '))
  return keywords.reduce((score, keyword) => (text.includes(normalize(keyword)) ? score + 1 : 0), 0)
}

export async function GET(request) {
  const params = new URL(request.url).searchParams
  const keywords = (params.get('keywords') || '').split(',').map((k) => k.trim()).filter(Boolean)
  const exclude = Number(params.get('exclude'))
  if (!keywords.length) return NextResponse.json([])
  try {
    const all = await cachedCatalog()
    const picks = all
      .map((product, index) => ({ ...product, index: Number.isInteger(product.index) ? product.index : index }))
      .filter((product) => product.in_stock !== false && product.index !== exclude)
      .map((product) => ({ product, score: scoreProduct(product, keywords) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.product.index - b.product.index)
      .slice(0, 4)
      .map((item) => slimProduct(item.product))
    return NextResponse.json(picks)
  } catch {
    return NextResponse.json([])
  }
}
