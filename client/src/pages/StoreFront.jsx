import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, formatPrice } from '../api'
import { BookIcon, LockIcon, WhatsAppIcon, CloseIcon, CheckIcon, CopyIcon } from '../components/Icons'

export default function StoreFront() {
  const navigate = useNavigate()
  const logoTaps = useRef(0)
  const logoTimer = useRef(null)

  function handleLogoTap(e) {
    if (e) e.preventDefault()
    logoTaps.current += 1
    if (logoTimer.current) clearTimeout(logoTimer.current)
    logoTimer.current = setTimeout(() => { logoTaps.current = 0 }, 4000)
    if (logoTaps.current >= 30) {
      logoTaps.current = 0
      clearTimeout(logoTimer.current)
      try { sessionStorage.setItem('bookvault_admin_unlock', '1') } catch { /* ignore */ }
      navigate('/admin')
    }
  }

  const [settings, setSettings] = useState({ storeName: 'BookVault', tagline: 'Premium digital books, delivered securely.', currency: 'PKR', whatsappNumber: '' })
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState({ customerName: '', customerEmail: '', customerPhone: '' })
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [orderResult, setOrderResult] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const [s, b] = await Promise.all([api('/api/settings/public'), api('/api/books')])
        if (!alive) return
        setSettings((prev) => ({ ...prev, ...s }))
        setBooks(b || [])
      } catch (e) {
        // keep defaults
        console.error(e)
      } finally {
        if (alive) setLoading(false)
      }
    }
    load()
    return () => { alive = false }
  }, [])

  const storeName = settings.storeName || 'BookVault'

  function openBuy(book) {
    setSelected(book)
    setForm({ customerName: '', customerEmail: '', customerPhone: '' })
    setError('')
    setOrderResult(null)
    setCopied(false)
  }

  function closeModal() {
    if (submitting) return
    setSelected(null)
    setOrderResult(null)
    setError('')
  }

  const accessLink = useMemo(() => {
    if (!orderResult?.order?.unlockToken) return ''
    return `${window.location.origin}/access/${orderResult.order.unlockToken}`
  }, [orderResult])

  async function submitOrder(e) {
    e.preventDefault()
    if (!selected) return
    setError('')
    if (!form.customerName.trim()) {
      setError('Please enter your name.')
      return
    }
    setSubmitting(true)
    try {
      const res = await api('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          bookId: selected.id,
          customerName: form.customerName,
          customerEmail: form.customerEmail,
          customerPhone: form.customerPhone,
        }),
      })
      setOrderResult(res)
    } catch (err) {
      setError(err.message || 'Could not place order. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  async function copyLink() {
    if (!accessLink) return
    try {
      await navigator.clipboard.writeText(accessLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // fallback
      const ta = document.createElement('textarea')
      ta.value = accessLink
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className="site">
      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href="#top" onClick={handleLogoTap} title={storeName}>
            <span className="brand-mark"><BookIcon size={20} /></span>
            <span>{storeName}</span>
          </a>
          <nav className="nav">
            <a href="#books">Books</a>
            <a href="#how-it-works">How it works</a>
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="container hero-inner">
            <div className="hero-copy">
              <p className="eyebrow">Your digital library</p>
              <h1>
                Discover books that <span className="accent-word">inspire.</span>
              </h1>
              <p className="hero-lead">
                {settings.tagline || 'Premium digital books, delivered securely. Browse our collection, pay easily via WhatsApp, and get instant access after confirmation.'}
              </p>
              <div className="hero-cta">
                <a href="#books" className="btn btn-primary">Browse Collection</a>
                <a href="#how-it-works" className="btn btn-outline">How it works</a>
              </div>
              <div className="hero-trust">
                <div className="trust-item">
                  <span className="trust-icon"><LockIcon size={18} /></span>
                  <span>Secure manual payment</span>
                </div>
                <div className="trust-item">
                  <span className="trust-icon"><WhatsAppIcon size={18} /></span>
                  <span>Order via WhatsApp</span>
                </div>
                <div className="trust-item">
                  <span className="trust-icon"><BookIcon size={18} /></span>
                  <span>Instant access after unlock</span>
                </div>
              </div>
            </div>

            <div className="hero-visual" aria-hidden="true">
              <div className="floating-badge">
                <span className="badge-dot"></span>
                Secure access
              </div>
              <div className="hero-visual-card">
                <div className="mock-books">
                  <div className="mock-book m1">
                    <div className="mock-book-inner">
                      <span className="mock-book-label">Bestseller</span>
                      <span className="mock-book-title">The Art of Focus</span>
                    </div>
                  </div>
                  <div className="mock-book m2">
                    <div className="mock-book-inner">
                      <span className="mock-book-label">New</span>
                      <span className="mock-book-title">Build Better Habits</span>
                    </div>
                  </div>
                  <div className="mock-book m3">
                    <div className="mock-book-inner">
                      <span className="mock-book-label">Popular</span>
                      <span className="mock-book-title">Digital Growth</span>
                    </div>
                  </div>
                </div>
                <div className="visual-note">
                  <div className="visual-note-icon"><WhatsAppIcon size={20} /></div>
                  <div>
                    <strong>Simple WhatsApp checkout</strong>
                    <p>Click buy, send your order on WhatsApp, and get your book unlocked after payment.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="books">
          <div className="container">
            <div className="section-header">
              <div>
                <span className="section-kicker">The Collection</span>
                <h2 className="section-title">Books worth reading</h2>
                <p className="section-desc">Hand-picked ebooks. Buy securely and read on your own schedule.</p>
              </div>
            </div>

            {loading ? (
              <div className="empty-state">
                <h3>Loading books...</h3>
                <p>Please wait a moment.</p>
              </div>
            ) : books.length === 0 ? (
              <div className="empty-state">
                <h3>No books yet</h3>
                <p>The store is being set up. Please check back soon — new ebooks will appear here.</p>
              </div>
            ) : (
              <div className="book-grid">
                {books.map((book) => (
                  <article className="book-card" key={book.id}>
                    <div className="book-cover">
                      {book.coverUrl ? (
                        <img src={book.coverUrl} alt={`${book.title} cover`} loading="lazy" />
                      ) : (
                        <div className="book-cover-placeholder">
                          <BookIcon size={44} />
                          <span>{book.title}</span>
                        </div>
                      )}
                    </div>
                    <div className="book-body">
                      <p className="book-author">{book.author || 'Unknown Author'}</p>
                      <h3 className="book-title">{book.title}</h3>
                      <p className="book-desc">{book.description || 'A premium ebook from our collection.'}</p>
                      <div className="book-footer">
                        <div className="book-price">
                          {formatPrice(settings.currency, book.price)}
                        </div>
                        <button className="btn btn-primary btn-sm" onClick={() => openBuy(book)}>
                          Buy Now
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className="section" id="how-it-works" style={{ paddingTop: 24 }}>
          <div className="container">
            <div className="section-header">
              <div>
                <span className="section-kicker">How it works</span>
                <h2 className="section-title">Get your book in 3 simple steps</h2>
                <p className="section-desc">A simple, personal buying experience with manual payment confirmation.</p>
              </div>
            </div>
            <div className="steps">
              <div className="step">
                <div className="step-num">1</div>
                <h3>Choose your book</h3>
                <p>Browse the collection and click <strong>Buy Now</strong> on the ebook you want.</p>
              </div>
              <div className="step">
                <div className="step-num">2</div>
                <h3>Pay via WhatsApp</h3>
                <p>Your order details are sent to WhatsApp automatically. Complete the payment with the admin.</p>
              </div>
              <div className="step">
                <div className="step-num">3</div>
                <h3>Get access</h3>
                <p>After payment is confirmed, admin unlocks your book. Open your access link to download it.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="footer-brand">
            <div className="brand" style={{ fontSize: 22, cursor: 'pointer' }} onClick={handleLogoTap}>
              <span className="brand-mark" style={{ width: 32, height: 32 }}><BookIcon size={17} /></span>
              <span>{storeName}</span>
            </div>
            <p>Premium ebooks, delivered with a personal touch. Secure payment via WhatsApp.</p>
          </div>
          <div className="footer-meta">
            <p>&copy; {new Date().getFullYear()} {storeName}. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {selected && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) closeModal() }}>
          <div className="modal" role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h2>{orderResult ? 'Order placed' : 'Complete your order'}</h2>
                <p>{orderResult ? 'Your order is ready to send on WhatsApp.' : 'Enter your details and continue to WhatsApp for payment.'}</p>
              </div>
              <button className="icon-btn" onClick={closeModal} aria-label="Close"><CloseIcon /></button>
            </div>

            <div className="modal-body">
              <div className="order-summary">
                {selected.coverUrl ? (
                  <img src={selected.coverUrl} alt="" className="order-summary-cover" />
                ) : (
                  <div className="order-summary-cover placeholder"><BookIcon size={28} /></div>
                )}
                <div>
                  <span className="label">You are buying</span>
                  <h3>{selected.title}</h3>
                  <div className="price">{formatPrice(settings.currency, selected.price)}</div>
                </div>
              </div>

              {!orderResult ? (
                <form onSubmit={submitOrder}>
                  <div className="form-grid">
                    <div className="field full">
                      <label htmlFor="customerName">Full name *</label>
                      <input
                        id="customerName"
                        type="text"
                        placeholder="Your name"
                        value={form.customerName}
                        onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="customerEmail">Email (optional)</label>
                      <input
                        id="customerEmail"
                        type="email"
                        placeholder="you@example.com"
                        value={form.customerEmail}
                        onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="customerPhone">Phone / WhatsApp (optional)</label>
                      <input
                        id="customerPhone"
                        type="tel"
                        placeholder="+92 300 0000000"
                        value={form.customerPhone}
                        onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                      />
                    </div>
                  </div>

                  {error && <div className="notice notice-error" style={{ marginTop: 18 }}>{error}</div>}

                  <div className="notice notice-info">
                    <strong>What happens next:</strong> You'll be redirected to WhatsApp with your order details and price. After you pay, the admin will unlock your book and you can download it from your private access link.
                  </div>

                  <div className="modal-footer" style={{ paddingLeft: 0, paddingRight: 0, paddingBottom: 0, marginTop: 24 }}>
                    <button type="button" className="btn btn-ghost" onClick={closeModal}>Cancel</button>
                    <button type="submit" className="btn btn-primary" disabled={submitting}>
                      <WhatsAppIcon size={18} />
                      {submitting ? 'Placing order...' : 'Continue to WhatsApp'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="success-block">
                  <div className="success-icon"><CheckIcon size={32} /></div>
                  <h3>Your order is ready</h3>
                  <p>Send the message on WhatsApp to complete your payment. Save your private access link below — you'll use it to download the book after admin unlocks it.</p>

                  <div className="order-id-box">
                    <span className="label">Order ID</span>
                    <span className="value">{orderResult.order.id}</span>
                  </div>

                  <div className="success-actions">
                    <a className="btn btn-primary" href={orderResult.whatsappUrl} target="_blank" rel="noreferrer">
                      <WhatsAppIcon size={18} />
                      Open WhatsApp
                    </a>
                    <button className="btn btn-outline" onClick={closeModal}>Done</button>
                  </div>

                  <div className="unlock-link-box">
                    <span className="label">Your private access link (save this)</span>
                    <p>After payment is confirmed, this link will let you download your book.</p>
                    <div className="unlock-link-row">
                      <input type="text" readOnly value={accessLink} />
                      <button type="button" className="btn btn-outline btn-sm" onClick={copyLink}>
                        <CopyIcon size={15} />
                        {copied ? 'Copied!' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
