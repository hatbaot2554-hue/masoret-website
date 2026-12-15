'use client'
import { useState, useEffect } from 'react'
import { useCart } from '../../components/CartContext'
import { useWishlist } from '../../components/WishlistContext'
import { useLanguage } from '../../components/LanguageRuntime'
import { translateCategoryName, translateProductField, translateProductName, translateText } from '../../lib/i18n'
import { loadCustomerDetails, saveCustomerDetails } from '../../lib/customerDetails'
import ReviewsCarousel from '../../components/ReviewsCarousel'
import SmartImage from '../../components/SmartImage'
import { fullImageUrl } from '../../lib/productImages.mjs'
import RecentlyViewed from '../../components/RecentlyViewed'
import SeasonalAddons from '../../components/SeasonalAddons'
import { fileToAttachment } from '../../lib/engravingAttachment.mjs'
import { productTags, tagHref } from '../../lib/productTags.mjs'

function formatPrice(price) {
  const p = parseFloat(price || 0)
  if (p < 10) return Math.ceil(p * 2) / 2
  return Math.ceil(p)
}

function cleanProductText(value) {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function readableAttributeName(value) {
  const text = String(value || '').replace('attribute_', '')
  try {
    return decodeURIComponent(text).replace(/-/g, ' ')
  } catch {
    return text.replace(/-/g, ' ')
  }
}

function variationOptionKey(value) {
  return String(value || '').trim().toLowerCase()
}

function selectedVariationImage(variation) {
  return variation?.image || variation?.images?.[0] || ''
}

function shortProductSummary(product) {
  const text = cleanProductText(product.description || product.full_description || '')
  if (!text) return ''
  const parts = text
    .split(/[.!?;]+|\s-\s|\n+/)
    .map(part => part.trim())
    .filter(Boolean)
  const summary = (parts.length ? parts.slice(0, 2).join('. ') : text).trim()
  return summary.length > 280 ? summary.slice(0, 277).trim() + '...' : summary
}

function productSpecItems(product) {
  const text = cleanProductText([product.description, product.full_description].filter(Boolean).join(' '))
  const details = []
  const add = (label, value) => {
    const cleanValue = cleanProductText(value)
    if (cleanValue && !details.some(item => item.label === label && item.value === cleanValue)) {
      details.push({ label, value: cleanValue })
    }
  }

  add('מק"ט', product.sku)
  add('קטגוריה', product.category || product.parent_category)

  const authorMatch = text.match(/(?:מאת|מחבר|הרב)\s+([^.,;|]{2,45})/)
  if (authorMatch) add('מחבר', authorMatch[1])

  const publisherMatch = text.match(/(?:הוצאת|בהוצאת)\s+([^.,;|]{2,35})/)
  if (publisherMatch) add('הוצאה', publisherMatch[1])

  const sizeMatch = text.match(/(\d{1,2}\s*[x×]\s*\d{1,2}|\d{1,2}\s*ס["״']?מ)/)
  if (sizeMatch) add('גודל', sizeMatch[0])

  const bindingMatch = text.match(/כריכ(?:ה|ת)\s+([^.,;|]{2,24})/)
  if (bindingMatch) add('כריכה', bindingMatch[1])

  const pagesMatch = text.match(/(\d{2,4})\s*(?:עמודים|עמ׳|דפים)/)
  if (pagesMatch) add('עמודים', pagesMatch[1])

  return details.slice(0, 6)
}

function productLongDescriptionSections(product, lang) {
  const text = translateProductField(product.full_description || product.description || '', lang)
  if (!text) return []
  const parts = text
    .split(/(?:\.\s+|\n+|;+\s*)/)
    .map((part) => part.trim())
    .filter(Boolean)

  if (!parts.length) return []

  const intro = parts.slice(0, 2).join('. ')
  const rest = parts.slice(2, 7)
  return [
    { title: lang === 'en' ? 'What this book includes' : 'מה כולל הספר', text: intro },
    ...(rest.length ? [{ title: lang === 'en' ? 'Additional details' : 'פרטים נוספים', items: rest }] : []),
  ]
}

function firstCleanValue(...values) {
  return values.map(cleanProductText).find(Boolean) || ''
}

function findCleanDetail(text, patterns) {
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (match && match[1]) return cleanProductText(match[1])
  }
  return ''
}

function enhancedProductSpecItems(product) {
  const text = cleanProductText([product.description, product.full_description].filter(Boolean).join(' '))
  const base = productSpecItems(product)
  const byLabel = new Map(base.map((item) => [item.label, item.value]))

  const set = (label, value) => {
    const cleanValue = cleanProductText(value)
    if (cleanValue) byLabel.set(label, cleanValue)
  }

  set('מחבר', firstCleanValue(
    product.author,
    product.writer,
    product.rabbi,
    findCleanDetail(text, [
      /(?:מאת|מחבר|המחבר|הרב המחבר|הרב)\s*[:\-]?\s*([^.,;|]{2,55})/,
      /(?:Author|By)\s*[:\-]?\s*([^.,;|]{2,55})/i,
    ])
  ))

  set('הוצאה לאור', firstCleanValue(
    product.publisher,
    product.brand,
    product.publishers,
    findCleanDetail(text, [
      /(?:הוצאת|בהוצאת|הוצאה לאור|הוצאה)\s*[:\-]?\s*([^.,;|]{2,45})/,
      /(?:Publisher|Published by)\s*[:\-]?\s*([^.,;|]{2,45})/i,
    ])
  ))

  const explicitWidth = findCleanDetail(text, [
    /(?:רוחב)\s*[:\-]?\s*(\d{1,3}(?:\.\d+)?\s*(?:ס"מ|סמ|cm)?)/i,
  ])
  const explicitLength = findCleanDetail(text, [
    /(?:אורך|גובה)\s*[:\-]?\s*(\d{1,3}(?:\.\d+)?\s*(?:ס"מ|סמ|cm)?)/i,
  ])
  const sizePair = findCleanDetail(text, [
    /(\d{1,3}(?:\.\d+)?\s*(?:x|X|×|על)\s*\d{1,3}(?:\.\d+)?\s*(?:ס"מ|סמ|cm)?)/,
  ])
  const dimensions = explicitLength && explicitWidth
    ? `אורך ${explicitLength} / רוחב ${explicitWidth}`
    : sizePair
  set('מידות', dimensions)

  const binding = findCleanDetail(text, [
    /(?:כריכה|כריכת)\s*[:\-]?\s*([^.,;|]{2,28})/,
    /(?:Binding)\s*[:\-]?\s*([^.,;|]{2,28})/i,
  ])
  set('כריכה', binding)

  return Array.from(byLabel, ([label, value]) => ({ label, value })).slice(0, 8)
}

const ENGRAVING_PRICING_TEXT = `• הקדשה על ספרים בודדים - 15 ש"ח לספר
- גלופה עד 100 ספרים - 170 ש"ח לכל הכמות. תישלח אליכם סקיצה לאישור.
- מעל 100 ספרים - כל ספר נוסף 1 ש"ח
- לא לשכוח להוסיף לסל גם את כמות הספרים לרכישה
- במידה ובחרתם בהטבעת גלופה, ואתם רוכשים כמה סוגי מוצרים, נא להוסיף בהערת הרכישה על אלו מוצרים תרצו להטביע.`

const FAQ_ITEMS = [
  { q: 'כמה זמן לוקח המשלוח?', a: 'המשלוח מגיע בדרך כלל עד 10 ימי עסקים. במקרים חריגים ייתכן עיכוב קצר.' },
  { q: 'מה מדיניות הביטול?', a: 'ניתן לבטל הזמנה בהודעה בכתב לדוא"ל hatbaot2554@gmail.com. דמי ביטול: 5% מסכום העסקה או 100 ש"ח (לפי הנמוך).' },
  { q: 'האם ניתן להזמין הטבעה אישית?', a: 'כן! ניתן להוסיף הטבעת הקדשה — על ספרים בודדים (עד 13) או גלופה לכמות גדולה. פרטים ומחירון מופיעים בדף המוצר.' },
  { q: 'האם יש אפשרות לאיסוף עצמי?', a: 'כן, ניתן לאסוף מהחנות שלנו: מנחם בגין 52, בני ברק. ללא עלות משלוח.' },
  { q: 'איך משלמים?', a: 'שולחים בקשת הזמנה ללא חיוב. נחזור אליך לאישור המחיר, המשלוח ומועד התשלום.' },
]

function StarRating({ count = 5, size = 14 }) {
  return (
    <span style={{ color: '#C9A84C', fontSize: `${size}px`, letterSpacing: '1px' }}>
      {'★'.repeat(count)}{'☆'.repeat(5 - count)}
    </span>
  )
}

function FAQSection() {
  const [open, setOpen] = useState(null)
  return (
    <div style={{ borderTop: '1px solid #EDE6D9', paddingTop: '40px', marginTop: '40px' }}>
      <h3 style={{ fontFamily: 'Frank Ruhl Libre, serif', fontSize: '22px', fontWeight: '900', marginBottom: '20px' }}>שאלות נפוצות</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {FAQ_ITEMS.map((item, i) => (
          <div key={i} style={{ border: '1px solid #EDE6D9', borderRadius: '4px', overflow: 'hidden' }}>
            <button type="button" onClick={() => setOpen(open === i ? null : i)}
              style={{ width: '100%', padding: '14px 16px', background: open === i ? '#F8F4EE' : '#fff', border: 'none', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: 'Heebo, sans-serif', fontSize: '14px', fontWeight: '600', color: '#2C2416', textAlign: 'right' }}>
              <span>{item.q}</span>
              <span style={{ color: '#8B6914', fontSize: '18px', flexShrink: 0, marginRight: '8px' }}>{open === i ? '−' : '+'}</span>
            </button>
            {open === i && (
              <div style={{ padding: '12px 16px', background: '#F8F4EE', fontSize: '14px', color: '#6B5C3E', lineHeight: 1.8 }}>
                {item.a}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export default function ProductPageClient({ product }) {
  const { addItem } = useCart()
  const { toggleItem, isInWishlist } = useWishlist()
  const { lang, t } = useLanguage()
  const [activeImg, setActiveImg] = useState(product.image || '')
  const [selectedVariation, setSelectedVariation] = useState(null)
  const [selectedAttrs, setSelectedAttrs] = useState({})
  const [addedToCart, setAddedToCart] = useState(false)
  const [engravingError, setEngravingError] = useState('')
  const [quantity, setQuantity] = useState(1)
  const productTagList = productTags(product)
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [orderStatus, setOrderStatus] = useState(null)
  const [orderError, setOrderError] = useState('')
  const [orderId, setOrderId] = useState(null)
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', phone: '', address: '', city: '', note: '' })
  const [customerDetailsLoaded, setCustomerDetailsLoaded] = useState(false)
  const [showQuickBuy, setShowQuickBuy] = useState(false)
  const [waitlistEmail, setWaitlistEmail] = useState('')
  const [waitlistStatus, setWaitlistStatus] = useState(null)
  const [showStickyBar, setShowStickyBar] = useState(false)

  const [engravingType, setEngravingType] = useState('none')
  const [letterColor, setLetterColor] = useState('לשיקול דעתו של המטביע')
  const [engravingText, setEngravingText] = useState('')
  const [engravingQty, setEngravingQty] = useState(1)
  const [bulkType, setBulkType] = useState('')
  const [sketchText, setSketchText] = useState('')
  const [sketchFile, setSketchFile] = useState(null)
  const [extraQty, setExtraQty] = useState(1)
  const MAX_CHARS = 21

  const inStock = product.in_stock !== false
  const finalPrice = formatPrice(product.price)
  const regularFinalPrice = formatPrice(product.regular_our_price || product.price)
  const hasVariations = product.variations && product.variations.length > 0
  const wished = isInWishlist(product.index)

  useEffect(() => {
    const onScroll = () => setShowStickyBar(window.scrollY > 400)
    window.addEventListener('scroll', onScroll)
    // שמירת צפייה
    try {
      const viewed = JSON.parse(localStorage.getItem('recentlyViewed') || '[]')
      const filtered = viewed.filter(p => p.index !== product.index)
      filtered.unshift({ index: product.index, sourceProductId: product.source_product_id || product.product_id, name: displayName, image: product.image, price: product.price })
      localStorage.setItem('recentlyViewed', JSON.stringify(filtered.slice(0, 10)))
    } catch {}
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const image = selectedVariationImage(selectedVariation)
    if (image) setActiveImg(image)
  }, [selectedVariation])

  useEffect(() => {
    setForm(prev => ({ ...prev, ...loadCustomerDetails() }))
    setCustomerDetailsLoaded(true)
  }, [])

  useEffect(() => {
    if (customerDetailsLoaded) saveCustomerDetails(form)
  }, [form, customerDetailsLoaded])

  const engravingExtra = (() => {
    if (engravingType === 'single') return engravingQty * 15
    if (engravingType === 'bulk') {
      if (bulkType === 'up100') return 170
      if (bulkType === 'over100') return 170 + extraQty
    }
    return 0
  })()

  const attributeOptions = (() => {
    const options = {}
    Object.entries(product.attribute_options || {}).forEach(([key, values]) => {
      options[key] = new Map()
      ;(Array.isArray(values) ? values : []).filter(Boolean).forEach((value) => {
        options[key].set(variationOptionKey(value), value)
      })
    })
    ;(product.variations || []).forEach(v => {
      Object.entries(v.attributes || {}).forEach(([key, val]) => {
        if (!options[key]) options[key] = new Map()
        if (val) options[key].set(variationOptionKey(val), val)
      })
    })
    return options
  })()
  const hasSelectableOptions = Object.keys(attributeOptions).length > 0

  const activePrice = selectedVariation ? formatPrice(selectedVariation.price) : finalPrice
  const activeRegularPrice = selectedVariation ? formatPrice(selectedVariation.regular_our_price || selectedVariation.price) : regularFinalPrice
  const totalPrice = activePrice * quantity + engravingExtra
  const displayName = translateProductName(product, lang)
  const summaryText = translateProductField(shortProductSummary(product), lang)
  const specItems = enhancedProductSpecItems(product).map((item) => ({
    label: translateText(item.label, lang),
    value: translateText(item.value, lang),
  }))
  const publisherName = translateCategoryName(product.publisher || product.brand || product.parent_category || product.category || '', lang)
  const longDescriptionSections = productLongDescriptionSections(product, lang)

  function handleAttrChange(attrKey, value) {
    const newAttrs = { ...selectedAttrs, [attrKey]: value }
    setSelectedAttrs(newAttrs)
    const match = (product.variations || []).find(v =>
      Object.entries(newAttrs).every(([k, val]) => !v.attributes[k] || v.attributes[k] === val)
    )
    setSelectedVariation(match || null)
  }

  function buildEngravingNote() {
    if (engravingType === 'none') return ''
    let note = 'הטבעת הקדשה: '
    if (engravingType === 'single') {
      note += `ספרים בודדים | צבע: ${letterColor} | טקסט: "${engravingText}" | כמות: ${engravingQty}`
    } else if (engravingType === 'bulk') {
      note += `גלופה | צבע: ${letterColor} | סוג: ${bulkType === 'up100' ? 'עד 100' : 'מעל 100'}`
      if (sketchText) note += ` | טקסט לסקיצה: "${sketchText}"`
      if (bulkType === 'over100') note += ` | כמות נוספת: ${extraQty}`
    }
    return note
  }

  function validateEngraving() {
    if (engravingType === 'single' && !engravingText.trim()) {
      setEngravingError('יש להזין טקסט להטבעה')
      return false
    }
    if (engravingType === 'bulk' && !bulkType) {
      setEngravingError('יש לבחור סוג גלופה')
      return false
    }
    setEngravingError('')
    return true
  }

  function validateProductOptions() {
    const missingOption = Object.keys(attributeOptions).find(key => !selectedAttrs[key])
    if (missingOption) {
      const label = product.attribute_labels?.[missingOption] || readableAttributeName(missingOption)
      setEngravingError(`יש לבחור ${label}`)
      return false
    }
    if (hasVariations && !selectedVariation) {
      setEngravingError('יש לבחור אפשרות זמינה לפני הוספה לסל')
      return false
    }
    setEngravingError('')
    return true
  }

  async function handleAddToCart() {
    if (!validateProductOptions() || !validateEngraving()) return
    const engravingNote = buildEngravingNote()
    let sketchAttachment
    try {
      sketchAttachment = await fileToAttachment(sketchFile)
    } catch (error) {
      setEngravingError(error.message)
      return
    }
    const engravingData = engravingType !== 'none' ? {
      type: engravingType, letterColor, text: engravingText, qty: engravingQty,
      bulkType, sketchText, extraQty, extraCost: engravingExtra, note: engravingNote,
      sketchFile: sketchAttachment,
    } : null
    const attrsWithEngraving = {
      ...selectedAttrs,
      ...(engravingNote ? { הטבעה: engravingNote } : {})
    }
    addItem(
      { ...product, price: activePrice, original_price: product.original_price },
      quantity, attrsWithEngraving, selectedVariation, engravingData
    )
    setAddedToCart(true)
    setTimeout(() => setAddedToCart(false), 2000)
  }

  async function handleQuickBuy(e) {
    e.preventDefault()
    if (!validateProductOptions() || !validateEngraving()) return
    setOrderStatus('loading')
    setOrderError('')
    try {
      const engravingNote = buildEngravingNote()
      const fullNote = [form.note, engravingNote].filter(Boolean).join(' | ')
      const sketchAttachment = await fileToAttachment(sketchFile)
      const utmSource = typeof window !== 'undefined'
        ? (new URLSearchParams(window.location.search).get('utm_source') || document.referrer || 'direct')
        : 'direct'
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          note: fullNote,
          items: [{
            sourceProductId: product.product_id || product.url,
            sourceProductIndex: product.index,
            variationId: selectedVariation?.variation_id || null,
            name: displayName || product.name || '',
            image: product.image || '',
            sku: selectedVariation?.sku || product.sku || '',
            selectedAttributes: selectedAttrs,
            price: activePrice + engravingExtra / quantity,
            cost: parseFloat(product.original_price || 0),
            quantity,
            engraving: engravingType !== 'none' ? {
              type: engravingType, letterColor, text: engravingText,
              qty: engravingQty, bulkType, sketchText, extraQty, extraCost: engravingExtra,
            } : null,
            sketchFile: sketchAttachment,
          }],
          utm_source: utmSource
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'שגיאה')
      saveCustomerDetails(form)
      setOrderId(data.ourOrderId)
      setOrderStatus('success')
    } catch (err) {
      setOrderStatus('error')
      setOrderError(err.message)
    }
  }

  async function handleWaitlist(e) {
    e.preventDefault()
    if (!waitlistEmail.trim()) return
    setWaitlistStatus('loading')
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: waitlistEmail, productIndex: product.index, productName: displayName || product.name })
      })
      if (!res.ok) throw new Error()
      setWaitlistStatus('success')
    } catch {
      setWaitlistStatus('error')
    }
  }

  function handleChange(e) { setForm({ ...form, [e.target.name]: e.target.value }) }

  function openQuickBuy() {
    setShowQuickBuy(true)
    window.setTimeout(() => {
      document.getElementById('quick-buy-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 80)
  }

  const inputStyle = { width: '100%', padding: '11px 14px', border: '1px solid #EDE6D9', background: '#fff', fontSize: '15px', fontFamily: 'Heebo, sans-serif', color: '#2C2416', outline: 'none' }
  const sectionStyle = { background: '#F8F4EE', border: '1px solid #EDE6D9', borderRadius: '4px', padding: '16px', marginBottom: '16px' }
  const colorBtnStyle = (val) => ({ padding: '8px 16px', border: '1px solid', cursor: 'pointer', fontSize: '14px', borderColor: letterColor === val ? '#8B6914' : '#EDE6D9', background: letterColor === val ? '#8B6914' : '#fff', color: letterColor === val ? '#fff' : '#2C2416' })
  const typeBtnStyle = (val) => ({ padding: '8px 16px', border: '1px solid', cursor: 'pointer', fontSize: '14px', borderColor: engravingType === val ? '#8B6914' : '#EDE6D9', background: engravingType === val ? '#8B6914' : '#fff', color: engravingType === val ? '#fff' : '#2C2416' })
  const bulkBtnStyle = (val) => ({ padding: '8px 16px', border: '1px solid', cursor: 'pointer', fontSize: '14px', borderColor: bulkType === val ? '#8B6914' : '#EDE6D9', background: bulkType === val ? '#8B6914' : '#fff', color: bulkType === val ? '#fff' : '#2C2416' })

  if (orderStatus === 'success') {
    return (
      <div style={{ maxWidth: '600px', margin: '80px auto', padding: '0 24px', textAlign: 'center' }}>
        <div style={{ fontSize: '64px', marginBottom: '16px' }}>✓</div>
        <h2 style={{ fontFamily: 'serif', fontSize: '28px', marginBottom: '12px' }}>בקשת ההזמנה התקבלה</h2>
        <p style={{ color: '#6B5C3E', marginBottom: '24px', lineHeight: 1.8 }}>תודה {form.firstName}. לא בוצע חיוב. הבקשה ממתינה לאישור ולתיאום תשלום ומשלוח מול החנות.</p>
        <div style={{ background: '#F8F4EE', border: '1px solid #EDE6D9', padding: '24px', marginBottom: '24px', lineHeight: 1.8 }}>
          <div style={{ fontSize: '15px', color: '#2C2416', fontWeight: '700', marginBottom: '6px' }}>מספר הבקשה: {orderId}</div>
          <div style={{ fontSize: '14px', color: '#6B5C3E' }}>אפשר לפנות לשירות הלקוחות עם מספר הבקשה.</div>
        </div>
        <a href="/products" style={{ background: '#8B6914', color: '#fff', padding: '14px 32px', textDecoration: 'none', fontSize: '15px', fontFamily: 'serif' }}>המשך לקנות</a>
      </div>
    )
  }

  if (false && orderStatus === 'success') {
    return (
      <div style={{ maxWidth: '600px', margin: '80px auto', padding: '0 24px', textAlign: 'center' }}>
        <div style={{ fontSize: '64px', marginBottom: '16px' }}>✅</div>
        <h2 style={{ fontFamily: 'serif', fontSize: '28px', marginBottom: '12px' }}>ההזמנה התקבלה!</h2>
        <p style={{ color: '#6B5C3E', marginBottom: '24px' }}>תודה {form.firstName}, אישור נשלח למייל שלך.</p>
        <div style={{ background: '#F8F4EE', border: '1px solid #EDE6D9', padding: '24px', marginBottom: '24px' }}>
          <div style={{ fontSize: '13px', color: '#6B5C3E', marginBottom: '4px' }}>מספר הזמנה:</div>
          <div style={{ fontSize: '28px', fontWeight: '700', color: '#8B6914', fontFamily: 'serif' }}>#{orderId}</div>
        </div>
        <a href="/products" style={{ background: '#8B6914', color: '#fff', padding: '14px 32px', textDecoration: 'none', fontSize: '15px', fontFamily: 'serif' }}>המשך לקנות</a>
      </div>
    )
  }

  return (
    <div style={{ padding: '40px 0' }}>

      {inStock && showStickyBar && (
        <div className="sticky-cta-bar">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '13px', fontWeight: '600', color: '#1A2332', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{displayName}</div>
            <div style={{ fontSize: '16px', fontWeight: '700', color: '#8B6914', fontFamily: 'serif' }}>₪{totalPrice}</div>
          </div>
          <button onClick={handleAddToCart}
            style={{ background: addedToCart ? '#27ae60' : '#C9A84C', color: '#1A2332', border: 'none', padding: '12px 20px', fontSize: '15px', fontWeight: '700', cursor: 'pointer', fontFamily: 'Frank Ruhl Libre, serif', flexShrink: 0, transition: 'background 0.2s', borderRadius: '4px' }}>
            {addedToCart ? '✓ נוסף!' : '🛒 הוסף לסל'}
          </button>
        </div>
      )}

      {lightboxOpen && (
        <div onClick={() => setLightboxOpen(false)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.92)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out' }}>
          <button onClick={() => setLightboxOpen(false)}
            style={{ position: 'absolute', top: '20px', left: '20px', background: 'none', border: 'none', color: '#fff', fontSize: '32px', cursor: 'pointer' }}>✕</button>
          <img src={fullImageUrl(activeImg)} alt={displayName} style={{ maxWidth: '90vw', maxHeight: '90vh', objectFit: 'contain' }} loading="eager" onClick={e => e.stopPropagation()} />
        </div>
      )}

      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 24px' }}>
        <p style={{ fontSize: '13px', color: '#6B5C3E', marginBottom: '24px' }}>
          <a href="/" style={{ color: 'inherit', textDecoration: 'none' }}>בית</a>{' > '}
          <a href="/products" style={{ color: 'inherit', textDecoration: 'none' }}>ספרים</a>{' > '}
          {displayName}
        </p>

        <div className="product-layout">
          <div>
            <div className="zoom-container product-image-frame"
              style={{ background: '#F7F0E4', border: '1px solid #DDD5C4', borderRadius: '14px', padding: '36px', position: 'relative', marginBottom: '12px', minHeight: '430px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              onMouseMove={e => {
                const rect = e.currentTarget.getBoundingClientRect()
                e.currentTarget.style.setProperty('--zoom-x', ((e.clientX - rect.left) / rect.width * 100) + '%')
                e.currentTarget.style.setProperty('--zoom-y', ((e.clientY - rect.top) / rect.height * 100) + '%')
              }}
              onClick={() => setLightboxOpen(true)}>
              {!inStock && <div style={{ position: 'absolute', top: '16px', right: '16px', background: '#c0392b', color: '#fff', padding: '6px 14px', fontSize: '13px', fontWeight: '700', zIndex: 2 }}>חסר במלאי</div>}
              {activeImg
                ? <SmartImage src={activeImg} alt={displayName} width={750} widths={[750, 1080]} sizes="(max-width: 900px) 90vw, 560px" style={{ width: '100%', maxHeight: '360px', objectFit: 'contain', display: 'block' }} />
                : <div style={{ aspectRatio: '3/4', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '64px' }}>📖</div>}
            </div>
            {product.images && product.images.length > 1 && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {product.images.map((img, i) => (
                  <SmartImage key={i} src={img} width={128} alt={`${displayName} ${i + 1}`} onClick={() => setActiveImg(img)}
                    style={{ width: '64px', height: '64px', objectFit: 'cover', cursor: 'pointer', border: `2px solid ${activeImg === img ? '#8B6914' : '#EDE6D9'}`, opacity: activeImg === img ? 1 : 0.7 }} />
                ))}
              </div>
            )}
            {longDescriptionSections.length > 0 && (
              <aside className="product-long-description">
                {longDescriptionSections.map((section) => (
                  <section key={section.title}>
                    <h3>{section.title}</h3>
                    {section.text && <p>{section.text}</p>}
                    {section.items && (
                      <ul>
                        {section.items.map((item) => <li key={item}>{item}</li>)}
                      </ul>
                    )}
                  </section>
                ))}
              </aside>
            )}
          </div>

          <div>
            {publisherName && (
              <div style={{ fontSize: '12px', color: '#C4933F', fontWeight: '700', letterSpacing: '0.08em', marginBottom: '6px' }}>
                {publisherName}
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '8px' }}>
              <h1 style={{ fontFamily: 'serif', fontSize: '32px', fontWeight: '900', lineHeight: 1.3, flex: 1 }}>{displayName}</h1>
              <button type="button" data-dynamic-text onClick={() => toggleItem({ ...product })} aria-label={wished ? 'הסר מהמועדפים' : 'הוסף למועדפים'} aria-pressed={wished}
                style={{ background: 'none', border: '2px solid #EDE6D9', borderRadius: '50%', width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '20px', flexShrink: 0, marginTop: '4px' }}>
                {wished ? '❤️' : '🤍'}
              </button>
            </div>

            {productTagList.length > 0 && (
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
                {productTagList.map(tag => (
                  <a key={tag} href={tagHref(tag)}
                    style={{ fontSize: '12px', color: '#8B6914', background: '#F8F4EE', border: '1px solid #EDE6D9', borderRadius: '999px', padding: '4px 11px', textDecoration: 'none', fontWeight: '600' }}>
                    {tag}
                  </a>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <StarRating count={5} size={16} />
              <span style={{ fontSize: '13px', color: '#6B5C3E' }}>4.9 (47 ביקורות)</span>
              <span style={{ fontSize: '13px', color: '#27ae60', fontWeight: '600' }}>✓ מוצר מאומת</span>
            </div>

            {summaryText && (
              <div className="product-info-card">
                <div className="product-info-card-title">תיאור הספר</div>
                <p>{summaryText}</p>
              </div>
            )}

            {specItems.length > 0 && (
              <div className="product-spec-card">
                <div className="product-info-card-title">פרטי הספר</div>
                <div className="product-spec-grid">
                  {specItems.map(item => (
                    <div key={item.label + item.value}>
                      <span>{item.label}</span>
                      <strong>{item.value}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {hasSelectableOptions && Object.entries(attributeOptions).map(([attrKey, values]) => (
              <div key={attrKey} className="product-option-select" style={{ marginBottom: '16px' }}>
                <label style={{ fontSize: '14px', color: '#6B5C3E', display: 'block', marginBottom: '8px', fontWeight: '600' }}>
                  {translateText(product.attribute_labels?.[attrKey] || readableAttributeName(attrKey), lang)}:
                </label>
                <select
                  value={selectedAttrs[attrKey] || ''}
                  onChange={(event) => handleAttrChange(attrKey, event.target.value)}
                  style={{ width: '100%', padding: '12px 14px', border: '1px solid #DDD5C4', borderRadius: '8px', background: '#fff', color: '#1A2332', fontSize: '15px', fontFamily: 'Heebo, sans-serif', outline: 'none' }}
                >
                  <option value="">{t('בחר אפשרות', 'Choose an option')}</option>
                  {[...values.values()].map(val => (
                    <option key={attrKey + val} value={val}>
                      {translateText(val, lang)}
                    </option>
                  ))}
                </select>
              </div>
            ))}

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
              {activeRegularPrice > activePrice && <span style={{ fontSize: '1.3rem', color: '#999', textDecoration: 'line-through' }}>₪{activeRegularPrice}</span>}
              <span style={{ fontFamily: 'serif', fontSize: '2.2rem', color: '#8B6914', fontWeight: '700' }}>₪{activePrice}</span>
              {activeRegularPrice > activePrice && <span style={{ background: '#e74c3c', color: '#fff', padding: '3px 10px', borderRadius: '4px', fontSize: '13px', fontWeight: '700' }}>מבצע!</span>}
            </div>

            {inStock && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px', background: '#F8F4EE', padding: '12px 16px', borderRadius: '4px' }}>
                <label style={{ fontSize: '14px', color: '#6B5C3E', fontWeight: '600' }}>כמות:</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button type="button" data-dynamic-text onClick={() => setQuantity(prev => Math.max(1, prev - 1))}
                    style={{ width: '36px', height: '36px', border: '1px solid #EDE6D9', background: '#fff', cursor: 'pointer', fontSize: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>−</button>
                  <span data-dynamic-text style={{ minWidth: '36px', textAlign: 'center', fontSize: '18px', fontWeight: '700' }}>{quantity}</span>
                  <button type="button" data-dynamic-text onClick={() => setQuantity(prev => prev + 1)}
                    style={{ width: '36px', height: '36px', border: '1px solid #EDE6D9', background: '#fff', cursor: 'pointer', fontSize: '18px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>+</button>
                </div>
                <div data-dynamic-text style={{ fontSize: '16px', color: '#8B6914', fontWeight: '700' }}>סה"כ: ₪{totalPrice}</div>
              </div>
            )}

            <div style={{ marginBottom: '24px' }}>
              <label style={{ fontSize: '14px', color: '#6B5C3E', display: 'block', marginBottom: '8px', fontWeight: '600' }}>הטבעת הקדשה:</label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" onClick={() => { setEngravingType('none'); setEngravingText(''); setEngravingQty(1); setBulkType(''); setSketchText(''); setExtraQty(1); setLetterColor('לשיקול דעתו של המטביע'); setEngravingError('') }} style={typeBtnStyle('none')}>ללא</button>
                <button type="button" onClick={() => { setEngravingType('single'); setEngravingError('') }} style={typeBtnStyle('single')}>הטבעה על ספרים בודדים (עד 13)</button>
                <button type="button" onClick={() => { setEngravingType('bulk'); setEngravingError('') }} style={typeBtnStyle('bulk')}>הטבעת כמות (14 ומעלה)</button>
              </div>

              {(engravingType === 'single' || engravingType === 'bulk') && (
                <div style={{ ...sectionStyle, marginTop: '12px' }}>
                  <div style={{ background: '#fff8e8', border: '1px solid #f0d080', borderRadius: '4px', padding: '14px', marginBottom: '16px', fontSize: '13px', lineHeight: 2, color: '#2C2416', whiteSpace: 'pre-line' }}>
                    <strong>מחירון:</strong>{'\n'}{ENGRAVING_PRICING_TEXT}
                  </div>
                  <div style={{ marginBottom: '16px' }}>
                    <label style={{ fontSize: '14px', color: '#6B5C3E', display: 'block', marginBottom: '8px', fontWeight: '600' }}>צבע אותיות:</label>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {['כסף', 'זהב', 'לשיקול דעתו של המטביע'].map(c => (
                        <button key={c} type="button" onClick={() => setLetterColor(c)} style={colorBtnStyle(c)}>{c}</button>
                      ))}
                    </div>
                  </div>
                  {engravingType === 'single' && (
                    <>
                      <div style={{ marginBottom: '16px' }}>
                        <label style={{ fontSize: '14px', color: '#6B5C3E', display: 'block', marginBottom: '4px', fontWeight: '600' }}>הוספת טקסט להטבעה: <span style={{ color: '#e74c3c' }}>*</span></label>
                        <input type="text" value={engravingText} maxLength={MAX_CHARS}
                          onChange={e => { setEngravingText(e.target.value); setEngravingError('') }}
                          style={{ ...inputStyle, border: `1px solid ${engravingError && !engravingText.trim() ? '#e74c3c' : '#EDE6D9'}` }}
                          placeholder="הזן טקסט להטבעה (חובה)" />
                        <div style={{ fontSize: '12px', color: '#999', marginTop: '4px' }}>{MAX_CHARS - engravingText.length} תווים נותרו</div>
                      </div>
                      <div>
                        <label style={{ fontSize: '14px', color: '#6B5C3E', display: 'block', marginBottom: '4px', fontWeight: '600' }}>כמות ספרים להטבעה:</label>
                        <input type="number" min="1" max="13" value={engravingQty}
                          onChange={e => setEngravingQty(Math.max(1, Math.min(13, parseInt(e.target.value) || 1)))}
                          style={{ ...inputStyle, width: '100px' }} />
                        <div style={{ fontSize: '13px', color: '#8B6914', marginTop: '4px', fontWeight: '600' }}>{engravingQty * 15} ש"ח</div>
                      </div>
                    </>
                  )}
                  {engravingType === 'bulk' && (
                    <>
                      <div style={{ marginBottom: '16px' }}>
                        <label style={{ fontSize: '14px', color: '#6B5C3E', display: 'block', marginBottom: '8px', fontWeight: '600' }}>בחר: <span style={{ color: '#e74c3c' }}>*</span></label>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => { setBulkType('up100'); setEngravingError('') }} style={bulkBtnStyle('up100')}>הטבעת גלופה עד 100 ספרים</button>
                          <button type="button" onClick={() => { setBulkType('over100'); setEngravingError('') }} style={bulkBtnStyle('over100')}>הטבעת גלופה מעל 100 ספרים</button>
                        </div>
                        {bulkType && <div style={{ fontSize: '13px', color: '#8B6914', marginTop: '6px', fontWeight: '600' }}>170.00 ש"ח</div>}
                      </div>
                      {bulkType && (
                        <>
                          <div style={{ marginBottom: '16px' }}>
                            <label style={{ fontSize: '14px', color: '#6B5C3E', display: 'block', marginBottom: '4px', fontWeight: '600' }}>הוספת טקסט לסקיצה:</label>
                            <input type="text" value={sketchText} onChange={e => setSketchText(e.target.value)} style={inputStyle} placeholder="הזן טקסט לסקיצה" />
                          </div>
                          <div style={{ marginBottom: '16px' }}>
                            <label style={{ fontSize: '14px', color: '#6B5C3E', display: 'block', marginBottom: '4px', fontWeight: '600' }}>יש לך סקיצה מוכנה?</label>
                            <input type="file" accept="image/png,image/jpeg" onChange={e => setSketchFile(e.target.files[0] || null)} style={{ fontSize: '14px', color: '#2C2416' }} />
                          </div>
                          {bulkType === 'over100' && (
                            <div>
                              <label style={{ fontSize: '14px', color: '#6B5C3E', display: 'block', marginBottom: '4px', fontWeight: '600' }}>כמות נוספת מלבד ה-100:</label>
                              <input type="number" min="1" value={extraQty} onChange={e => setExtraQty(Math.max(1, parseInt(e.target.value) || 1))} style={{ ...inputStyle, width: '100px' }} />
                              <div style={{ fontSize: '13px', color: '#8B6914', marginTop: '4px', fontWeight: '600' }}>{extraQty} ש"ח</div>
                            </div>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
              {engravingError && <div style={{ color: '#e74c3c', fontSize: '14px', marginTop: '8px', fontWeight: '600' }}>⚠️ {engravingError}</div>}
            </div>

            {inStock ? (
              <div style={{ display: 'flex', gap: '12px', marginBottom: '24px', flexWrap: 'wrap' }}>
                <button type="button" onClick={handleAddToCart}
                  style={{ flex: 2, minWidth: '200px', padding: '16px 24px', background: addedToCart ? '#27ae60' : '#C9A84C', color: '#1A2332', border: 'none', fontSize: '17px', fontFamily: 'serif', fontWeight: '700', cursor: 'pointer', transition: 'all 0.2s', boxShadow: addedToCart ? 'none' : '0 4px 12px rgba(201,168,76,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                  {addedToCart ? '✓ נוסף לסל!' : '🛒 הוסף לסל'}
                </button>
                <button type="button" onClick={openQuickBuy}
                  style={{ flex: 1, minWidth: '140px', padding: '16px 20px', background: showQuickBuy ? '#8B6914' : '#1A2332', color: '#C9A84C', border: '2px solid #C9A84C', fontSize: '15px', fontFamily: 'serif', cursor: 'pointer' }}>
                  ⚡ רכישה מהירה
                </button>
              </div>
            ) : (
              <div style={{ background: '#fff0f0', border: '1px solid #fcc', padding: '20px', marginBottom: '24px' }}>
                <p style={{ color: '#c0392b', fontSize: '15px', marginBottom: '16px', fontWeight: '600' }}>המוצר כרגע חסר במלאי</p>
                {waitlistStatus === 'success' ? (
                  <p style={{ color: '#27ae60', fontSize: '14px' }}>✅ נרשמת! נודיע לך כשהמוצר יחזור.</p>
                ) : (
                  <form onSubmit={handleWaitlist}>
                    <p style={{ fontSize: '14px', color: '#6B5C3E', marginBottom: '10px' }}>השאר מייל ונודיע לך כשיחזור למלאי:</p>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input type="email" value={waitlistEmail} onChange={e => setWaitlistEmail(e.target.value)}
                        required placeholder="your@email.com"
                        style={{ flex: 1, padding: '10px 14px', border: '1px solid #EDE6D9', fontSize: '14px', fontFamily: 'Heebo, sans-serif', outline: 'none' }} />
                      <button type="submit" disabled={waitlistStatus === 'loading'}
                        style={{ background: '#1A2332', color: '#C9A84C', border: 'none', padding: '10px 16px', fontSize: '14px', cursor: 'pointer', fontWeight: '600' }}>
                        {waitlistStatus === 'loading' ? '...' : 'הודע לי'}
                      </button>
                    </div>
                    {waitlistStatus === 'error' && <p style={{ color: '#e74c3c', fontSize: '13px', marginTop: '8px' }}>שגיאה, נסה שוב</p>}
                  </form>
                )}
              </div>
            )}

            {product.sku && <p style={{ fontSize: '13px', color: '#999', marginBottom: '16px' }}>מק"ט: {product.sku}</p>}

            <div style={{ background: '#F8F4EE', border: '1px solid #EDE6D9', borderRadius: '4px', padding: '16px', marginBottom: '24px', fontSize: '14px', color: '#2C2416', lineHeight: 2 }}>
              <div>📦 אספקה: 2-10 ימי עסקים (למעט מקרים חריגים)</div>
              <div>💳 בקשת הזמנה ללא חיוב — התשלום בתיאום</div>
              <div>⭐ שירות לקוחות מעולה</div>
              <div>🏠 אפשרות לאיסוף עצמי, משלוח עד הבית או לנקודת חלוקה</div>
            </div>

            {showQuickBuy && inStock && (
              <div id="quick-buy-form" style={{ borderTop: '2px solid #EDE6D9', paddingTop: '24px', scrollMarginTop: '130px' }}>
                <h3 style={{ fontFamily: 'serif', fontSize: '20px', marginBottom: '20px', color: '#2C2416' }}>פרטי הזמנה</h3>
                <div style={{ background: '#F8F4EE', border: '1px solid #EDE6D9', borderRadius: '4px', padding: '14px', marginBottom: '20px', fontSize: '14px' }}>
                  <div style={{ fontWeight: '700', color: '#8B6914', marginBottom: '6px' }}>סיכום:</div>
                  <div>📚 {quantity} יח׳ × ₪{activePrice} = ₪{activePrice * quantity}</div>
                  {engravingType !== 'none' && <div>✍️ הטבעה: ₪{engravingExtra}</div>}
                  <div style={{ fontWeight: '700', color: '#8B6914', marginTop: '6px', fontSize: '16px' }}>סה"כ: ₪{totalPrice}</div>
                </div>
                <p style={{ fontSize: '14px', lineHeight: 1.7 }}>לא מתבצע חיוב באתר. מחיר המשלוח והתשלום יתואמו לאחר אישור הבקשה.</p>
                <form onSubmit={handleQuickBuy}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                    <div>
                      <label style={{ fontSize: '13px', color: '#6B5C3E', display: 'block', marginBottom: '4px' }}>שם פרטי *</label>
                      <input name="firstName" value={form.firstName} onChange={handleChange} required style={inputStyle} />
                    </div>
                    <div>
                      <label style={{ fontSize: '13px', color: '#6B5C3E', display: 'block', marginBottom: '4px' }}>שם משפחה *</label>
                      <input name="lastName" value={form.lastName} onChange={handleChange} required style={inputStyle} />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                    <div>
                      <label style={{ fontSize: '13px', color: '#6B5C3E', display: 'block', marginBottom: '4px' }}>אימייל *</label>
                      <input name="email" type="email" value={form.email} onChange={handleChange} required style={inputStyle} />
                    </div>
                    <div>
                      <label style={{ fontSize: '13px', color: '#6B5C3E', display: 'block', marginBottom: '4px' }}>טלפון *</label>
                      <input name="phone" type="tel" value={form.phone} onChange={handleChange} required style={inputStyle} />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                    <div>
                      <label style={{ fontSize: '13px', color: '#6B5C3E', display: 'block', marginBottom: '4px' }}>כתובת *</label>
                      <input name="address" value={form.address} onChange={handleChange} required style={inputStyle} />
                    </div>
                    <div>
                      <label style={{ fontSize: '13px', color: '#6B5C3E', display: 'block', marginBottom: '4px' }}>עיר *</label>
                      <input name="city" value={form.city} onChange={handleChange} required style={inputStyle} />
                    </div>
                  </div>
                  <div style={{ marginBottom: '20px' }}>
                    <label style={{ fontSize: '13px', color: '#6B5C3E', display: 'block', marginBottom: '4px' }}>הערות</label>
                    <textarea name="note" value={form.note} onChange={handleChange} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
                  </div>
                  {orderStatus === 'error' && <p style={{ color: 'red', marginBottom: '12px' }}>{orderError}</p>}
                  <button type="submit" disabled={orderStatus === 'loading'}
                    style={{ width: '100%', padding: '14px', background: '#8B6914', color: '#fff', border: 'none', fontSize: '16px', fontFamily: 'serif', cursor: 'pointer' }}>
                    {orderStatus === 'loading' ? 'שולח...' : 'שליחת בקשת הזמנה ללא חיוב'}
                  </button>
                </form>
              </div>
            )}

            {false && product.full_description && cleanProductText(product.full_description) !== summaryText && (
              <div style={{ borderTop: '1px solid #EDE6D9', paddingTop: '24px', marginTop: '24px' }}>
                <h3 style={{ fontFamily: 'serif', fontSize: '20px', marginBottom: '12px', color: '#2C2416' }}>אודות הספר</h3>
                <div style={{ fontSize: '15px', lineHeight: 1.9, color: '#2C2416' }}>{product.full_description}</div>
              </div>
            )}
          </div>
        </div>

        <SeasonalAddons currentIndex={product.index} />

        {/* FAQ */}
        <FAQSection />

        {/* צפית לאחרונה */}
        <RecentlyViewed currentIndex={product.index} />

        {/* ביקורות */}
        <div style={{ borderTop: '1px solid #EDE6D9', paddingTop: '48px', marginTop: '48px', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '32px', flexWrap: 'wrap', padding: '0 4px' }}>
            <h2 style={{ fontFamily: 'serif', fontSize: '26px', fontWeight: '900' }}>ביקורות לקוחות</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <StarRating count={5} size={18} />
              <span style={{ fontSize: '14px', color: '#6B5C3E' }}>4.9 מתוך 5 (47 ביקורות)</span>
            </div>
          </div>
          <ReviewsCarousel darkBg={false} />
        </div>

      </div>
    </div>
  )
}
