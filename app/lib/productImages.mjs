// כתובות תמונה: גרסה קטנה לתצוגה וגרסה מקורית לזום.
const SIZE_SUFFIX = /-(\d+)x(\d+)(\.(?:jpe?g|png|webp|gif|avif))$/i
const ALLOWED_HOST = 'www.seferkodesh.co.il'

// מסיר סיומת מידה ומחזיר את הקובץ המקורי באיכות מלאה.
export function fullImageUrl(url) {
  const src = String(url || '')
  if (!src) return ''
  return src.replace(SIZE_SUFFIX, '$3')
}

// מחזיר כתובת של גרסה מוקטנת מהשרת. הקובץ המקורי לא משתנה.
export function previewImageUrl(url, width = 384, quality = 72) {
  const src = String(url || '')
  if (!src) return ''
  let host = ''
  try {
    host = new URL(src).hostname
  } catch {
    return src
  }
  if (host !== ALLOWED_HOST) return src
  return '/api/img?u=' + encodeURIComponent(src) + '&w=' + width + '&q=' + quality
}
