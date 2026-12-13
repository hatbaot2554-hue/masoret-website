// תגיות שיוך למוצר. כל מוצר מקבל 1 עד 3 תגיות לפי הטקסט שלו.
// לחיצה על תגית מציגה את כל המוצרים עם אותה תגית.

export const MAX_PRODUCT_TAGS = 3

const TAG_RULES = [
  { tag: 'ש"ס וגמרא', keywords: ['גמרא', 'גמרות', 'ש"ס', 'שס', 'תלמוד', 'מסכת', 'מסכתות', 'בבלי', 'ירושלמי'] },
  { tag: 'משניות', keywords: ['משנה', 'משניות', 'פרקי אבות', 'אבות'] },
  { tag: 'תנ"ך', keywords: ['תנ"ך', 'חומש', 'חומשים', 'נביא', 'כתובים', 'תהילים', 'מגילת', 'שיר השירים', 'משלי', 'איוב'] },
  { tag: 'הלכה', keywords: ['הלכה', 'הלכות', 'שולחן ערוך', 'שו"ע', 'משנה ברורה', 'פסקי', 'שו"ת', 'קיצור שולחן ערוך'] },
  { tag: 'מוסר ומחשבה', keywords: ['מוסר', 'אמונה', 'מחשבה', 'השקפה', 'מסילת ישרים', 'חפץ חיים', 'בטחון', 'חיזוק'] },
  { tag: 'חסידות וקבלה', keywords: ['חסידות', 'קבלה', 'זוהר', 'האר"י', 'רמח', 'רנ"ח'] },
  { tag: 'תפילה וסידורים', keywords: ['סידור', 'מחזור', 'מחזורים', 'ברכון', 'ברכונים', 'תפילה', 'תפילות', 'סליחות', 'קינות'] },
  { tag: 'ילדים ונוער', keywords: ['ילדים', 'לילדים', 'נוער', 'קומיקס', 'מצויר', 'מצוייר', 'סיפורי צדיקים'] },
  { tag: 'סטים וכרכים', keywords: ['סט', 'סטים', 'כרכים', 'מארז', 'כרך'] },
  { tag: 'מהדורה מהודרת', keywords: ['מהודר', 'מהודרת', 'מפואר', 'עור', 'יוקרתי', 'כריכת עור'], premium: true },
  { tag: 'מתנות ומזכרות', keywords: ['מתנה', 'מתנות', 'מזכרת', 'מזכרות', 'הטבעה', 'הקדשה', 'אירוע', 'חתונה', 'בר מצווה', 'בר מצוה'] },
  { tag: 'תשמישי קדושה', keywords: ['תפילין', 'מזוזה', 'מזוזות', 'טלית', 'טליתות', 'פמוט', 'פמוטים', 'גביע', 'כוס קידוש', 'נטלה', 'נטלות', 'הדלקת נרות', 'מנורה'] },
  { tag: 'חגים ומועדים', keywords: ['חג', 'חגים', 'מועדים', 'פסח', 'סוכות', 'חנוכה', 'פורים', 'ראש השנה', 'יום כיפור', 'שבועות', 'ל"ג בעומר'] },
  { tag: 'פרשת השבוע', keywords: ['פרשת השבוע', 'פרשת', 'פסוק'] },
  { tag: 'הוצאות מובילות', keywords: ['עוז והדר', 'חושן', 'פאר היהדות', 'ברזני', 'עטרת'] },
]

const FALLBACK_TAG = 'ספרי קודש'

function normalize(value) {
  return String(value || '')
    .replace(/[\u0591-\u05C7]/g, '')
    .replace(/[״"]/g, '"')
    .replace(/[׳']/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function includesKeyword(text, keyword) {
  const needle = normalize(keyword)
  if (!needle) return false
  if (needle.includes(' ') || needle.includes('"')) return text.includes(needle)
  const pattern = new RegExp(`(^|[^\\u0590-\\u05FFa-z0-9])${escapeRegExp(needle)}(?=$|[^\\u0590-\\u05FFa-z0-9])`, 'i')
  return pattern.test(text)
}

function matchesAny(text, keywords) {
  return keywords.some((keyword) => includesKeyword(text, keyword))
}

function productText(product) {
  return normalize([
    product?.name,
    product?.sku,
    product?.category,
    product?.parent_category,
    product?.child_category,
    ...(product?.categories || []),
    ...(product?.tags || []),
  ].filter(Boolean).join(' '))
}

function productPrice(product) {
  const raw = product?.price ?? product?.regular_price ?? 0
  return Number(String(raw).replace(/[^\d.]/g, '') || 0)
}

// מחזיר 1 עד 3 תגיות עבור מוצר.
export function productTags(product) {
  const text = productText(product)
  const price = productPrice(product)
  const found = []

  for (const rule of TAG_RULES) {
    if (found.length >= MAX_PRODUCT_TAGS) break
    if (rule.premium && price < 180) continue
    if (matchesAny(text, rule.keywords)) found.push(rule.tag)
  }

  if (found.length === 0) found.push(FALLBACK_TAG)
  return found.slice(0, MAX_PRODUCT_TAGS)
}

export function productMatchesTag(product, tag) {
  const wanted = normalize(tag)
  return productTags(product).some((name) => normalize(name) === wanted)
}

export function tagHref(tag) {
  return '/products?tag=' + encodeURIComponent(tag)
}
