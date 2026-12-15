'use client'
import { useState } from 'react'
import { previewImageUrl } from '../lib/productImages.mjs'

// תמונה קטנה במשבצת. אם ההקטנה נכשלת, נטענת התמונה המקורית.
export default function SmartImage({
  src,
  alt = '',
  width = 384,
  widths,
  sizes,
  quality = 72,
  loading = 'lazy',
  style,
  className,
  onClick,
  ...rest
}) {
  const [failed, setFailed] = useState(false)
  const small = previewImageUrl(src, width, quality)
  const finalSrc = failed || !small ? src : small
  const srcSet = !failed && widths && widths.length > 1
    ? widths.map((w) => previewImageUrl(src, w, quality) + ' ' + w + 'w').join(', ')
    : undefined
  return (
    <img
      {...rest}
      src={finalSrc}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      style={style}
      className={className}
      loading={loading}
      decoding="async"
      onClick={onClick}
      onError={() => { if (!failed) setFailed(true) }}
    />
  )
}
