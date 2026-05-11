import Link from 'next/link';

export const metadata = {
  title: 'Latin Charts',
  description: 'Latin declension drills and reading tools.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: 'system-ui, sans-serif',
          background: '#f8fafc',
          color: '#0f172a',
        }}
      >
        <header
          style={{
            borderBottom: '1px solid #e2e8f0',
            background: '#ffffff',
            position: 'sticky',
            top: 0,
            zIndex: 10,
          }}
        >
          <nav
            style={{
              maxWidth: '1100px',
              margin: '0 auto',
              padding: '1rem 1.5rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            <Link
              href="/"
              style={{
                fontWeight: 700,
                color: '#0f172a',
                textDecoration: 'none',
                marginRight: '0.75rem',
              }}
            >
              Latin Charts
            </Link>
            <Link
              href="/"
              style={{
                textDecoration: 'none',
                color: '#1d4ed8',
                background: '#dbeafe',
                padding: '0.45rem 0.8rem',
                borderRadius: '999px',
                fontWeight: 600,
              }}
            >
              Chart
            </Link>
            <Link
              href="/reader"
              style={{
                textDecoration: 'none',
                color: '#1d4ed8',
                background: '#dbeafe',
                padding: '0.45rem 0.8rem',
                borderRadius: '999px',
                fontWeight: 600,
              }}
            >
              Reader
            </Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  )
}
