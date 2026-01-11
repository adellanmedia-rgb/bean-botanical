# Bean & Botanical - Full Stack E-Commerce

A complete artisanal coffee roastery e-commerce solution built with Node.js, Express, SQLite, and vanilla JavaScript. Features a customer-facing store and a comprehensive admin dashboard.

## Features

### Customer Store
- Browse products with filter by roast level
- Add items to cart with localStorage persistence
- Checkout with customer information
- Order confirmation

### Admin Dashboard
- **Dashboard Overview**: View stats (products, orders, revenue)
- **Product Management**: Add, edit, delete products with image upload
- **Order Management**: View orders, update status, cancel orders
- **Authentication**: Secure admin login

### Technical Features
- RESTful API architecture
- JWT authentication with cookies
- SQLite database (file-based, no setup required)
- Responsive design with Bean & Botanical aesthetic
- Paper texture overlays and botanical SVG illustrations

## Quick Start

### 1. Navigate to the project directory
```bash
cd /workspace/bean-botanical-fullstack
```

### 2. Install dependencies (already done)
```bash
npm install
```

### 3. Start the server
```bash
npm start
# Or: node server.js
```

The server will start on **http://localhost:3000**

## Access Points

| URL | Description |
|-----|-------------|
| `http://localhost:3000/` | Landing page |
| `http://localhost:3000/store` | Customer store |
| `http://localhost:3000/admin` | Admin dashboard |

## Admin Credentials

- **Email**: admin@beanbotanical.com
- **Password**: admin123

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login (returns JWT cookie) |
| POST | `/api/auth/logout` | Logout |
| GET | `/api/auth/me` | Get current user |

### Products (Public)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/products` | List all products |
| GET | `/api/products?roast=light` | Filter by roast |
| GET | `/api/products/:id` | Get single product |

### Products (Admin)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/admin/products` | Create product (multipart form) |
| PUT | `/api/admin/products/:id` | Update product |
| DELETE | `/api/admin/products/:id` | Delete product |

### Orders
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/orders` | Create order |
| GET | `/api/orders` | List orders (admin: all, user: own) |
| PATCH | `/api/admin/orders/:id/status` | Update order status |

### Dashboard Stats
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/stats` | Get dashboard statistics |

## Project Structure

```
bean-botanical-fullstack/
├── server.js           # Express server with all routes
├── package.json        # Dependencies
├── bean_botanical.db   # SQLite database (created auto)
└── public/
    ├── index.html      # Landing page
    ├── store.html      # Customer store
    ├── admin.html      # Admin dashboard
    └── uploads/        # Product images (created auto)
```

## Database Schema

### Users
- id, username, email, password_hash, role ('admin'/'customer')

### Products
- id, name, description, origin, roast_level, price, stock_quantity, image_url, tasting_notes, is_active

### Orders
- id, user_id, customer_name, customer_email, customer_address, total_amount, status, notes

### OrderItems
- id, order_id, product_id, product_name, quantity, price_at_purchase

## Screenshots

### Landing Page
The beautiful landing page features a split-screen hero design with botanical illustrations and the brand's signature paper texture aesthetic.

### Customer Store
Browse coffees filtered by roast level with an interactive shopping cart drawer. Products display tasting notes, origin, and pricing.

### Admin Dashboard
Full management interface with:
- **Dashboard**: Stats cards showing products, orders, revenue
- **Products**: CRUD operations with image upload
- **Orders**: View details, update status, manage fulfillment

## Customization

### Colors
Edit the CSS variables in the HTML files:
```css
:root {
    --forest-green: #2C5530;   /* Primary brand color */
    --cream: #F4F1EA;          /* Background */
    --roasted-umber: #3E2723;  /* Text color */
    --terracotta: #C17C5F;     /* Accent */
}
```

### Add Products
1. Login to admin dashboard
2. Go to Products tab
3. Click "Add Product"
4. Fill in details and upload image
5. Product appears in store immediately

### Order Flow
1. Customer places order via store
2. Order appears in admin dashboard
3. Admin can mark as "completed" or "cancelled"
4. Stock automatically decrements on order creation

## Tech Stack

- **Backend**: Node.js + Express
- **Database**: SQLite with better-sqlite3
- **Auth**: JWT + bcrypt
- **File Upload**: Multer
- **Frontend**: Vanilla HTML/CSS/JS
- **Charts**: Chart.js (for flavor wheel)

## Troubleshooting

### Server won't start
Check if port 3000 is in use:
```bash
lsof -i :3000
kill <PID>
```

### Database issues
Delete the database file to reset:
```bash
rm bean_botanical.db
node server.js  # Will recreate with defaults
```

### Admin can't login
Ensure you're using the correct credentials:
- Email: admin@beanbotanical.com
- Password: admin123

## Production Deployment

For production, consider:
1. Set `NODE_ENV=production`
2. Use a reverse proxy (nginx)
3. Configure proper SSL/HTTPS
4. Set strong JWT_SECRET
5. Use cloud storage for images (S3, Cloudinary)
6. Consider migrating to PostgreSQL/MySQL

## License

MIT License - Feel free to use for your own coffee shop!
