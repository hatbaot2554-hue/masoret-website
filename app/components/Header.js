'use client'
import React, { useState, useEffect, useRef } from 'react'
import { useCart } from './CartContext'
import { useRouter } from 'next/navigation'
import { productHref } from '../lib/productIdentity.mjs'
import { LanguageToggle, useLanguage } from './LanguageRuntime'
import { translateCategoryName, translateProductName, translateText } from '../lib/i18n'
import { categoryNodes, categoryHref, flattenCategories } from '../lib/sourceCategories.mjs'

export default function Header() {
  const { totalItems } = useCart()
  const { lang, t } = useLanguage()
  const [search, setSearch] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [allProducts, setAllProducts] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [categoryTree, setCategoryTree] = useState([])
  const [extraCategories, setExtraCategories] = useState([])
  const [activeParent, setActiveParent] = useState(null)
  const [submenuPosition, setSubmenuPosition] = useState(null)
  const [isMobile, setIsMobile] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [expandedMobile, setExpandedMobile] = useState(null)
  const router = useRouter()
  const searchRef = useRef(null)
  const catRef = useRef(null)
  const leaveTimer = useRef(null)
  const scrollTimer = useRef(null)
  const catBarRef = useRef(null)
  const isHovering = useRef(false)
  const scrollDir = useRef(1)

  useEffect(() => {
    fetch('https://raw.githubusercontent.com/hatbaot2554-hue/masoret-automation/refs/heads/main/products.json', { cache: 'no-store' })
      .then(r => r.json())
      .then(data => setAllProducts(data.map((p, i) => ({ ...p, index: i }))))
      .catch(() => {})

    fetch('https://raw.githubusercontent.com/hatbaot2554-hue/masoret-automation/refs/heads/main/categories.json', { cache: 'no-store' })
      .then(r => r.json())
      .then(data => {
        const existing = Array.isArray(data) ? data : []
        const nodes = categoryNodes(existing).map(node => ({ ...node, parent: node.name }))
        // הסרגל העליון מציג רק את הקטגוריות של התפריט באתר המקורי (id שמתחיל ב-menu:).
        const menuNodes = nodes.filter(node => String(node.id || '').startsWith('menu:'))
        const restNodes = nodes.filter(node => !String(node.id || '').startsWith('menu:'))
        if (menuNodes.length > 0) {
          setCategoryTree(menuNodes)
          setExtraCategories(restNodes)
        } else {
          setCategoryTree(nodes)
          setExtraCategories([])
        }
      })
      .catch(() => { setCategoryTree([]); setExtraCategories([]) })

    function checkSize() { setIsMobile(window.innerWidth < 900) }
    checkSize()
    window.addEventListener('resize', checkSize)
    return function() { window.removeEventListener('resize', checkSize) }
  }, [])

  useEffect(() => {
    if (categoryTree.length === 0) return
    scrollTimer.current = setInterval(function() {
      if (!catBarRef.current || isHovering.current) return
      var bar = catBarRef.current
      var max = bar.scrollWidth - bar.clientWidth
      bar.scrollLeft += scrollDir.current * 130
      if (bar.scrollLeft >= max) scrollDir.current = -1
      if (bar.scrollLeft <= 0) scrollDir.current = 1
    }, 2000)
    return function() { clearInterval(scrollTimer.current) }
  }, [categoryTree])

  useEffect(() => {
    function handleClick(e) {
      if (searchRef.current && !searchRef.current.contains(e.target)) setShowSuggestions(false)
      if (catRef.current && !catRef.current.contains(e.target)) setActiveParent(null)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  useEffect(() => {
    if (!search.trim() || search.length < 2) { setSuggestions([]); setShowSuggestions(false); return }
    const q = search.toLowerCase()
    const results = allProducts.filter(p =>
      p.name?.toLowerCase().includes(q) ||
      translateProductName(p, 'en').toLowerCase().includes(q) ||
      p.sku?.toLowerCase().includes(q) ||
      p.description?.toLowerCase().includes(q) ||
      translateText(p.description || '', 'en').toLowerCase().includes(q)
    ).slice(0, 8)
    setSuggestions(results)
    setShowSuggestions(true)
  }, [search, allProducts])

  function highlight(text, query) {
    if (!text || !query) return text
    const parts = text.split(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'))
    return parts.map((part, i) =>
      part.toLowerCase() === query.toLowerCase()
        ? <mark key={i} style={{ background: '#C9A84C', color: '#1A2332', padding: '0 1px', borderRadius: '2px' }}>{part}</mark>
        : part
    )
  }

  function handleSearch(e) {
    e.preventDefault()
    if (search.trim()) {
      setShowSuggestions(false)
      router.push('/products?search=' + encodeURIComponent(search.trim()))
    }
  }

  function handleSelect(product) {
    setShowSuggestions(false)
    setSearch('')
    router.push(productHref(product))
  }

  function handleMenuEnter(parentName, event) {
    isHovering.current = true
    if (leaveTimer.current) clearTimeout(leaveTimer.current)
    if (event?.currentTarget) {
      const rect = event.currentTarget.getBoundingClientRect()
      setSubmenuPosition({
        top: rect.bottom + 2,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 240)),
      })
    }
    setActiveParent(parentName)
  }

  function handleMenuLeave() {
    isHovering.current = false
    leaveTimer.current = setTimeout(function() { setActiveParent(null); setSubmenuPosition(null) }, 200)
  }

  function scrollBar(dir) {
    if (catBarRef.current) catBarRef.current.scrollLeft += dir * 150
  }

  if (isMobile) {
    return (
      <header className="site-header" data-no-auto-translate style={{ background: 'var(--navy)', borderBottom: '2px solid var(--gold)', width: '100%' }}>
        <div style={{ background: 'var(--gold)', color: 'var(--navy)', textAlign: 'center', fontSize: '12px', fontWeight: '500', padding: '5px 10px' }}>
          {t('שירות לקוחות א׳-ה׳ 9:00-15:00 | משלוחים עד 10 ימי עסקים', 'Customer service Sun-Thu 9:00-15:00 | Delivery up to 10 business days')}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px' }}>
          <button onClick={() => setMenuOpen(!menuOpen)}
            style={{ background: 'none', border: 'none', color: 'var(--gold)', fontSize: '26px', cursor: 'pointer', padding: '4px 8px' }}>
            {menuOpen ? '✕' : '☰'}
          </button>
          <a href="/" style={{ textDecoration: 'none', textAlign: 'center' }}>
            <img className="brand-logo-img-mobile" src="/brand/masoret-logo.svg" alt={t('המרכז למסורת יהודית', 'Jewish Heritage Center')} />
            <span style={{ fontFamily: 'serif', fontSize: '17px', fontWeight: '900', color: 'var(--gold)' }}>המרכז למסורת יהודית</span>
          </a>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <LanguageToggle compact />
            <a href="/wishlist" style={{ color: 'var(--gold)', textDecoration: 'none', fontSize: '22px' }}>❤️</a>
            <a href="/account" style={{ color: 'var(--gold)', textDecoration: 'none', fontSize: '22px' }}>👤</a>
            <a href="/cart" style={{ color: 'var(--gold)', textDecoration: 'none', fontSize: '22px', position: 'relative', padding: '4px 8px' }}>
              🛒
              {totalItems > 0 && (
                <span style={{ position: 'absolute', top: '0', right: '0', background: '#c0392b', color: '#fff', borderRadius: '50%', width: '18px', height: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: '700' }}>
                  {totalItems}
                </span>
              )}
            </a>
          </div>
        </div>
        <div style={{ padding: '0 12px 10px' }}>
          <form onSubmit={handleSearch} style={{ display: 'flex' }}>
            <input type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder={t('חיפוש...', 'Search...')}
              style={{ flex: 1, padding: '9px 12px', border: 'none', fontSize: '14px', fontFamily: 'Heebo, sans-serif', outline: 'none', background: 'rgba(255,255,255,0.95)', color: '#2C2416', direction: 'rtl' }} />
            <button type="submit" style={{ background: 'var(--gold)', color: 'var(--navy)', border: 'none', padding: '9px 14px', cursor: 'pointer', fontSize: '16px' }}>🔍</button>
          </form>
        </div>
        {menuOpen && (
          <div style={{ background: '#1A2332', borderTop: '1px solid rgba(201,168,76,0.3)', maxHeight: '70vh', overflowY: 'auto' }}>
            <a href="/products" style={{ display: 'block', padding: '13px 20px', color: 'rgba(255,255,255,0.85)', textDecoration: 'none', fontSize: '15px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>{t('כל הספרים', 'All books')}</a>
            {categoryTree.map(function(item) {
              var isExpanded = expandedMobile === item.parent
              return (
                <div key={item.parent}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                    <a href={categoryHref(item)}
                      style={{ flex: 1, display: 'block', padding: '13px 20px', color: 'var(--gold)', textDecoration: 'none', fontSize: '14px', fontWeight: '700' }}>
                      {translateCategoryName(item.parent, lang)}
                    </a>
                    {item.children && item.children.length > 0 && (
                      <button onClick={() => setExpandedMobile(isExpanded ? null : item.parent)}
                        style={{ background: 'none', border: 'none', color: 'var(--gold)', fontSize: '18px', padding: '13px 16px', cursor: 'pointer' }}>
                        {isExpanded ? '▴' : '▾'}
                      </button>
                    )}
                  </div>
                  {isExpanded && item.children && flattenCategories(item.children).map(function(child) {
                    return (
                      <a key={child.id || child.name} href={categoryHref(child)}
                        style={{ display: 'block', padding: '10px 36px', paddingInlineStart: 36 + child.depth * 18, color: 'rgba(255,255,255,0.65)', textDecoration: 'none', fontSize: '13px', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        {translateCategoryName(child.name, lang)}
                      </a>
                    )
                  })}
                </div>
              )
            })}
            {extraCategories.length > 0 && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
                  <a href="/products" style={{ flex: 1, display: 'block', padding: '13px 20px', color: 'var(--gold)', textDecoration: 'none', fontSize: '14px', fontWeight: '700' }}>{t('עוד קטגוריות', 'More categories')}</a>
                  <button onClick={() => setExpandedMobile(expandedMobile === '__extra__' ? null : '__extra__')}
                    style={{ background: 'none', border: 'none', color: 'var(--gold)', fontSize: '18px', padding: '13px 16px', cursor: 'pointer' }}>
                    {expandedMobile === '__extra__' ? '▴' : '▾'}
                  </button>
                </div>
                {expandedMobile === '__extra__' && extraCategories.map(function(child) {
                  return (
                    <a key={child.id || child.name} href={categoryHref(child)}
                      style={{ display: 'block', padding: '10px 36px', color: 'rgba(255,255,255,0.65)', textDecoration: 'none', fontSize: '13px', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      {translateCategoryName(child.name, lang)}
                    </a>
                  )
                })}
              </div>
            )}
            <a href="/track" style={{ display: 'block', padding: '13px 20px', color: 'rgba(255,255,255,0.85)', textDecoration: 'none', fontSize: '15px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>{t('מעקב הזמנה', 'Track order')}</a>
            <a href="/wishlist" style={{ display: 'block', padding: '13px 20px', color: 'rgba(255,255,255,0.85)', textDecoration: 'none', fontSize: '15px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>❤️ {t('מועדפים', 'Wishlist')}</a>
            <a href="/account" style={{ display: 'block', padding: '13px 20px', color: 'rgba(255,255,255,0.85)', textDecoration: 'none', fontSize: '15px', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>👤 {t('אזור אישי', 'My account')}</a>
            <a href="/contact" style={{ display: 'block', padding: '13px 20px', color: 'rgba(255,255,255,0.85)', textDecoration: 'none', fontSize: '15px' }}>{t('צור קשר', 'Contact')}</a>
          </div>
        )}
      </header>
    )
  }

  return (
    <header className="site-header" data-no-auto-translate style={{ background: 'var(--navy)', borderBottom: '2px solid var(--gold)', width: '100%' }}>
      <div style={{ background: 'var(--gold)', color: 'var(--navy)', textAlign: 'center', fontSize: '13px', fontWeight: '500', padding: '6px' }}>
        {t('שירות לקוחות: א׳-ה׳ 9:00-15:00 | משלוחים עד 10 ימי עסקים', 'Customer service: Sun-Thu 9:00-15:00 | Delivery up to 10 business days')}
      </div>

      <div style={{ maxWidth: '1400px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px', gap: '20px' }}>
        <a href="/" style={{ textDecoration: 'none', flexShrink: 0 }}>
          <img className="brand-logo-img" src="/brand/masoret-logo.svg" alt={t('המרכז למסורת יהודית', 'Jewish Heritage Center')} />
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span style={{ fontFamily: 'serif', fontSize: '24px', fontWeight: '900', color: 'var(--gold)', lineHeight: 1.1 }}>{t('המרכז למסורת יהודית', 'Jewish Heritage Center')}</span>
            <span style={{ fontSize: '11px', color: 'rgba(255,255,255,0.6)' }}>{t('ספרי קודש ויהדות • מאז תמיד', 'Jewish books and Judaica • Since always')}</span>
          </div>
        </a>

        <div ref={searchRef} style={{ flex: 1, maxWidth: '500px', position: 'relative' }}>
          <form onSubmit={handleSearch} style={{ display: 'flex' }}>
            <input type="text" value={search} onChange={e => setSearch(e.target.value)}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              placeholder={t('חיפוש לפי שם או מק"ט...', 'Search by name or SKU...')}
              style={{ flex: 1, padding: '9px 14px', border: 'none', fontSize: '14px', fontFamily: 'Heebo, sans-serif', outline: 'none', background: 'rgba(255,255,255,0.95)', color: '#2C2416', direction: 'rtl' }} />
            <button type="submit" style={{ background: 'var(--gold)', color: 'var(--navy)', border: 'none', padding: '9px 16px', cursor: 'pointer', fontSize: '16px', fontWeight: '700' }}>🔍</button>
          </form>

          {showSuggestions && suggestions.length > 0 && (
            <div style={{ position: 'absolute', top: '100%', right: 0, left: 0, background: '#fff', border: '1px solid #EDE6D9', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', zIndex: 1000, maxHeight: '400px', overflowY: 'auto' }}>
              {suggestions.map(product => (
                <div key={product.index} onClick={() => handleSelect(product)}
                  style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid #f0ebe0' }}
                  onMouseEnter={e => { e.currentTarget.style.background = '#F8F4EE' }}
                  onMouseLeave={e => { e.currentTarget.style.background = '#fff' }}>
                  <div style={{ width: '44px', height: '44px', flexShrink: 0, background: '#EDE6D9', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {product.image ? <img src={product.image} alt={product.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span style={{ fontSize: '20px' }}>📖</span>}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#2C2416', lineHeight: 1.3, direction: lang === 'en' ? 'ltr' : 'rtl' }}>{highlight(translateProductName(product, lang), search)}</div>
                    {product.sku && <div style={{ fontSize: '12px', color: '#999', marginTop: '2px' }}>{t('מק"ט', 'SKU')}: {highlight(product.sku, search)}</div>}
                  </div>
                  <div style={{ fontFamily: 'serif', fontSize: '15px', color: '#8B6914', fontWeight: '700', flexShrink: 0 }}>₪{Math.ceil(parseFloat(product.price || 0))}</div>
                </div>
              ))}
              <div onClick={handleSearch}
                style={{ padding: '10px 14px', textAlign: 'center', fontSize: '13px', color: '#8B6914', cursor: 'pointer', fontWeight: '600', background: '#F8F4EE', borderTop: '1px solid #EDE6D9' }}
                onMouseEnter={e => { e.currentTarget.style.background = '#EDE6D9' }}
                onMouseLeave={e => { e.currentTarget.style.background = '#F8F4EE' }}>
                {t('לכל התוצאות עבור', 'All results for')} &quot;{search}&quot; ←
              </div>
            </div>
          )}
        </div>

        {/* ===== NAV ===== */}
        <nav style={{ display: 'flex', gap: '16px', alignItems: 'center', flexShrink: 0 }}>
          <a href="/products" style={{ color: 'rgba(255,255,255,0.8)', textDecoration: 'none', fontSize: '14px' }}>{t('כל הספרים', 'All books')}</a>
          <a href="/track" style={{ color: 'rgba(255,255,255,0.8)', textDecoration: 'none', fontSize: '14px' }}>{t('מעקב הזמנה', 'Track order')}</a>
          <a href="/contact" style={{ color: 'rgba(255,255,255,0.8)', textDecoration: 'none', fontSize: '14px' }}>{t('צור קשר', 'Contact')}</a>
          <a href="/wishlist" style={{ color: 'rgba(255,255,255,0.8)', textDecoration: 'none', fontSize: '14px' }}>❤️ {t('מועדפים', 'Wishlist')}</a>
          <LanguageToggle />

          {/* עגלה */}
          <a href="/cart" style={{ background: 'var(--gold)', color: 'var(--navy)', padding: '9px 18px', textDecoration: 'none', fontSize: '14px', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '6px' }}>
            🛒
            {totalItems > 0 && (
              <span style={{ background: '#c0392b', color: '#fff', borderRadius: '50%', width: '20px', height: '20px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '700' }}>
                {totalItems}
              </span>
            )}
            {t('עגלה', 'Cart')}
          </a>

          {/* אזור אישי — מרוחק מהעגלה */}
          <a href="/account"
            style={{
              marginRight: '8px',
              color: 'rgba(255,255,255,0.8)', textDecoration: 'none', fontSize: '14px',
              display: 'flex', alignItems: 'center', gap: '5px',
              border: '1px solid rgba(255,255,255,0.2)', borderRadius: '20px',
              padding: '7px 14px', transition: 'all 0.2s',
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--gold)'; e.currentTarget.style.color = 'var(--gold)' }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)'; e.currentTarget.style.color = 'rgba(255,255,255,0.8)' }}>
            👤 {t('אזור אישי', 'My account')}
          </a>
        </nav>
      </div>

      {categoryTree.length > 0 && (
        <div ref={catRef} style={{ background: 'rgba(0,0,0,0.25)', borderTop: '1px solid rgba(201,168,76,0.3)', position: 'relative' }}
          onMouseEnter={() => { isHovering.current = true }}
          onMouseLeave={() => { isHovering.current = false }}>
          <button onClick={() => scrollBar(-1)}
            style={{ position: 'absolute', left: '4px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(201,168,76,0.3)', border: 'none', color: 'var(--gold)', cursor: 'pointer', zIndex: 10, padding: '4px 8px', fontSize: '14px', borderRadius: '3px' }}>
            ‹
          </button>
          <div ref={catBarRef}
            className="category-scrollbar"
            style={{ margin: '0 36px', display: 'flex', flexWrap: 'nowrap', overflowX: 'auto', overflowY: 'hidden', scrollBehavior: 'smooth', paddingBottom: '7px' }}>
            {categoryTree.map(function(item) {
              var isActive = activeParent === item.parent
              var hasChildren = item.children && item.children.length > 0
              return React.createElement('div', {
                key: item.parent,
                style: { position: 'static', flexShrink: 0 },
                onMouseEnter: function(event) { handleMenuEnter(item.parent, event) },
                onMouseLeave: handleMenuLeave
              },
                React.createElement('a', {
                  href: categoryHref(item),
                  style: { display: 'block', padding: '11px 14px', color: isActive ? 'var(--gold)' : 'rgba(255,255,255,0.85)', textDecoration: 'none', fontSize: '13px', fontWeight: '500', borderBottom: isActive ? '2px solid var(--gold)' : '2px solid transparent', whiteSpace: 'nowrap' }
                }, translateCategoryName(item.parent, lang), hasChildren ? ' ▾' : ''),
                isActive && hasChildren ? React.createElement('div', {
                  style: { position: 'fixed', top: submenuPosition?.top || 0, left: submenuPosition?.left || 0, background: '#fff', border: '1px solid #EDE6D9', boxShadow: '0 6px 20px rgba(0,0,0,0.15)', zIndex: 9999, minWidth: '220px', maxHeight: '70vh', overflowY: 'auto' },
                  onMouseEnter: function() { handleMenuEnter(item.parent) },
                  onMouseLeave: handleMenuLeave
                },
                  flattenCategories(item.children).map(function(child) {
                    return React.createElement('a', {
                      key: child.id || child.name,
                      href: categoryHref(child),
                      style: { display: 'block', padding: '10px 18px', paddingInlineStart: 18 + child.depth * 18, maxWidth: 'min(420px, 90vw)', whiteSpace: 'normal', color: '#2C2416', textDecoration: 'none', fontSize: '14px', borderBottom: '1px solid #f0ebe0' },
                      onMouseEnter: function(e) { e.currentTarget.style.background = '#F8F4EE'; e.currentTarget.style.color = '#8B6914' },
                      onMouseLeave: function(e) { e.currentTarget.style.background = '#fff'; e.currentTarget.style.color = '#2C2416' }
                    }, translateCategoryName(child.name, lang))
                  })
                ) : null
              )
            })}
            {extraCategories.length > 0 && (
              <div style={{ position: 'static', flexShrink: 0 }}
                onMouseEnter={function(event) { handleMenuEnter('__extra__', event) }}
                onMouseLeave={handleMenuLeave}>
                <a href="/products"
                  style={{ display: 'block', padding: '11px 14px', color: activeParent === '__extra__' ? 'var(--gold)' : 'rgba(255,255,255,0.85)', textDecoration: 'none', fontSize: '13px', fontWeight: '500', borderBottom: activeParent === '__extra__' ? '2px solid var(--gold)' : '2px solid transparent', whiteSpace: 'nowrap' }}>
                  {t('עוד קטגוריות', 'More categories')} ▾
                </a>
                {activeParent === '__extra__' && (
                  <div style={{ position: 'fixed', top: submenuPosition?.top || 0, left: submenuPosition?.left || 0, background: '#fff', border: '1px solid #EDE6D9', boxShadow: '0 6px 20px rgba(0,0,0,0.15)', zIndex: 9999, minWidth: '240px', maxHeight: '70vh', overflowY: 'auto' }}
                    onMouseEnter={function() { handleMenuEnter('__extra__') }}
                    onMouseLeave={handleMenuLeave}>
                    {extraCategories.map(function(child) {
                      return React.createElement('a', {
                        key: child.id || child.name,
                        href: categoryHref(child),
                        style: { display: 'block', padding: '10px 18px', color: '#2C2416', textDecoration: 'none', fontSize: '14px', borderBottom: '1px solid #f0ebe0' },
                        onMouseEnter: function(e) { e.currentTarget.style.background = '#F8F4EE'; e.currentTarget.style.color = '#8B6914' },
                        onMouseLeave: function(e) { e.currentTarget.style.background = '#fff'; e.currentTarget.style.color = '#2C2416' }
                      }, translateCategoryName(child.name, lang))
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
          <button onClick={() => scrollBar(1)}
            style={{ position: 'absolute', right: '4px', top: '50%', transform: 'translateY(-50%)', background: 'rgba(201,168,76,0.3)', border: 'none', color: 'var(--gold)', cursor: 'pointer', zIndex: 10, padding: '4px 8px', fontSize: '14px', borderRadius: '3px' }}>
            ›
          </button>
        </div>
      )}
    </header>
  )
}
