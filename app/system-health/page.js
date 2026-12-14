'use client'

import { useEffect, useState } from 'react'

const statusText = {
  ok: 'פעיל',
  missing: 'חסר',
  warning: 'דורש בדיקה',
  error: 'שגיאה',
  unknown: 'לא נבדק מכאן',
}

const statusColor = {
  ok: '#0f7a3a',
  missing: '#b42318',
  warning: '#a15c07',
  error: '#b42318',
  unknown: '#475467',
}

const statusBackground = {
  ok: '#ecfdf3',
  missing: '#fef3f2',
  warning: '#fffaeb',
  error: '#fef3f2',
  unknown: '#f2f4f7',
}

function isProblem(check) {
  return check.status !== 'ok'
}

export default function WebsiteSystemHealthPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [openKeys, setOpenKeys] = useState({})
  const [showHealthy, setShowHealthy] = useState(false)

  useEffect(() => {
    fetch('/api/system-health', { cache: 'no-store' })
      .then(async (response) => {
        if (!response.ok) throw new Error('לא ניתן לטעון את בדיקת האתר')
        return response.json()
      })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'שגיאה לא ידועה'))
      .finally(() => setLoading(false))
  }, [])

  const checks = Array.isArray(data?.checks) ? data.checks : []
  const problems = checks.filter(isProblem)
  const healthy = checks.filter((check) => !isProblem(check))
  const visible = showHealthy ? [...problems, ...healthy] : problems

  function toggle(key) {
    setOpenKeys((current) => ({ ...current, [key]: !current[key] }))
  }

  return (
    <main style={styles.page}>
      <section style={styles.header}>
        <p style={styles.eyebrow}>אתר הלקוחות</p>
        <h1 style={styles.title}>בדיקת חיבורים ומפתחות</h1>
        <p style={styles.subtitle}>בדיקה בטוחה של קטלוג המוצרים, חיבור ההזמנות וספקי ה־AI באתר הלקוחות.</p>
      </section>

      {loading && <div style={styles.notice}>טוען בדיקה...</div>}
      {error && <div style={{ ...styles.notice, ...styles.error }}>{error}</div>}

      {data && (
        <>
          <div style={styles.notice}>{data.message}</div>

          <div style={styles.listHead}>
            <strong>{problems.length === 0 ? 'אין בעיות פתוחות' : `${problems.length} בדיקות דורשות טיפול`}</strong>
            {healthy.length > 0 && (
              <button type="button" style={styles.toggle} onClick={() => setShowHealthy((value) => !value)}>
                {showHealthy ? 'הסתר תקינים' : `הצג גם תקינים (${healthy.length})`}
              </button>
            )}
          </div>

          <section style={styles.list}>
            {visible.map((check) => {
              const open = Boolean(openKeys[check.key])
              return (
                <article key={check.key} style={styles.row}>
                  <button type="button" style={styles.rowButton} aria-expanded={open} onClick={() => toggle(check.key)}>
                    <span style={styles.rowMain}>
                      <strong style={styles.rowTitle}>{check.label}</strong>
                      <span style={styles.rowScope}>{check.scope}</span>
                    </span>
                    <span style={styles.rowSide}>
                      <span
                        style={{
                          ...styles.badge,
                          color: statusColor[check.status] || statusColor.unknown,
                          background: statusBackground[check.status] || statusBackground.unknown,
                        }}
                      >
                        {statusText[check.status] || check.status}
                      </span>
                      <span style={styles.caret}>{open ? '▲' : '▼'}</span>
                    </span>
                  </button>
                  {open && (
                    <div style={styles.detailBox}>
                      <p style={styles.detail}>{check.detail}</p>
                      <p style={styles.key}>{check.key}</p>
                    </div>
                  )}
                </article>
              )
            })}
          </section>

          <p style={styles.footer}>עודכן לאחרונה: {new Date(data.generatedAt).toLocaleString('he-IL')}</p>
        </>
      )}
    </main>
  )
}

const styles = {
  page: {
    minHeight: '100vh',
    padding: '48px 24px',
    background: '#f8fafc',
    color: '#111827',
    fontFamily: 'Arial, sans-serif',
  },
  header: {
    maxWidth: 1040,
    margin: '0 auto 24px',
  },
  eyebrow: {
    margin: 0,
    color: '#667085',
    fontSize: 14,
    fontWeight: 700,
  },
  title: {
    margin: '8px 0',
    fontSize: 34,
    lineHeight: 1.2,
  },
  subtitle: {
    margin: 0,
    maxWidth: 760,
    color: '#475467',
    fontSize: 17,
    lineHeight: 1.65,
  },
  notice: {
    maxWidth: 1040,
    margin: '0 auto 20px',
    padding: '14px 16px',
    border: '1px solid #d0d5dd',
    borderRadius: 8,
    background: '#ffffff',
    color: '#344054',
  },
  error: {
    borderColor: '#fecdca',
    background: '#fef3f2',
    color: '#b42318',
  },
  listHead: {
    maxWidth: 1040,
    margin: '0 auto 10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    color: '#101828',
  },
  toggle: {
    background: '#ffffff',
    border: '1px solid #d0d5dd',
    borderRadius: 999,
    color: '#344054',
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 700,
    padding: '6px 14px',
  },
  list: {
    maxWidth: 1040,
    margin: '0 auto',
    display: 'grid',
    gap: 8,
  },
  row: {
    border: '1px solid #d0d5dd',
    borderRadius: 8,
    background: '#ffffff',
    overflow: 'hidden',
    boxShadow: '0 1px 2px rgba(16, 24, 40, 0.05)',
  },
  rowButton: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: '12px 16px',
    background: 'transparent',
    border: 0,
    cursor: 'pointer',
    textAlign: 'right',
    font: 'inherit',
    color: 'inherit',
  },
  rowMain: {
    display: 'grid',
    gap: 2,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 16,
  },
  rowScope: {
    color: '#667085',
    fontSize: 13,
  },
  rowSide: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  badge: {
    flexShrink: 0,
    borderRadius: 999,
    padding: '6px 10px',
    fontSize: 13,
    fontWeight: 700,
  },
  caret: {
    color: '#98a2b3',
    fontSize: 12,
  },
  detailBox: {
    borderTop: '1px solid #eaecf0',
    padding: '12px 16px',
  },
  detail: {
    margin: 0,
    color: '#344054',
    lineHeight: 1.6,
  },
  key: {
    margin: '10px 0 0',
    color: '#98a2b3',
    fontSize: 12,
    direction: 'ltr',
    textAlign: 'left',
  },
  footer: {
    maxWidth: 1040,
    margin: '20px auto 0',
    color: '#667085',
    fontSize: 13,
  },
}
