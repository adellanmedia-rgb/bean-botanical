const express = require('express');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'bean-botanical-secret-key-2024';

// Ensure directories exist
const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Database setup
const db = new Database('bean_botanical.db');

// Initialize database tables
db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT DEFAULT 'customer',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        origin TEXT,
        roast_level TEXT,
        price REAL NOT NULL,
        stock_quantity INTEGER DEFAULT 0,
        image_url TEXT,
        tasting_notes TEXT,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        customer_name TEXT,
        customer_email TEXT,
        customer_address TEXT,
        total_amount REAL NOT NULL,
        status TEXT DEFAULT 'pending',
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        product_name TEXT,
        quantity INTEGER NOT NULL,
        price_at_purchase REAL NOT NULL,
        FOREIGN KEY (order_id) REFERENCES orders(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_token TEXT UNIQUE NOT NULL,
        user_id INTEGER NOT NULL,
        expires_at DATETIME NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
    );
`);

// Seed default admin user if not exists
const adminExists = db.prepare('SELECT * FROM users WHERE role = ?').get('admin');
if (!adminExists) {
    const adminPassword = bcrypt.hashSync('admin123', 10);
    db.prepare('INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)').run('admin', 'admin@beanbotanical.com', adminPassword, 'admin');
    console.log('✓ Default admin created: admin@beanbotanical.com / admin123');
}

// Seed sample products if none exist
const productCount = db.prepare('SELECT COUNT(*) as count FROM products').get();
if (productCount.count === 0) {
    const sampleProducts = [
        {
            name: 'Yirgacheffe Grade 1',
            description: 'A bright, complex coffee with floral aromatics and citrus notes. The perfect expression of Ethiopian coffee character.',
            origin: 'Ethiopia',
            roast_level: 'light',
            price: 22.00,
            stock_quantity: 50,
            image_url: '/uploads/ethiopia.jpg',
            tasting_notes: 'Jasmine, Lemon, Bergamot'
        },
        {
            name: 'Supremo Huila',
            description: 'Balanced and sweet with caramel sweetness and notes of red apple. A classic Colombian profile with exceptional clarity.',
            origin: 'Colombia',
            roast_level: 'medium',
            price: 19.50,
            stock_quantity: 75,
            image_url: '/uploads/colombia.jpg',
            tasting_notes: 'Caramel, Red Apple, Chocolate'
        },
        {
            name: 'Sumatra Mandheling',
            description: 'Full-bodied and earthy with low acidity. Complex herbal notes and dark chocolate finish.',
            origin: 'Indonesia',
            roast_level: 'dark',
            price: 21.00,
            stock_quantity: 40,
            image_url: '/uploads/sumatra.jpg',
            tasting_notes: 'Earthy, Dark Chocolate, Spice'
        },
        {
            name: 'Kenya AA Top',
            description: 'Bold and juicy with intense berry fruitiness and wine-like acidity. A vibrant coffee.',
            origin: 'Kenya',
            roast_level: 'light',
            price: 24.00,
            stock_quantity: 30,
            image_url: '/uploads/kenya.jpg',
            tasting_notes: 'Blackberry, Wine, Citrus'
        },
        {
            name: 'Antigua Volcanic',
            description: 'Complex and spicy with cocoa undertones. Volcanic soil imparts unique mineral notes.',
            origin: 'Guatemala',
            roast_level: 'medium',
            price: 20.50,
            stock_quantity: 60,
            image_url: '/uploads/guatemala.jpg',
            tasting_notes: 'Cocoa, Spiced Apple, Honey'
        },
        {
            name: 'Midnight Reserve',
            description: 'Our boldest blend featuring deep, smoky flavors with hints of molasses.',
            origin: 'Blend',
            roast_level: 'dark',
            price: 18.00,
            stock_quantity: 100,
            image_url: '/uploads/blend.jpg',
            tasting_notes: 'Bold, Smoky, Molasses'
        }
    ];

    const insertProduct = db.prepare('INSERT INTO products (name, description, origin, roast_level, price, stock_quantity, image_url, tasting_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    
    sampleProducts.forEach(product => {
        insertProduct.run(product.name, product.description, product.origin, product.roast_level, product.price, product.stock_quantity, product.image_url, product.tasting_notes);
    });
    console.log('✓ Sample products seeded');
}

// Middleware
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// File upload configuration
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// Auth middleware
const authenticateToken = (req, res, next) => {
    const token = req.cookies.token || req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Authentication required' });

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const session = db.prepare('SELECT * FROM sessions WHERE session_token = ? AND expires_at > datetime("now")').get(token);
        if (!session) return res.status(401).json({ error: 'Session expired' });
        
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(403).json({ error: 'Invalid token' });
    }
};

const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    next();
};

// Auth Routes
app.post('/api/auth/register', async (req, res) => {
    const { username, email, password } = req.body;
    if (!username || !email || !password) return res.status(400).json({ error: 'All fields required' });

    try {
        const password_hash = await bcrypt.hash(password, 10);
        db.prepare('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)').run(username, email, password_hash);
        res.json({ message: 'Registration successful' });
    } catch (err) {
        res.status(400).json({ error: 'Username or email already exists' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    
    db.prepare('INSERT INTO sessions (session_token, user_id, expires_at) VALUES (?, ?, ?)').run(token, user.id, expiresAt);
    
    res.cookie('token', token, { httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000, sameSite: 'lax' });
    res.json({ user: { id: user.id, username: user.username, email: user.email, role: user.role } });
});

app.post('/api/auth/logout', (req, res) => {
    const token = req.cookies.token;
    if (token) db.prepare('DELETE FROM sessions WHERE session_token = ?').run(token);
    res.clearCookie('token');
    res.json({ message: 'Logged out' });
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
    res.json({ user: { id: req.user.id, username: req.user.username, email: req.user.email, role: req.user.role } });
});

// Public Product Routes
app.get('/api/products', (req, res) => {
    const { roast, search, active } = req.query;
    let query = 'SELECT * FROM products WHERE 1=1';
    const params = [];

    if (roast) {
        query += ' AND roast_level = ?';
        params.push(roast);
    }
    if (search) {
        query += ' AND (name LIKE ? OR origin LIKE ?)';
        params.push(`%${search}%`, `%${search}%`);
    }
    if (active !== 'false') {
        query += ' AND is_active = 1';
    }
    query += ' ORDER BY created_at DESC';

    const products = db.prepare(query).all(...params);
    res.json(products);
});

app.get('/api/products/:id', (req, res) => {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
});

// Admin Product Routes
app.post('/api/admin/products', authenticateToken, requireAdmin, upload.single('image'), (req, res) => {
    const { name, description, origin, roast_level, price, stock_quantity, tasting_notes } = req.body;
    const image_url = req.file ? '/uploads/' + req.file.filename : null;

    try {
        const result = db.prepare('INSERT INTO products (name, description, origin, roast_level, price, stock_quantity, image_url, tasting_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(name, description, origin, roast_level, price, stock_quantity, image_url, tasting_notes);
        res.json({ id: result.lastInsertRowid, message: 'Product created' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to create product' });
    }
});

app.put('/api/admin/products/:id', authenticateToken, requireAdmin, upload.single('image'), (req, res) => {
    const { name, description, origin, roast_level, price, stock_quantity, tasting_notes, is_active } = req.body;
    const image_url = req.file ? '/uploads/' + req.file.filename : req.body.existing_image;

    try {
        db.prepare('UPDATE products SET name=?, description=?, origin=?, roast_level=?, price=?, stock_quantity=?, image_url=?, tasting_notes=?, is_active=?, updated_at=CURRENT_TIMESTAMP WHERE id=?').run(name, description, origin, roast_level, price, stock_quantity, image_url, tasting_notes, is_active ? 1 : 0, req.params.id);
        res.json({ message: 'Product updated' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update product' });
    }
});

app.delete('/api/admin/products/:id', authenticateToken, requireAdmin, (req, res) => {
    db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
    res.json({ message: 'Product deleted' });
});

// Order Routes
app.post('/api/orders', (req, res) => {
    const { customer_name, customer_email, customer_address, items, notes } = req.body;
    const total_amount = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    try {
        const orderResult = db.prepare('INSERT INTO orders (customer_name, customer_email, customer_address, total_amount, notes) VALUES (?, ?, ?, ?, ?)').run(customer_name, customer_email, customer_address, total_amount, notes);
        const orderId = orderResult.lastInsertRowid;

        const insertItem = db.prepare('INSERT INTO order_items (order_id, product_id, product_name, quantity, price_at_purchase) VALUES (?, ?, ?, ?, ?)');
        items.forEach(item => {
            insertItem.run(orderId, item.id, item.name, item.quantity, item.price);
            db.prepare('UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?').run(item.quantity, item.id);
        });

        res.json({ id: orderId, message: 'Order placed successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to create order' });
    }
});

app.get('/api/orders', authenticateToken, (req, res) => {
    if (req.user.role === 'admin') {
        const orders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
        const orderItems = db.prepare('SELECT * FROM order_items').all();
        const itemsByOrder = {};
        orderItems.forEach(item => {
            if (!itemsByOrder[item.order_id]) itemsByOrder[item.order_id] = [];
            itemsByOrder[item.order_id].push(item);
        });
        orders.forEach(order => order.items = itemsByOrder[order.id] || []);
        res.json(orders);
    } else {
        const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
        res.json(orders);
    }
});

app.patch('/api/admin/orders/:id/status', authenticateToken, requireAdmin, (req, res) => {
    const { status } = req.body;
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, req.params.id);
    res.json({ message: 'Order status updated' });
});

// Dashboard Stats
app.get('/api/admin/stats', authenticateToken, requireAdmin, (req, res) => {
    const totalProducts = db.prepare('SELECT COUNT(*) as count FROM products WHERE is_active = 1').get().count;
    const totalOrders = db.prepare('SELECT COUNT(*) as count FROM orders').get().count;
    const pendingOrders = db.prepare('SELECT COUNT(*) as count FROM orders WHERE status = ?').get('pending').count;
    const totalRevenue = db.prepare('SELECT SUM(total_amount) as total FROM orders WHERE status != ?').get('cancelled').total || 0;
    const lowStock = db.prepare('SELECT COUNT(*) as count FROM products WHERE stock_quantity < 20 AND is_active = 1').get().count;

    res.json({ totalProducts, totalOrders, pendingOrders, totalRevenue, lowStock });
});

// Serve admin dashboard
app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Serve customer store
app.get('/store', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'store.html'));
});

// Serve main page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
    console.log(`\n☕ Bean & Botanical Server Running`);
    console.log(`   Store: http://localhost:${PORT}/`);
    console.log(`   Admin: http://localhost:${PORT}/admin`);
    console.log(`   Login: admin@beanbotanical.com / admin123\n`);
});
