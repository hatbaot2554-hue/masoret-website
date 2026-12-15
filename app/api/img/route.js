// מחזיר גרסה מוקטנת של תמונת מוצר. הקובץ המקורי לא משתנה.
import { NextResponse } from 'next/server'
import sharp from 'sharp'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ALLOWED_HOST = 'www.seferkodesh.co.il'
const ALLOWED_WIDTHS = new Set([96, 128, 256, 384, 640, 750, 828, 1080])
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'

// מוריד את התמונה מהמקור. ניסיון שני אם החיבור נסגר.
async function downloadImage(url) {
  let lastError
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'user-agent': BROWSER_UA, accept: 'image/*' },
        signal: AbortSignal.timeout(15000),
      })
      if (!response.ok) throw new Error('התמונה לא זמינה')
      return Buffer.from(await response.arrayBuffer())
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 300))
    }
  }
  throw lastError
}

export async function GET(request) {
  const { searchParams } = new URL(request.url)
  const source = searchParams.get('u') || ''
  const width = parseInt(searchParams.get('w') || '384', 10)
  const quality = Math.min(90, Math.max(40, parseInt(searchParams.get('q') || '72', 10) || 72))

  let target
  try {
    target = new URL(source)
  } catch {
    return new NextResponse('כתובת תמונה לא תקינה', { status: 400 })
  }
  if (target.protocol !== 'https:' || target.hostname !== ALLOWED_HOST) {
    return new NextResponse('כתובת תמונה לא מורשית', { status: 400 })
  }
  if (!ALLOWED_WIDTHS.has(width)) {
    return new NextResponse('רוחב לא מורשה', { status: 400 })
  }

  try {
    const input = await downloadImage(target.toString())

    const wantsWebp = (request.headers.get('accept') || '').includes('image/webp')
    let pipeline = sharp(input, { failOn: 'none' }).resize({ width, withoutEnlargement: true })
    pipeline = wantsWebp
      ? pipeline.webp({ quality })
      : pipeline.jpeg({ quality, mozjpeg: true })

    const output = await pipeline.toBuffer()
    return new NextResponse(output, {
      status: 200,
      headers: {
        'content-type': wantsWebp ? 'image/webp' : 'image/jpeg',
        'cache-control': 'public, max-age=86400, s-maxage=31536000, immutable',
      },
    })
  } catch {
    // אם ההקטנה נכשלת, מפנים לתמונה המקורית.
    return NextResponse.redirect(target.toString(), 307)
  }
}
