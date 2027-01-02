const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const store = require('./store');

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'ebook-store-dev-secret-change-me';
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use('/uploads', express.static(store.uploadsDir));

// Serve built React frontend (single-server mode for Android APK / LAN access)
const distDir = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
}

// --- upload setup ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = file.fieldname === 'cover'
      ? path.join(store.uploadsDir, 'covers')
      : path.join(store.uploadsDir, 'books');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${Date.now()}-${uuidv4().slice(0, 8)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB per file
});

function uploadBookFiles(req, res, next) {
  const handler = upload.fields([{ name: 'cover', maxCount: 1 }, { name: 'book', maxCount: 1 }]);
  handler(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ error: 'File too large. Maximum allowed size is 100 MB per file.' });
      }
      return res.status(400).json({ error: `Upload error: ${err.code}` });
    }
    return res.status(400).json({ error: err.message || 'Upload failed' });
  });
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.admin = jwt.verify(token, JWT_SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// --- public routes ---
app.get('/api/health', (req, res) => res.json({ ok: true }));

app.get('/api/settings/public', (req, res) => {
  const s = store.getSettings();
  res.json({ storeName: s.storeName, currency: s.currency, tagline: s.tagline, whatsappNumber: s.whatsappNumber });
});

app.get('/api/books', (req, res) => {
  const db = store.readDb();
  res.json(db.books.map(store.publicBook));
});

app.get('/api/books/:id', (req, res) => {
  const db = store.readDb();
  const book = db.books.find((b) => b.id === req.params.id);
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.json(store.publicBook(book));
});

app.post('/api/orders', (req, res) => {
  const { bookId, customerName, customerEmail, customerPhone } = req.body || {};
  if (!bookId || !customerName || !String(customerName).trim()) {
    return res.status(400).json({ error: 'bookId and customerName are required' });
  }
  const result = store.createOrder({
    bookId,
    customerName: String(customerName).trim(),
    customerEmail: String(customerEmail || '').trim(),
    customerPhone: String(customerPhone || '').trim(),
  });
  if (result.error) return res.status(400).json({ error: result.error });

  const { order, book, settings } = result;
  const waNumber = (settings.whatsappNumber || '').replace(/[^\d]/g, '');
  const origin = req.headers.origin || CLIENT_ORIGIN;
  const accessLink = `${origin}/access/${order.unlockToken}`;
  const message = [
    `Hello, I want to buy an ebook.`,
    ``,
    `Order ID: ${order.id}`,
    `Book: ${book.title}`,
    `Price: ${settings.currency} ${book.price}`,
    ``,
    `Customer Name: ${order.customerName}`,
    `Email: ${order.customerEmail || '-'}`,
    `Phone: ${order.customerPhone || '-'}`,
    ``,
    `Access link: ${accessLink}`,
    ``,
    `Please confirm payment details.`
  ].join('\n');
  const whatsappUrl = `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`;

  res.json({
    order: {
      id: order.id,
      status: order.status,
      unlockToken: order.unlockToken,
      bookTitle: order.bookTitle,
      price: order.price,
      currency: order.currency,
      customerName: order.customerName,
    },
    whatsappUrl,
  });
});

app.get('/api/orders/access/:token', (req, res) => {
  const result = store.getOrderByToken(req.params.token);
  if (!result) return res.status(404).json({ error: 'Invalid link' });
  const { order, book } = result;
  res.json({
    order: {
      id: order.id,
      status: order.status,
      bookTitle: order.bookTitle,
      price: order.price,
      currency: order.currency,
      customerName: order.customerName,
      createdAt: order.createdAt,
      unlockedAt: order.unlockedAt,
    },
    book: book ? store.publicBook(book) : null,
    canDownload: order.status === 'unlocked' && !!(book && book.bookFile),
  });
});

app.get('/api/orders/access/:token/download', (req, res) => {
  const result = store.getOrderByToken(req.params.token);
  if (!result) return res.status(404).json({ error: 'Invalid link' });
  const { order, book } = result;
  if (order.status !== 'unlocked') return res.status(403).json({ error: 'Order is not unlocked yet' });
  if (!book || !book.bookFile) return res.status(404).json({ error: 'Book file not found' });
  const filePath = path.join(store.uploadsDir, 'books', book.bookFile);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing on server' });
  const ext = path.extname(book.bookFile) || '.pdf';
  const safeName = (book.title || 'ebook').replace(/[^a-z0-9\-_ ]/gi, '_');
  res.download(filePath, `${safeName}${ext}`);
});

// --- admin auth ---
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
  if (!store.verifyAdmin(username, password)) return res.status(401).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ role: 'admin', username }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, username });
});

app.get('/api/admin/me', auth, (req, res) => {
  res.json({ username: req.admin.username, role: 'admin' });
});

// --- admin books ---
app.get('/api/admin/books', auth, (req, res) => {
  const db = store.readDb();
  res.json(db.books.map((b) => ({
    ...store.publicBook(b),
    bookFile: b.bookFile ? true : false,
    bookFileName: b.bookFile || null,
  })));
});

app.post('/api/admin/books', auth, uploadBookFiles, (req, res) => {
  try {
    const { title, author, description, price } = req.body || {};
    if (!title || !price) return res.status(400).json({ error: 'Title and price are required' });
    if (!req.files || !req.files.book || !req.files.book[0]) {
      return res.status(400).json({ error: 'Ebook file is required' });
    }
    const book = store.createBook({ title, author, description, price }, req.files || {});
    res.json(book);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to create book' });
  }
});

app.put('/api/admin/books/:id', auth, uploadBookFiles, (req, res) => {
  try {
    const updated = store.updateBook(req.params.id, req.body || {}, req.files || {});
    if (!updated) return res.status(404).json({ error: 'Book not found' });
    res.json(updated);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to update book' });
  }
});

app.delete('/api/admin/books/:id', auth, (req, res) => {
  const ok = store.deleteBook(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Book not found' });
  res.json({ ok: true });
});

// --- admin orders ---
app.get('/api/admin/orders', auth, (req, res) => {
  res.json(store.listOrders());
});

app.post('/api/admin/orders/:id/unlock', auth, (req, res) => {
  const order = store.unlockOrder(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json(order);
});

app.post('/api/admin/orders/:id/lock', auth, (req, res) => {
  const order = store.lockOrder(req.params.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  res.json(order);
});

// --- admin settings/stats ---
app.get('/api/admin/stats', auth, (req, res) => {
  res.json(store.stats());
});

app.get('/api/admin/settings', auth, (req, res) => {
  res.json(store.getSettings());
});

app.put('/api/admin/settings', auth, (req, res) => {
  const settings = store.updateSettings(req.body || {});
  res.json(settings);
});

app.post('/api/admin/password', auth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) return res.status(400).json({ error: 'Both passwords are required' });
  if (String(newPassword).length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' });
  const result = store.updateAdminPassword(currentPassword, newPassword);
  if (result.error) return res.status(400).json({ error: result.error });
  res.json({ ok: true });
});

// SPA fallback for client-side routes (/access/:token, /admin)
app.get(/.*/, (req, res) => {
  const indexFile = path.join(distDir, 'index.html');
  if (fs.existsSync(indexFile)) return res.sendFile(indexFile);
  res.status(404).send('Frontend not built yet. Run: cd client && npm run build');
});

// Global error handler (including oversized uploads / unexpected errors)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: 'File too large. Maximum allowed size is 100 MB per file.' });
    }
    return res.status(400).json({ error: `Upload error: ${err.code}` });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request too large.' });
  }
  console.error('Unhandled error:', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: err && err.message ? err.message : 'Server error' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Ebook store server running on http://localhost:${PORT} (and on your LAN IP)`);
});
