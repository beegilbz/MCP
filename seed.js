// seed.js — E-commerce demo database seeder
// Usage: node seed.js
// Requires: npm install pg @faker-js/faker

const { Client } = require('pg');
const { faker } = require('@faker-js/faker');

const DB_URL = process.env.DATABASE_URL || 'postgresql://mcp_readonly:your_password@localhost:5432/ecommerce_demo';

const CATEGORIES = ['Electronics', 'Clothing', 'Home & Garden', 'Sports', 'Books', 'Beauty', 'Toys'];

const PRODUCTS_PER_CATEGORY = [
  // [name, price, cost]
  ['Wireless Headphones', 89.99, 32.00],
  ['Mechanical Keyboard', 129.99, 48.00],
  ['USB-C Hub', 49.99, 14.00],
  ['Laptop Stand', 39.99, 11.00],
  ['Webcam HD 1080p', 79.99, 27.00],
  ['Running Shoes', 119.99, 42.00],
  ['Yoga Mat', 34.99, 9.00],
  ['Resistance Bands', 24.99, 6.00],
  ['Water Bottle', 29.99, 7.00],
  ['Backpack', 69.99, 22.00],
  ['Coffee Maker', 59.99, 19.00],
  ['Air Purifier', 149.99, 54.00],
  ['Desk Lamp', 44.99, 13.00],
  ['Throw Pillow Set', 39.99, 10.00],
  ['Scented Candles', 22.99, 5.00],
  ['JavaScript: The Good Parts', 29.99, 8.00],
  ['Atomic Habits', 19.99, 5.00],
  ['The Design of Everyday Things', 24.99, 7.00],
  ['Face Moisturizer SPF30', 32.99, 9.00],
  ['Vitamin C Serum', 27.99, 7.00],
  ['LEGO City Set', 54.99, 18.00],
  ['Puzzle 1000 pieces', 19.99, 5.00],
];

function randomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

function weightedStatus() {
  const r = Math.random();
  if (r < 0.05) return 'pending';
  if (r < 0.10) return 'processing';
  if (r < 0.20) return 'shipped';
  if (r < 0.75) return 'delivered';
  if (r < 0.88) return 'cancelled';
  return 'refunded';
}

async function seed() {
  const client = new Client({ connectionString: DB_URL });
  await client.connect();
  console.log('Connected to database');

  // Clear existing data
  await client.query(`
    TRUNCATE reviews, order_items, orders, products, categories, customers RESTART IDENTITY CASCADE
  `);
  console.log('Cleared existing data');

  // Seed categories
  const categoryIds = [];
  for (const name of CATEGORIES) {
    const res = await client.query(
      'INSERT INTO categories (name) VALUES ($1) RETURNING id', [name]
    );
    categoryIds.push(res.rows[0].id);
  }
  console.log(`Inserted ${CATEGORIES.length} categories`);

  // Seed products
  const productIds = [];
  for (let i = 0; i < PRODUCTS_PER_CATEGORY.length; i++) {
    const [name, price, cost] = PRODUCTS_PER_CATEGORY[i];
    const categoryId = categoryIds[i % categoryIds.length];
    const stock = Math.floor(Math.random() * 200) + 10;
    const res = await client.query(
      'INSERT INTO products (name, category_id, price, cost, stock) VALUES ($1,$2,$3,$4,$5) RETURNING id',
      [name, categoryId, price, cost, stock]
    );
    productIds.push(res.rows[0].id);
  }
  console.log(`Inserted ${PRODUCTS_PER_CATEGORY.length} products`);

  // Seed customers — 500 total, spread over last 18 months
  const customerIds = [];
  const now = new Date();
  const eighteenMonthsAgo = new Date(now);
  eighteenMonthsAgo.setMonth(eighteenMonthsAgo.getMonth() - 18);

  for (let i = 0; i < 500; i++) {
    const createdAt = randomDate(eighteenMonthsAgo, now);
    const res = await client.query(
      `INSERT INTO customers (email, first_name, last_name, city, country, created_at)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [
        faker.internet.email().toLowerCase(),
        faker.person.firstName(),
        faker.person.lastName(),
        faker.location.city(),
        faker.helpers.arrayElement(['US', 'US', 'US', 'CA', 'GB', 'AU']),
        createdAt,
      ]
    );
    customerIds.push({ id: res.rows[0].id, createdAt });
  }
  console.log('Inserted 500 customers');

  // Seed orders — ~3000 orders, with realistic patterns
  // Newer customers have fewer orders; some customers are high-value repeat buyers
  let orderCount = 0;
  const orderData = [];

  for (const { id: customerId, createdAt: customerCreated } of customerIds) {
    // High-value customers (10%) get more orders
    const isHighValue = Math.random() < 0.10;
    const numOrders = isHighValue
      ? Math.floor(Math.random() * 12) + 4
      : Math.floor(Math.random() * 4);

    for (let o = 0; o < numOrders; o++) {
      const orderDate = randomDate(customerCreated, now);
      const status = weightedStatus();

      let shippedAt = null;
      let deliveredAt = null;
      if (['shipped', 'delivered'].includes(status)) {
        shippedAt = new Date(orderDate.getTime() + (1 + Math.random() * 3) * 86400000);
      }
      if (status === 'delivered') {
        deliveredAt = new Date(shippedAt.getTime() + (2 + Math.random() * 5) * 86400000);
      }

      const res = await client.query(
        `INSERT INTO orders (customer_id, status, created_at, shipped_at, delivered_at)
         VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [customerId, status, orderDate, shippedAt, deliveredAt]
      );
      orderData.push({ orderId: res.rows[0].id, status });
      orderCount++;
    }
  }
  console.log(`Inserted ${orderCount} orders`);

  // Seed order items — 1–4 items per order
  for (const { orderId, status } of orderData) {
    const numItems = Math.floor(Math.random() * 4) + 1;
    const usedProducts = new Set();
    for (let i = 0; i < numItems; i++) {
      let productId;
      do {
        productId = productIds[Math.floor(Math.random() * productIds.length)];
      } while (usedProducts.has(productId));
      usedProducts.add(productId);

      const productRes = await client.query('SELECT price FROM products WHERE id=$1', [productId]);
      const unitPrice = parseFloat(productRes.rows[0].price);
      const quantity = Math.floor(Math.random() * 3) + 1;

      await client.query(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES ($1,$2,$3,$4)',
        [orderId, productId, quantity, unitPrice]
      );
    }
  }
  console.log('Inserted order items');

  // Seed reviews — only for delivered orders, ~40% leave a review
  let reviewCount = 0;
  const deliveredOrders = await client.query(`
    SELECT o.id AS order_id, o.customer_id, oi.product_id
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    WHERE o.status = 'delivered'
  `);

  for (const row of deliveredOrders.rows) {
    if (Math.random() < 0.40) {
      // Bias toward positive reviews
      const rating = Math.random() < 0.65 ? 5
        : Math.random() < 0.80 ? 4
        : Math.random() < 0.90 ? 3
        : Math.random() < 0.95 ? 2 : 1;
      try {
        await client.query(
          'INSERT INTO reviews (product_id, customer_id, rating) VALUES ($1,$2,$3)',
          [row.product_id, row.customer_id, rating]
        );
        reviewCount++;
      } catch (_) {}
    }
  }
  console.log(`Inserted ${reviewCount} reviews`);

  await client.end();
  console.log('\nDone! Your demo database is ready.');
  console.log('Try: "What tables are in this database and what does each store?"');
}

seed().catch(err => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
