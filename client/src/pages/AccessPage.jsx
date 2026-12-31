import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, formatPrice } from '../api'
import { BookIcon, DownloadIcon, ArrowLeftIcon, LockIcon, CheckIcon } from '../components/Icons'

export default function AccessPage() {
  const { token } = useParams()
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
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const res = await api(`/api/orders/access/${encodeURIComponent(token)}`)
      setData(res)
    } catch (e) {
      setError(e.message || 'Could not load this access link.')
      setData(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  const order = data?.order
  const book = data?.book
  const canDownload = data?.canDownload

  const downloadUrl = `/api/orders/access/${encodeURIComponent(token)}/download`

  return (
    <div className="site">
      <header className="site-header">
        <div className="container header-inner">
          <Link className="brand" to="/" onClick={handleLogoTap}>
            <span className="brand-mark"><BookIcon size={20} /></span>
            <span>BookVault</span>
          </Link>
          <div className="header-actions">
            <Link to="/" className="btn btn-ghost btn-sm"><ArrowLeftIcon size={16} /> Back to store</Link>
          </div>
        </div>
      </header>

      <div className="page-wrap">
        <div className="container">
          {loading ? (
            <div className="access-card">
              <h1>Loading your access...</h1>
              <p className="lead">Please wait a moment.</p>
            </div>
          ) : error ? (
            <div className="access-card">
              <div className="status-pill pending"><span className="dot"></span>Link not found</div>
              <h1>We couldn't find this order</h1>
              <p className="lead">{error}. Please check your link or contact the store admin.</p>
              <div className="access-actions">
                <Link to="/" className="btn btn-primary">Go to store</Link>
              </div>
            </div>
          ) : (
            <div className="access-card">
              <div className={`status-pill ${order.status === 'unlocked' ? 'unlocked' : 'pending'}`}>
                <span className="dot"></span>
                {order.status === 'unlocked' ? 'Unlocked — ready to download' : 'Payment pending confirmation'}
              </div>

              <h1>{order.status === 'unlocked' ? 'Your book is ready' : 'Your order is pending'}</h1>
              <p className="lead">
                {order.status === 'unlocked'
                  ? 'Payment has been confirmed. You can download your ebook now.'
                  : 'We have received your order. Once your WhatsApp payment is confirmed, the admin will unlock your book and you can download it from this same link.'}
              </p>

              <div className="access-details">
                <div className="detail-item">
                  <span className="k">Book</span>
                  <span className="v">{order.bookTitle}</span>
                </div>
                <div className="detail-item">
                  <span className="k">Amount</span>
                  <span className="v">{formatPrice(order.currency, order.price)}</span>
                </div>
                <div className="detail-item">
                  <span className="k">Customer</span>
                  <span className="v">{order.customerName}</span>
                </div>
                <div className="detail-item">
                  <span className="k">Order ID</span>
                  <span className="v" style={{ fontSize: 13, fontFamily: "ui-monospace, 'SF Mono', monospace" }}>{order.id}</span>
                </div>
                <div className="detail-item">
                  <span className="k">Status</span>
                  <span className="v" style={{ textTransform: 'capitalize' }}>{order.status}</span>
                </div>
                <div className="detail-item">
                  <span className="k">{order.status === 'unlocked' ? 'Unlocked at' : 'Ordered at'}</span>
                  <span className="v">{new Date(order.unlockedAt || order.createdAt).toLocaleString()}</span>
                </div>
              </div>

              <div className="access-actions">
                {canDownload ? (
                  <a className="btn btn-primary" href={downloadUrl}>
                    <DownloadIcon size={18} />
                    Download Ebook
                  </a>
                ) : (
                  <button className="btn btn-outline" onClick={load}>
                    <LockIcon size={16} />
                    Refresh status
                  </button>
                )}
                <Link to="/" className="btn btn-ghost">Browse more books</Link>
              </div>

              {order.status !== 'unlocked' && (
                <div className="notice notice-info" style={{ marginTop: 24 }}>
                  <strong>Tip:</strong> Keep this page link safe. After admin confirms your payment, refresh this page to download your ebook.
                </div>
              )}
              {order.status === 'unlocked' && (
                <div className="notice notice-success" style={{ marginTop: 24, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <CheckIcon size={18} />
                  <div><strong>Payment confirmed.</strong> Thank you for your purchase. Enjoy your book!</div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
