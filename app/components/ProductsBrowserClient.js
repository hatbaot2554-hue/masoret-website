'use client'

import { useMemo, useState } from 'react'
import ProductCard from './ProductCard'
import { useLanguage } from './LanguageRuntime'
import { translateProductField, translateProductName } from '../lib/i18n'

function matchesProduct(product, query) {
  const q = String(query || '').trim().toLowerCase()
  if (!q) return true
  const fields = [
    product.name,
    translateProductName(product, 'en'),
    product.sku,
    product.description,
    translateProductField(product.description, 'en'),
    product.full_description,
    translateProductField(product.full_description, 'en'),
    product.category,
    product.parent_category,
    product.child_category,
    ...(product.categories || []),
    ...(product.tags || []),
  ]
  return fields.some((field) => String(field || '').toLowerCase().includes(q))
}

function buildPageHref(page, category, search, sort, tag) {
  let href = '/products?page=' + page
  if (category) href += '&category=' + encodeURIComponent(category)
  if (search) href += '&search=' + encodeURIComponent(search)
  if (tag) href += '&tag=' + encodeURIComponent(tag)
  if (sort) href += '&sort=' + sort
  return href
}

function Pagination({ page, totalPages, category, search, sort, tag }) {
  const { t } = useLanguage()

  if (totalPages <= 1) return null

  const pages = []
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i)
  } else {
    pages.push(1)
    if (page > 3) pages.push('...')
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i)
    if (page < totalPages - 2) pages.push('...')
    pages.push(totalPages)
  }

  const btnBase = {
    minWidth: '40px',
    height: '40px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1.5px solid #EDE6D9',
    fontSize: '14px',
    fontFamily: 'Heebo, sans-serif',
    textDecoration: 'none',
    cursor: 'pointer',
    transition: 'all 0.15s',
    padding: '0 8px',
  }

  return (
    <div className="products-pagination" aria-label={t('דפדוף בין עמודים', 'Product pages')}>
      <div className="products-pagination-status">
        {t('עמוד', 'Page')} {page} {t('מתוך', 'of')} {totalPages}
      </div>
      <div className="products-pagination-controls">
      {page > 1 ? (
        <a href={buildPageHref(page - 1, category, search, sort, tag)} style={{ ...btnBase, background: 'transparent', color: '#C9A84C', borderColor: '#C9A84C' }}>→ הקודם</a>
      ) : (
        <span style={{ ...btnBase, background: '#F8F4EE', color: '#CCC', borderColor: '#EDE6D9', cursor: 'default' }}>→ הקודם</span>
      )}

      {pages.map((p, i) =>
        p === '...' ? (
          <span key={'dots-' + i} style={{ ...btnBase, border: 'none', color: '#6B5C3E', cursor: 'default' }}>...</span>
        ) : (
          <a
            key={p}
            href={buildPageHref(p, category, search, sort, tag)}
            style={{
              ...btnBase,
              background: p === page ? '#C9A84C' : '#fff',
              color: p === page ? '#1A2332' : '#2C2416',
              borderColor: p === page ? '#C9A84C' : '#EDE6D9',
              fontWeight: p === page ? '700' : '400',
            }}
          >
            {p}
          </a>
        )
      )}

      {page < totalPages ? (
        <a href={buildPageHref(page + 1, category, search, sort, tag)} style={{ ...btnBase, background: 'transparent', color: '#C9A84C', borderColor: '#C9A84C' }}>הבא ←</a>
      ) : (
        <span style={{ ...btnBase, background: '#F8F4EE', color: '#CCC', borderColor: '#EDE6D9', cursor: 'default' }}>הבא ←</span>
      )}
      </div>
    </div>
  )
}

export default function ProductsBrowserClient({
  pageProducts,
  page,
  totalPages,
  category,
  search,
  sort,
  tag,
}) {
  const { lang, t } = useLanguage()
  const [liveSearch, setLiveSearch] = useState('')
  const initialProducts = Array.isArray(pageProducts) ? pageProducts : []
  // The search filters only the products already on this page, so the browser
  // never receives the full catalog.
  const liveProducts = useMemo(
    () => initialProducts.filter((product) => matchesProduct(product, liveSearch)),
    [initialProducts, liveSearch]
  )
  const showingLive = liveSearch.trim().length > 0
  const activeProducts = showingLive ? liveProducts : initialProducts

  return (
    <div>
      <div className="inline-product-search">
        <label className="inline-product-search-field">
          <span className="sr-only">חיפוש בתוך הדף</span>
          <input
            value={liveSearch}
            onChange={(event) => setLiveSearch(event.target.value)}
            placeholder={t('שם הספר או שם המחבר או חלק ממנו', 'Book title, author, or part of it')}
            type="search"
          />
        </label>
        {showingLive && (
          <>
            <span className="inline-product-search-count">
              {liveProducts.length} {t('מוצרים נמצאו', 'products found')}
            </span>
            <a className="inline-product-search-all" href={'/products?search=' + encodeURIComponent(liveSearch)}>
              {t('חפש בכל הקטלוג', 'Search the full catalog')}
            </a>
          </>
        )}
      </div>

      {activeProducts.length > 0 ? (
        <div>
          <div className="products-grid">
            {activeProducts.map((product) => (
              <ProductCard key={product.index} product={product} index={product.index} />
            ))}
          </div>
          {!showingLive && <Pagination page={page} totalPages={totalPages} category={category} search={search} sort={sort} tag={tag} />}
        </div>
      ) : (
        <div style={{ textAlign: 'center', padding: '80px', background: '#F8F4EE', color: '#6B5C3E' }}>
          <p style={{ fontSize: '18px', marginBottom: '12px' }}>
            {t('לא נמצאו מוצרים עבור', 'No products found for')} "{liveSearch}"
          </p>
          <p style={{ fontSize: '14px' }}>{t('נסה מילה קצרה יותר או כתיב אחר.', 'Try a shorter word or a different spelling.')}</p>
        </div>
      )}
    </div>
  )
}
