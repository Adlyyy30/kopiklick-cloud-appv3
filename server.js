require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Koneksi ke Cloud Database PostgreSQL (Neon / Supabase / Cloud RDS)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('localhost')
    ? { rejectUnauthorized: false }
    : false
});

// Data Dummy Bawaan (Kopi, Minuman Segar, Makanan Hangat, Camilan, Gerai & Riwayat Pesanan)
const SEED_STORES = [
  { name: 'KopiKlick Pamulang Utama', address: 'Jl. Surya Kencana No. 18, Pamulang, Tangsel', status: 'Buka' },
  { name: 'KopiKlick Serpong Boulevard', address: 'Jl. Raya Serpong KM 7, Tangerang Selatan', status: 'Buka' },
  { name: 'KopiKlick Sudirman Hub', address: 'Jl. Jend. Sudirman Kav. 45, Jakarta Selatan', status: 'Buka' },
  { name: 'KopiKlick Bintaro Xchange', address: 'Jl. Boulevard Bintaro Jaya Sektor 7, Tangsel', status: 'Sibuk' }
];

const SEED_PRODUCTS = [
  // Kategori Kopi & Espresso
  { name: 'Es Kopi Susu Gula Aren Nusantara', category: 'Kopi & Espresso', price: 18000, stock: 55, description: 'Espresso house blend dengan susu segar dan gula aren organik.', emoji: '🥤' },
  { name: 'Caramel Macchiato Iced', category: 'Kopi & Espresso', price: 23000, stock: 40, description: 'Perpaduan espresso, susu steamed dingin, dan saus karamel.', emoji: '🧊' },
  { name: 'Americano Dingin Single Origin', category: 'Kopi & Espresso', price: 16000, stock: 45, description: 'Double shot arabika Gayo dengan air dingin menyegarkan.', emoji: '☕' },
  { name: 'Kopi Pandan Latte Spesial', category: 'Kopi & Espresso', price: 21000, stock: 30, description: 'Kopi susu creamy dengan ekstrak daun pandan wangi.', emoji: '🌿' },
  // Kategori Non-Kopi & Teh
  { name: 'Matcha Uji Ceremonial Latte', category: 'Non-Kopi & Teh', price: 24000, stock: 34, description: 'Bubuk matcha Jepang autentik berpadu susu segar.', emoji: '🍵' },
  { name: 'Es Cokelat Belgian Klasik', category: 'Non-Kopi & Teh', price: 22000, stock: 38, description: 'Minuman cokelat pekat dengan taburan cocoa powder.', emoji: '🍫' },
  { name: 'Lychee Yakult Breeze', category: 'Non-Kopi & Teh', price: 20000, stock: 42, description: 'Kesegaran buah leci utuh dicampur probiotik Yakult dingin.', emoji: '🍹' },
  { name: 'Thai Tea Original Dingin', category: 'Non-Kopi & Teh', price: 17000, stock: 50, description: 'Teh hitam Thailand seduh segar dengan susu evaporasi.', emoji: '🧋' },
  // Kategori Makanan & Camilan
  { name: 'Nasi Ayam Katsu Sambal Matah', category: 'Makanan & Camilan', price: 26000, stock: 20, description: 'Ayam katsu renyah disajikan hangat dengan sambal matah Bali.', emoji: '🍛' },
  { name: 'Sup Bakso Ikan & Odeng Kuah Pedas', category: 'Makanan & Camilan', price: 24000, stock: 22, description: 'Odeng dan bakso ikan kenyal dengan kaldu pedas gurih.', emoji: '🍲' },
  { name: 'Dimsum Ayam Udang Kukus (4 pcs)', category: 'Makanan & Camilan', price: 17000, stock: 30, description: 'Dimsum hangat lengkap dengan saus sambal bawang.', emoji: '🥟' },
  { name: 'Croissant Butter Almond', category: 'Makanan & Camilan', price: 19000, stock: 25, description: 'Pastry renyah berlapis mentega dengan taburan almond panggang.', emoji: '🥐' }
];

const SEED_ORDERS = [
  { order_code: 'KK-3001', customer_name: 'Andi Adli', store_name: 'KopiKlick Pamulang Utama', order_type: 'Pick-up (Ambil di Gerai)', items_summary: '2x Es Kopi Susu Gula Aren Nusantara, 1x Croissant Butter Almond', total_price: 55000, status: 'Selesai' },
  { order_code: 'KK-3002', customer_name: 'Khalifah Hasyim', store_name: 'KopiKlick Serpong Boulevard', order_type: 'Delivery (Antar Kurir)', items_summary: '1x Matcha Uji Ceremonial Latte, 1x Nasi Ayam Katsu Sambal Matah', total_price: 50000, status: 'Siap Diambil' },
  { order_code: 'KK-3003', customer_name: 'Muhammad Reza', store_name: 'KopiKlick Pamulang Utama', order_type: 'Pick-up (Ambil di Gerai)', items_summary: '1x Lychee Yakult Breeze, 1x Dimsum Ayam Udang Kukus (4 pcs)', total_price: 37000, status: 'Sedang Disiapkan' }
];

// Fallback memori otomatis jika DATABASE_URL belum terisi agar aplikasi tetap tampil & bisa diuji
let memStores = SEED_STORES.map((s, idx) => ({ id: idx + 1, ...s }));
let memProducts = SEED_PRODUCTS.map((p, idx) => ({ id: idx + 1, ...p }));
let memOrders = SEED_ORDERS.map((o, idx) => ({ id: idx + 1, ...o, created_at: new Date().toISOString() }));
let dbConnected = false;
let dbNameInfo = 'Fallback Memori (Isi DATABASE_URL untuk PostgreSQL Cloud)';

async function seedDatabase(client, forceReset = false) {
  if (forceReset) {
    await client.query('TRUNCATE TABLE orders, products, stores RESTART IDENTITY CASCADE');
  }

  const storeCount = await client.query('SELECT COUNT(*) FROM stores');
  if (parseInt(storeCount.rows[0].count, 10) === 0) {
    for (const s of SEED_STORES) {
      await client.query('INSERT INTO stores (name, address, status) VALUES ($1, $2, $3)', [s.name, s.address, s.status]);
    }
  }

  const prodCount = await client.query('SELECT COUNT(*) FROM products');
  if (parseInt(prodCount.rows[0].count, 10) === 0) {
    for (const p of SEED_PRODUCTS) {
      await client.query(
        'INSERT INTO products (name, category, price, stock, description, emoji) VALUES ($1, $2, $3, $4, $5, $6)',
        [p.name, p.category, p.price, p.stock, p.description, p.emoji]
      );
    }
  }

  const orderCount = await client.query('SELECT COUNT(*) FROM orders');
  if (parseInt(orderCount.rows[0].count, 10) === 0) {
    for (const o of SEED_ORDERS) {
      await client.query(
        'INSERT INTO orders (order_code, customer_name, store_name, order_type, items_summary, total_price, status) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [o.order_code, o.customer_name, o.store_name, o.order_type, o.items_summary, o.total_price, o.status]
      );
    }
  }
}

async function initDatabase() {
  if (!process.env.DATABASE_URL) {
    console.warn('DATABASE_URL belum diatur. Aplikasi berjalan dengan data dummy di memori.');
    return;
  }

  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS stores (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        address TEXT NOT NULL,
        status VARCHAR(30) DEFAULT 'Buka'
      );

      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        category VARCHAR(50) NOT NULL,
        price INTEGER NOT NULL,
        stock INTEGER NOT NULL DEFAULT 10,
        description TEXT DEFAULT '',
        emoji VARCHAR(10) DEFAULT '☕'
      );

      ALTER TABLE products ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';

      CREATE TABLE IF NOT EXISTS orders (
        id SERIAL PRIMARY KEY,
        order_code VARCHAR(20) NOT NULL,
        customer_name VARCHAR(100) NOT NULL,
        store_name VARCHAR(100) NOT NULL,
        order_type VARCHAR(30) NOT NULL,
        items_summary TEXT NOT NULL,
        total_price INTEGER NOT NULL,
        status VARCHAR(30) DEFAULT 'Sedang Disiapkan',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await seedDatabase(client, false);
    dbConnected = true;
    dbNameInfo = 'PostgreSQL Cloud Terhubung (Neon / Supabase)';
    console.log('Cloud Database KopiKlick siap & Data Dummy terisi.');
  } finally {
    client.release();
  }
}

// Status Cloud & Database (Untuk bukti di dashboard & presentasi)
app.get('/api/status', async (req, res) => {
  try {
    if (dbConnected) {
      const [s, p, o] = await Promise.all([
        pool.query('SELECT COUNT(*) FROM stores'),
        pool.query('SELECT COUNT(*) FROM products'),
        pool.query('SELECT COUNT(*) FROM orders')
      ]);
      return res.json({
        connected: true,
        database: dbNameInfo,
        counts: {
          stores: parseInt(s.rows[0].count, 10),
          products: parseInt(p.rows[0].count, 10),
          orders: parseInt(o.rows[0].count, 10)
        }
      });
    }
    res.json({
      connected: false,
      database: dbNameInfo,
      counts: { stores: memStores.length, products: memProducts.length, orders: memOrders.length }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Reset / Isi Ulang Data Dummy (1 klik dari UI)
app.post('/api/seed-reset', async (req, res) => {
  try {
    if (dbConnected) {
      const client = await pool.connect();
      try {
        await seedDatabase(client, true);
      } finally {
        client.release();
      }
      return res.json({ message: 'Data dummy berhasil di-reset ke Cloud PostgreSQL!' });
    }
    memStores = SEED_STORES.map((s, idx) => ({ id: idx + 1, ...s }));
    memProducts = SEED_PRODUCTS.map((p, idx) => ({ id: idx + 1, ...p }));
    memOrders = SEED_ORDERS.map((o, idx) => ({ id: idx + 1, ...o, created_at: new Date().toISOString() }));
    res.json({ message: 'Data dummy memori berhasil di-reset!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// READ Gerai
app.get('/api/stores', async (req, res) => {
  try {
    if (dbConnected) {
      const result = await pool.query('SELECT * FROM stores ORDER BY id ASC');
      return res.json(result.rows);
    }
    res.json(memStores);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== CRUD PRODUK / MINUMAN ====================
app.get('/api/products', async (req, res) => {
  try {
    if (dbConnected) {
      const result = await pool.query('SELECT * FROM products ORDER BY id ASC');
      return res.json(result.rows);
    }
    res.json(memProducts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const { name, category, price, stock, description, emoji } = req.body;
    if (dbConnected) {
      const result = await pool.query(
        'INSERT INTO products (name, category, price, stock, description, emoji) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
        [name, category, parseInt(price, 10), parseInt(stock, 10), description || '', emoji || '🥤']
      );
      return res.status(201).json(result.rows[0]);
    }
    const newItem = {
      id: memProducts.length ? Math.max(...memProducts.map(p => p.id)) + 1 : 1,
      name,
      category,
      price: parseInt(price, 10),
      stock: parseInt(stock, 10),
      description: description || '',
      emoji: emoji || '🥤'
    };
    memProducts.push(newItem);
    res.status(201).json(newItem);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { name, category, price, stock, description, emoji } = req.body;
    if (dbConnected) {
      const result = await pool.query(
        'UPDATE products SET name=$1, category=$2, price=$3, stock=$4, description=$5, emoji=$6 WHERE id=$7 RETURNING *',
        [name, category, parseInt(price, 10), parseInt(stock, 10), description || '', emoji || '🥤', id]
      );
      return res.json(result.rows[0]);
    }
    const idx = memProducts.findIndex(p => p.id === id);
    if (idx !== -1) {
      memProducts[idx] = { ...memProducts[idx], name, category, price: parseInt(price, 10), stock: parseInt(stock, 10), description: description || '', emoji: emoji || '🥤' };
      return res.json(memProducts[idx]);
    }
    res.status(404).json({ error: 'Menu tidak ditemukan' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (dbConnected) {
      await pool.query('DELETE FROM products WHERE id=$1', [id]);
      return res.json({ message: 'Menu berhasil dihapus' });
    }
    memProducts = memProducts.filter(p => p.id !== id);
    res.json({ message: 'Menu berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==================== CRUD PESANAN / TRANSAKSI ====================
app.get('/api/orders', async (req, res) => {
  try {
    if (dbConnected) {
      const result = await pool.query('SELECT * FROM orders ORDER BY id DESC');
      return res.json(result.rows);
    }
    res.json([...memOrders].reverse());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/orders', async (req, res) => {
  try {
    const { customer_name, store_name, order_type, items_summary, total_price } = req.body;
    const orderCode = 'KK-' + Math.floor(1000 + Math.random() * 9000);
    if (dbConnected) {
      const result = await pool.query(
        `INSERT INTO orders (order_code, customer_name, store_name, order_type, items_summary, total_price, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'Sedang Disiapkan') RETURNING *`,
        [orderCode, customer_name, store_name, order_type, items_summary, parseInt(total_price, 10)]
      );
      return res.status(201).json(result.rows[0]);
    }
    const newOrder = {
      id: memOrders.length ? Math.max(...memOrders.map(o => o.id)) + 1 : 1,
      order_code: orderCode,
      customer_name,
      store_name,
      order_type,
      items_summary,
      total_price: parseInt(total_price, 10),
      status: 'Sedang Disiapkan',
      created_at: new Date().toISOString()
    };
    memOrders.push(newOrder);
    res.status(201).json(newOrder);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/orders/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = req.body;
    if (dbConnected) {
      const result = await pool.query(
        'UPDATE orders SET status=$1 WHERE id=$2 RETURNING *',
        [status, id]
      );
      return res.json(result.rows[0]);
    }
    const idx = memOrders.findIndex(o => o.id === id);
    if (idx !== -1) {
      memOrders[idx].status = status;
      return res.json(memOrders[idx]);
    }
    res.status(404).json({ error: 'Pesanan tidak ditemukan' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/orders/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (dbConnected) {
      await pool.query('DELETE FROM orders WHERE id=$1', [id]);
      return res.json({ message: 'Pesanan berhasil dihapus' });
    }
    memOrders = memOrders.filter(o => o.id !== id);
    res.json({ message: 'Pesanan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

initDatabase()
  .then(() => {
    app.listen(PORT, () => console.log(`Server KopiKlick berjalan di http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Gagal koneksi ke Cloud Database:', err.message);
    process.exit(1);
  });
