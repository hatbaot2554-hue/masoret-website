// מקור הקטלוג: מסד הנתונים דרך לוח הבקרה, עם גיבוי לקובץ ב-GitHub.
const DASHBOARD_URL = process.env.DASHBOARD_URL || 'https://masoret-dashboard.vercel.app'
const GITHUB_CATALOG_URL =
  'https://raw.githubusercontent.com/hatbaot2554-hue/masoret-automation/refs/heads/main/products.json'

export const CATALOG_API = DASHBOARD_URL + '/api/products'

export async function fetchCatalog(revalidate = 600) {
  try {
    const response = await fetch(CATALOG_API + '?mode=catalog', { next: { revalidate } })
    if (response.ok) {
      const data = await response.json()
      if (Array.isArray(data) && data.length > 0) return data
    }
  } catch {}
  try {
    const response = await fetch(GITHUB_CATALOG_URL, { next: { revalidate } })
    if (!response.ok) return []
    const data = await response.json()
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}
