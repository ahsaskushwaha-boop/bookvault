const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const baseDir = process.env.STORAGE_DIR ? path.resolve(process.env.STORAGE_DIR) : __dirname;
const dataDir = path.join(baseDir, 'data');
const uploadsDir = path.join(baseDir, 'uploads');
const dbPath = path.join(dataDir, 'db.json');

function ensure() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  if (!fs.existsSync(path.join(uploadsDir, 'covers'))) fs.mkdirSync(path.join(uploadsDir, 'covers'), { recursive: true });
  if (!fs.existsSync(path.join(uploadsDir, 'books'))) fs.mkdirSync(path.join(uploadsDir, 'books'), { recursive: true });
  if (!fs.existsSync(dbPath)) {
    const adminUsername = process.env.ADMIN_USERNAME || 'vijay';
    const passwordHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'vijay@12345', 10);
    const initial = {
      admin: { username: adminUsername, passwordHash },
      settings: {
        storeName: 'Bookora',
        whatsappNumber: '923000000000',
        currency: 'PKR',
        tagline: 'Premium digital books, delivered securely.'
      },
      books: [],
      orders: []
    };
    fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2));
  }
}

function readDb() {
  ensure();
  return JSON.parse(fs.readFileSync(dbPath, 'utf-8'));
}

function writeDb(db) {
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

function publicBook(b) {
  return {
    id: b.id,
    title: b.title,
    author: b.author,
    description: b.description,
    price: b.price,
    coverUrl: b.coverFile ? `/uploads/covers/${b.coverFile}` : null,
    createdAt: b.createdAt
  };
}

function createBook(data, files) {
  const db = readDb();
  const book = {
    id: uuidv4(),
    title: data.title,
    author: data.author || 'Unknown',
    description: data.description || '',
    price: Number(data.price) || 0,
    coverFile: files.cover ? files.cover[0].filename : null,
    bookFile: files.book ? files.book[0].filename : null,
    createdAt: new Date().toISOString()
  };
  db.books.unshift(book);
  writeDb(db);
  return book;
}

function updateBook(id, data, files) {
  const db = readDb();
  const idx = db.books.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  const existing = db.books[idx];
  const updated = {
    ...existing,
    title: data.title ?? existing.title,
    author: data.author ?? existing.author,
    description: data.description ?? existing.description,
    price: data.price !== undefined ? Number(data.price) : existing.price,
  };
  if (files && files.cover && files.cover[0]) {
    // remove old cover
    if (existing.coverFile) {
      const p = path.join(uploadsDir, 'covers', existing.coverFile);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    updated.coverFile = files.cover[0].filename;
  }
  if (files && files.book && files.book[0]) {
    if (existing.bookFile) {
      const p = path.join(uploadsDir, 'books', existing.bookFile);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    updated.bookFile = files.book[0].filename;
  }
  db.books[idx] = updated;
  writeDb(db);
  return updated;
}

function deleteBook(id) {
  const db = readDb();
  const idx = db.books.findIndex((b) => b.id === id);
  if (idx === -1) return false;
  const [removed] = db.books.splice(idx, 1);
  if (removed.coverFile) {
    const p = path.join(uploadsDir, 'covers', removed.coverFile);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  if (removed.bookFile) {
    const p = path.join(uploadsDir, 'books', removed.bookFile);
    if (fs.existsSync(p)) fs.unlinkSync(p);
  }
  // keep orders for record but mark book missing
  writeDb(db);
  return true;
}

function createOrder({ bookId, customerName, customerEmail, customerPhone }) {
  const db = readDb();
  const book = db.books.find((b) => b.id === bookId);
  if (!book) return { error: 'Book not found' };
  const order = {
    id: uuidv4(),
    bookId: book.id,
    bookTitle: book.title,
    price: book.price,
    currency: db.settings.currency || 'PKR',
    customerName,
    customerEmail: customerEmail || '',
    customerPhone: customerPhone || '',
    status: 'pending', // pending | unlocked
    unlockToken: uuidv4().replace(/-/g, '') + uuidv4().replace(/-/g, '').slice(0, 8),
    createdAt: new Date().toISOString(),
    unlockedAt: null
  };
  db.orders.unshift(order);
  writeDb(db);
  return { order, book, settings: db.settings };
}

function listOrders() {
  const db = readDb();
  return db.orders;
}

function getOrder(id) {
  const db = readDb();
  return db.orders.find((o) => o.id === id) || null;
}

function unlockOrder(id) {
  const db = readDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) return null;
  order.status = 'unlocked';
  order.unlockedAt = new Date().toISOString();
  writeDb(db);
  return order;
}

function lockOrder(id) {
  const db = readDb();
  const order = db.orders.find((o) => o.id === id);
  if (!order) return null;
  order.status = 'pending';
  order.unlockedAt = null;
  writeDb(db);
  return order;
}

function getOrderByToken(token) {
  const db = readDb();
  const order = db.orders.find((o) => o.unlockToken === token);
  if (!order) return null;
  const book = db.books.find((b) => b.id === order.bookId);
  return { order, book };
}

function getSettings() {
  return readDb().settings;
}

function updateSettings(patch) {
  const db = readDb();
  db.settings = {
    ...db.settings,
    storeName: patch.storeName ?? db.settings.storeName,
    whatsappNumber: patch.whatsappNumber ?? db.settings.whatsappNumber,
    currency: patch.currency ?? db.settings.currency,
    tagline: patch.tagline ?? db.settings.tagline,
  };
  writeDb(db);
  return db.settings;
}

function verifyAdmin(username, password) {
  const db = readDb();
  if (username !== db.admin.username) return false;
  return bcrypt.compareSync(password, db.admin.passwordHash);
}

function updateAdminPassword(currentPassword, newPassword) {
  const db = readDb();
  if (!bcrypt.compareSync(currentPassword, db.admin.passwordHash)) return { error: 'Current password is incorrect' };
  db.admin.passwordHash = bcrypt.hashSync(newPassword, 10);
  writeDb(db);
  return { ok: true };
}

function stats() {
  const db = readDb();
  const totalOrders = db.orders.length;
  const pending = db.orders.filter((o) => o.status === 'pending').length;
  const unlocked = db.orders.filter((o) => o.status === 'unlocked').length;
  const revenue = db.orders.filter((o) => o.status === 'unlocked').reduce((s, o) => s + (Number(o.price) || 0), 0);
  return { totalBooks: db.books.length, totalOrders, pending, unlocked, revenue, currency: db.settings.currency };
}

module.exports = {
  uploadsDir,
  readDb,
  publicBook,
  createBook,
  updateBook,
  deleteBook,
  createOrder,
  listOrders,
  getOrder,
  unlockOrder,
  lockOrder,
  getOrderByToken,
  getSettings,
  updateSettings,
  verifyAdmin,
  updateAdminPassword,
  stats,
};
