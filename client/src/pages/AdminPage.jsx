import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, formatPrice, setToken } from '../api'
import {
  BookIcon, PlusIcon, TrashIcon, EditIcon, UnlockIcon, LockIcon,
  LogoutIcon, DashboardIcon, OrdersIcon, SettingsIcon, CloseIcon, CopyIcon
} from '../components/Icons'

const emptyBook = { title: '', author: '', description: '', price: '', cover: null, book: null }

export default function AdminPage() {
  const navigate = useNavigate()
  useEffect(() => {
    let unlocked = false
    try { unlocked = sessionStorage.getItem('bookvault_admin_unlock') === '1' } catch { /* ignore */ }
    if (!unlocked) navigate('/', { replace: true })
  }, [navigate])

  const [token, setTokenState] = useState(() => localStorage.getItem('admin_token') || '')
  const [user, setUser] = useState(null)
  const [checking, setChecking] = useState(true)

  // login
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [loginError, setLoginError] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)

  // data
  const [tab, setTab] = useState('orders')
  const [stats, setStats] = useState(null)
  const [orders, setOrders] = useState([])
  const [books, setBooks] = useState([])
  const [settings, setSettings] = useState({ storeName: '', whatsappNumber: '', currency: 'PKR', tagline: '' })
  const [loadingData, setLoadingData] = useState(false)
  const [notice, setNotice] = useState(null) // {type, text}

  // book form
  const [showBookForm, setShowBookForm] = useState(false)
  const [editingBook, setEditingBook] = useState(null)
  const [bookForm, setBookForm] = useState(emptyBook)
  const [bookSaving, setBookSaving] = useState(false)
  const [bookError, setBookError] = useState('')

  // settings
  const [settingsSaving, setSettingsSaving] = useState(false)
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' })
  const [pwSaving, setPwSaving] = useState(false)

  useEffect(() => {
    async function check() {
      if (!token) { setChecking(false); return }
      try {
        const me = await api('/api/admin/me')
        setUser(me)
      } catch {
        setToken(null)
        setTokenState('')
        setUser(null)
      } finally {
        setChecking(false)
      }
    }
    check()
  }, []) // eslint-disable-line

  async function loadAll() {
    setLoadingData(true)
    try {
      const [s, o, b, st] = await Promise.all([
        api('/api/admin/stats'),
        api('/api/admin/orders'),
        api('/api/admin/books'),
        api('/api/admin/settings'),
      ])
      setStats(s)
      setOrders(o)
      setBooks(b)
      setSettings({
        storeName: st.storeName || '',
        whatsappNumber: st.whatsappNumber || '',
        currency: st.currency || 'PKR',
        tagline: st.tagline || '',
      })
    } catch (e) {
      setNotice({ type: 'error', text: e.message || 'Failed to load admin data.' })
      if (e.status === 401) logout()
    } finally {
      setLoadingData(false)
    }
  }

  useEffect(() => {
    if (user) loadAll()
  }, [user]) // eslint-disable-line

  function logout() {
    setToken(null)
    setTokenState('')
    setUser(null)
    setStats(null); setOrders([]); setBooks([])
  }

  async function handleLogin(e) {
    e.preventDefault()
    setLoginError('')
    setLoginBusy(true)
    try {
      const res = await api('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify(loginForm),
      })
      setToken(res.token)
      setTokenState(res.token)
      setUser({ username: res.username, role: 'admin' })
    } catch (err) {
      setLoginError(err.message || 'Login failed')
    } finally {
      setLoginBusy(false)
    }
  }

  function openNewBook() {
    setEditingBook(null)
    setBookForm(emptyBook)
    setBookError('')
    setShowBookForm(true)
  }
  function openEditBook(book) {
    setEditingBook(book)
    setBookForm({
      title: book.title || '',
      author: book.author || '',
      description: book.description || '',
      price: book.price ?? '',
      cover: null,
      book: null,
    })
    setBookError('')
    setShowBookForm(true)
  }

  async function saveBook(e) {
    e.preventDefault()
    setBookError('')
    if (!bookForm.title.trim() || bookForm.price === '') {
      setBookError('Title and price are required.')
      return
    }
    if (!editingBook && !bookForm.book) {
      setBookError('Please select the ebook file (PDF, EPUB, etc.).')
      return
    }
    setBookSaving(true)
    try {
      const fd = new FormData()
      fd.append('title', bookForm.title.trim())
      fd.append('author', bookForm.author.trim())
      fd.append('description', bookForm.description.trim())
      fd.append('price', String(bookForm.price))
      if (bookForm.cover) fd.append('cover', bookForm.cover)
      if (bookForm.book) fd.append('book', bookForm.book)

      if (editingBook) {
        await api(`/api/admin/books/${editingBook.id}`, { method: 'PUT', body: fd })
        setNotice({ type: 'success', text: 'Book updated successfully.' })
      } else {
        await api('/api/admin/books', { method: 'POST', body: fd })
        setNotice({ type: 'success', text: 'Book uploaded successfully.' })
      }
      setShowBookForm(false)
      setEditingBook(null)
      setBookForm(emptyBook)
      await loadAll()
    } catch (err) {
      setBookError(err.message || 'Failed to save book.')
    } finally {
      setBookSaving(false)
    }
  }

  async function deleteBook(book) {
    if (!window.confirm(`Delete "${book.title}"? This cannot be undone.`)) return
    try {
      await api(`/api/admin/books/${book.id}`, { method: 'DELETE' })
      setNotice({ type: 'success', text: 'Book deleted.' })
      await loadAll()
    } catch (e) {
      setNotice({ type: 'error', text: e.message || 'Delete failed.' })
    }
  }

  async function toggleUnlock(order) {
    try {
      if (order.status === 'unlocked') {
        await api(`/api/admin/orders/${order.id}/lock`, { method: 'POST' })
        setNotice({ type: 'success', text: `Order locked for "${order.bookTitle}".` })
      } else {
        await api(`/api/admin/orders/${order.id}/unlock`, { method: 'POST' })
        setNotice({ type: 'success', text: `Unlocked "${order.bookTitle}" for ${order.customerName}.` })
      }
      await loadAll()
    } catch (e) {
      setNotice({ type: 'error', text: e.message || 'Action failed.' })
    }
  }

  async function copyAccessLink(order) {
    const link = `${window.location.origin}/access/${order.unlockToken}`
    try {
      await navigator.clipboard.writeText(link)
      setNotice({ type: 'success', text: 'Access link copied to clipboard.' })
    } catch {
      window.prompt('Copy this access link:', link)
    }
  }

  async function saveSettings(e) {
    e.preventDefault()
    setSettingsSaving(true)
    setNotice(null)
    try {
      const s = await api('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      })
      setSettings(s)
      setNotice({ type: 'success', text: 'Settings saved.' })
    } catch (e) {
      setNotice({ type: 'error', text: e.message || 'Failed to save settings.' })
    } finally {
      setSettingsSaving(false)
    }
  }

  async function changePassword(e) {
    e.preventDefault()
    setPwSaving(true)
    setNotice(null)
    try {
      await api('/api/admin/password', {
        method: 'POST',
        body: JSON.stringify(pwForm),
      })
      setPwForm({ currentPassword: '', newPassword: '' })
      setNotice({ type: 'success', text: 'Password updated.' })
    } catch (e) {
      setNotice({ type: 'error', text: e.message || 'Failed to update password.' })
    } finally {
      setPwSaving(false)
    }
  }

  const pendingCount = useMemo(() => orders.filter(o => o.status === 'pending').length, [orders])

  if (checking) {
    return <div className="login-wrap"><div className="login-card"><p>Loading...</p></div></div>
  }

  if (!user) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <div className="login-brand">
            <Link className="brand" to="/">
              <span className="brand-mark"><BookIcon size={20} /></span>
              <span>BookVault</span>
            </Link>
          </div>
          <h1>Admin login</h1>
          <p className="lead">Sign in to manage your ebooks, orders, and store settings.</p>

          <form className="login-form" onSubmit={handleLogin}>
            <div className="field">
              <label htmlFor="username">Username</label>
              <input id="username" value={loginForm.username} onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })} autoComplete="username" required />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input id="password" type="password" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} autoComplete="current-password" required />
            </div>
            {loginError && <div className="notice notice-error">{loginError}</div>}
            <button type="submit" className="btn btn-primary" disabled={loginBusy}>{loginBusy ? 'Signing in...' : 'Sign in'}</button>
          </form>

          <Link to="/" className="back-link"><span aria-hidden="true">&larr;</span> Back to store</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="admin-layout">
      <div className="admin-top">
        <div className="admin-top-inner">
          <div className="admin-brand">
            <div className="admin-brand-mark"><BookIcon size={18} /></div>
            <h1>BookVault <span>Admin</span></h1>
          </div>
          <div className="admin-top-actions">
            <Link to="/" className="btn btn-ghost btn-sm">View store</Link>
            <button className="btn btn-outline btn-sm" onClick={logout}><LogoutIcon size={16} /> Logout</button>
          </div>
        </div>
      </div>

      <div className="admin-body">
        <aside className="admin-sidebar">
          <nav className="admin-nav">
            <button className={tab === 'dashboard' ? 'active' : ''} onClick={() => setTab('dashboard')}>
              <span className="nav-icon"><DashboardIcon size={20} /></span> Dashboard
            </button>
            <button className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>
              <span className="nav-icon"><OrdersIcon size={20} /></span> Orders
              {pendingCount > 0 && <span className="nav-badge">{pendingCount}</span>}
            </button>
            <button className={tab === 'books' ? 'active' : ''} onClick={() => setTab('books')}>
              <span className="nav-icon"><BookIcon size={20} /></span> Books
            </button>
            <button className={tab === 'settings' ? 'active' : ''} onClick={() => setTab('settings')}>
              <span className="nav-icon"><SettingsIcon size={20} /></span> Settings
            </button>
          </nav>
        </aside>

        <main className="admin-main">
          {notice && (
            <div className={`notice ${notice.type === 'error' ? 'notice-error' : 'notice-success'}`} style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
              <span>{notice.text}</span>
              <button onClick={() => setNotice(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', fontWeight: 700 }}>×</button>
            </div>
          )}

          {tab === 'dashboard' && (
            <>
              <div className="admin-page-header">
                <div>
                  <h2>Dashboard</h2>
                  <p>Overview of your ebook store.</p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={loadAll} disabled={loadingData}>{loadingData ? 'Refreshing...' : 'Refresh'}</button>
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <span className="stat-label">Total books</span>
                  <div className="stat-value">{stats?.totalBooks ?? '-'}</div>
                  <div className="stat-meta">In your catalog</div>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Total orders</span>
                  <div className="stat-value">{stats?.totalOrders ?? '-'}</div>
                  <div className="stat-meta">All time</div>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Pending</span>
                  <div className="stat-value" style={{ color: pendingCount > 0 ? '#b07a1a' : undefined }}>{stats?.pending ?? '-'}</div>
                  <div className="stat-meta">Awaiting payment confirmation</div>
                </div>
                <div className="stat-card">
                  <span className="stat-label">Revenue (unlocked)</span>
                  <div className="stat-value small">{stats ? formatPrice(stats.currency, stats.revenue) : '-'}</div>
                  <div className="stat-meta">{stats?.unlocked ?? 0} unlocked orders</div>
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <div>
                    <h3>Recent orders</h3>
                    <p>Latest buyer activity. Unlock after confirming payment on WhatsApp.</p>
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => setTab('orders')}>View all</button>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Book</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Date</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 6).map((o) => (
                        <tr key={o.id}>
                          <td>
                            <div className="td-main">{o.customerName}</div>
                            <div className="td-muted">{o.customerPhone || o.customerEmail || '—'}</div>
                          </td>
                          <td>{o.bookTitle}</td>
                          <td>{formatPrice(o.currency, o.price)}</td>
                          <td><span className={`badge ${o.status === 'unlocked' ? 'badge-unlocked' : 'badge-pending'}`}>{o.status}</span></td>
                          <td className="td-muted">{new Date(o.createdAt).toLocaleDateString()}</td>
                          <td className="td-actions">
                            <button className={`btn btn-sm ${o.status === 'unlocked' ? 'btn-outline' : 'btn-primary'}`} onClick={() => toggleUnlock(o)}>
                              {o.status === 'unlocked' ? 'Lock' : 'Unlock'}
                            </button>
                          </td>
                        </tr>
                      ))}
                      {orders.length === 0 && (
                        <tr><td colSpan="6" style={{ padding: 28, textAlign: 'center', color: '#6a7a76' }}>No orders yet. Orders will appear here when customers click Buy.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {tab === 'orders' && (
            <>
              <div className="admin-page-header">
                <div>
                  <h2>Orders</h2>
                  <p>Buyers who placed an order. Confirm WhatsApp payment, then unlock their book.</p>
                </div>
                <button className="btn btn-outline btn-sm" onClick={loadAll} disabled={loadingData}>{loadingData ? 'Refreshing...' : 'Refresh'}</button>
              </div>

              <div className="panel">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Contact</th>
                        <th>Book</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Date</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((o) => (
                        <tr key={o.id}>
                          <td>
                            <div className="td-main">{o.customerName}</div>
                            <div className="td-muted" style={{ fontFamily: "ui-monospace, 'SF Mono', monospace", fontSize: 11 }}>{o.id.slice(0, 8)}...</div>
                          </td>
                          <td>
                            <div>{o.customerPhone || '—'}</div>
                            <div className="td-muted">{o.customerEmail || ''}</div>
                          </td>
                          <td>{o.bookTitle}</td>
                          <td style={{ fontWeight: 600 }}>{formatPrice(o.currency, o.price)}</td>
                          <td><span className={`badge ${o.status === 'unlocked' ? 'badge-unlocked' : 'badge-pending'}`}>{o.status}</span></td>
                          <td className="td-muted">{new Date(o.createdAt).toLocaleString()}</td>
                          <td className="td-actions">
                            <button
                              className={`btn btn-sm ${o.status === 'unlocked' ? 'btn-outline' : 'btn-primary'}`}
                              onClick={() => toggleUnlock(o)}
                              title={o.status === 'unlocked' ? 'Lock access' : 'Unlock access'}
                            >
                              {o.status === 'unlocked' ? <><LockIcon size={14} /> Lock</> : <><UnlockIcon size={14} /> Unlock</>}
                            </button>
                            <button className="btn btn-ghost btn-sm" onClick={() => copyAccessLink(o)} title="Copy access link">
                              <CopyIcon size={14} /> Link
                            </button>
                          </td>
                        </tr>
                      ))}
                      {orders.length === 0 && (
                        <tr><td colSpan="7" style={{ padding: 32, textAlign: 'center', color: '#6a7a76' }}>No orders yet.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {tab === 'books' && (
            <>
              <div className="admin-page-header">
                <div>
                  <h2>Books</h2>
                  <p>Upload and manage the ebooks in your store.</p>
                </div>
                <button className="btn btn-primary" onClick={openNewBook}><PlusIcon size={16} /> Add new book</button>
              </div>

              <div className="panel">
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Book</th>
                        <th>Author</th>
                        <th>Price</th>
                        <th>File</th>
                        <th>Added</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {books.map((b) => (
                        <tr key={b.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                              <div style={{ width: 40, height: 54, borderRadius: 4, background: '#e8efe9', overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#6a8a7f' }}>
                                {b.coverUrl ? <img src={b.coverUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <BookIcon size={18} />}
                              </div>
                              <div>
                                <div className="td-main">{b.title}</div>
                                <div className="td-muted" style={{ maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.description || '—'}</div>
                              </div>
                            </div>
                          </td>
                          <td>{b.author || '—'}</td>
                          <td style={{ fontWeight: 600 }}>{formatPrice(settings.currency, b.price)}</td>
                          <td>{b.bookFile ? <span className="badge badge-unlocked">Uploaded</span> : <span className="badge badge-pending">Missing</span>}</td>
                          <td className="td-muted">{new Date(b.createdAt).toLocaleDateString()}</td>
                          <td className="td-actions">
                            <button className="btn btn-outline btn-sm" onClick={() => openEditBook(b)}><EditIcon size={14} /> Edit</button>
                            <button className="btn btn-danger btn-sm" onClick={() => deleteBook(b)}><TrashIcon size={14} /> Delete</button>
                          </td>
                        </tr>
                      ))}
                      {books.length === 0 && (
                        <tr><td colSpan="6" style={{ padding: 32, textAlign: 'center', color: '#6a7a76' }}>No books yet. Click "Add new book" to upload your first ebook.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {tab === 'settings' && (
            <>
              <div className="admin-page-header">
                <div>
                  <h2>Settings</h2>
                  <p>Configure your store details and WhatsApp payment number.</p>
                </div>
              </div>

              <div className="panel" style={{ marginBottom: 24 }}>
                <div className="panel-header">
                  <div>
                    <h3>Store settings</h3>
                    <p>These details appear on your store and are used for WhatsApp order messages.</p>
                  </div>
                </div>
                <div className="panel-body">
                  <form onSubmit={saveSettings}>
                    <div className="form-grid">
                      <div className="field">
                        <label htmlFor="storeName">Store name</label>
                        <input id="storeName" value={settings.storeName} onChange={(e) => setSettings({ ...settings, storeName: e.target.value })} placeholder="My Ebook Store" />
                      </div>
                      <div className="field">
                        <label htmlFor="currency">Currency</label>
                        <input id="currency" value={settings.currency} onChange={(e) => setSettings({ ...settings, currency: e.target.value })} placeholder="PKR" />
                      </div>
                      <div className="field full">
                        <label htmlFor="whatsappNumber">WhatsApp number (with country code)</label>
                        <input id="whatsappNumber" value={settings.whatsappNumber} onChange={(e) => setSettings({ ...settings, whatsappNumber: e.target.value })} placeholder="923001234567" />
                        <span className="field-hint">Use international format without + or spaces. Example: 923001234567. This number receives buy orders on WhatsApp.</span>
                      </div>
                      <div className="field full">
                        <label htmlFor="tagline">Tagline</label>
                        <input id="tagline" value={settings.tagline} onChange={(e) => setSettings({ ...settings, tagline: e.target.value })} placeholder="Premium digital books, delivered securely." />
                      </div>
                    </div>
                    <div style={{ marginTop: 20 }}>
                      <button type="submit" className="btn btn-primary" disabled={settingsSaving}>{settingsSaving ? 'Saving...' : 'Save settings'}</button>
                    </div>
                  </form>
                </div>
              </div>

              <div className="panel">
                <div className="panel-header">
                  <div>
                    <h3>Change admin password</h3>
                    <p>Update the password used to sign in to this panel.</p>
                  </div>
                </div>
                <div className="panel-body">
                  <form onSubmit={changePassword} style={{ maxWidth: 480 }}>
                    <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
                      <div className="field">
                        <label htmlFor="currentPassword">Current password</label>
                        <input id="currentPassword" type="password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} required />
                      </div>
                      <div className="field">
                        <label htmlFor="newPassword">New password</label>
                        <input id="newPassword" type="password" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} required minLength={6} />
                        <span className="field-hint">At least 6 characters.</span>
                      </div>
                    </div>
                    <div style={{ marginTop: 20 }}>
                      <button type="submit" className="btn btn-outline" disabled={pwSaving}>{pwSaving ? 'Updating...' : 'Update password'}</button>
                    </div>
                  </form>
                </div>
              </div>
            </>
          )}
        </main>
      </div>

      {showBookForm && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !bookSaving) setShowBookForm(false) }}>
          <div className="modal" role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <h2>{editingBook ? 'Edit book' : 'Add new book'}</h2>
                <p>{editingBook ? 'Update book details or replace files.' : 'Upload a new ebook to your store.'}</p>
              </div>
              <button className="icon-btn" onClick={() => !bookSaving && setShowBookForm(false)} aria-label="Close"><CloseIcon /></button>
            </div>
            <div className="modal-body">
              <form onSubmit={saveBook} id="book-form">
                <div className="form-grid">
                  <div className="field full">
                    <label htmlFor="title">Book title *</label>
                    <input id="title" value={bookForm.title} onChange={(e) => setBookForm({ ...bookForm, title: e.target.value })} placeholder="e.g. The Art of Focus" required />
                  </div>
                  <div className="field">
                    <label htmlFor="author">Author</label>
                    <input id="author" value={bookForm.author} onChange={(e) => setBookForm({ ...bookForm, author: e.target.value })} placeholder="Author name" />
                  </div>
                  <div className="field">
                    <label htmlFor="price">Price ({settings.currency || 'PKR'}) *</label>
                    <input id="price" type="number" min="0" step="any" value={bookForm.price} onChange={(e) => setBookForm({ ...bookForm, price: e.target.value })} placeholder="1500" required />
                  </div>
                  <div className="field full">
                    <label htmlFor="description">Description</label>
                    <textarea id="description" value={bookForm.description} onChange={(e) => setBookForm({ ...bookForm, description: e.target.value })} placeholder="Short description of the ebook..." />
                  </div>
                  <div className="field">
                    <label htmlFor="cover">Cover image {editingBook ? '(optional, replace)' : '(optional)'}</label>
                    <input id="cover" type="file" accept="image/*" onChange={(e) => setBookForm({ ...bookForm, cover: e.target.files?.[0] || null })} />
                    <span className="field-hint">JPG/PNG recommended. Shows on the store.</span>
                  </div>
                  <div className="field">
                    <label htmlFor="bookfile">Ebook file {editingBook ? '(optional, replace)' : '*'}</label>
                    <input id="bookfile" type="file" accept=".pdf,.epub,.zip,.mobi,.azw,.azw3,.doc,.docx" onChange={(e) => setBookForm({ ...bookForm, book: e.target.files?.[0] || null })} />
                    <span className="field-hint">PDF/EPUB/etc. This is the file buyers download after unlock.</span>
                  </div>
                </div>
                {bookError && <div className="notice notice-error">{bookError}</div>}
              </form>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => !bookSaving && setShowBookForm(false)}>Cancel</button>
              <button type="submit" form="book-form" className="btn btn-primary" disabled={bookSaving}>
                {bookSaving ? 'Saving...' : (editingBook ? 'Save changes' : 'Upload book')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
