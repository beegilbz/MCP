-- E-commerce demo schema for Postgres MCP demo

CREATE TABLE customers (
  id          SERIAL PRIMARY KEY,
  email       TEXT NOT NULL UNIQUE,
  first_name  TEXT NOT NULL,
  last_name   TEXT NOT NULL,
  city        TEXT,
  country     TEXT DEFAULT 'US',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE categories (
  id    SERIAL PRIMARY KEY,
  name  TEXT NOT NULL
);

CREATE TABLE products (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  category_id   INT REFERENCES categories(id),
  price         NUMERIC(10,2) NOT NULL,
  cost          NUMERIC(10,2) NOT NULL,
  stock         INT DEFAULT 0,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE orders (
  id            SERIAL PRIMARY KEY,
  customer_id   INT REFERENCES customers(id),
  status        TEXT CHECK (status IN ('pending','processing','shipped','delivered','cancelled','refunded')),
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  shipped_at    TIMESTAMPTZ,
  delivered_at  TIMESTAMPTZ
);

CREATE TABLE order_items (
  id          SERIAL PRIMARY KEY,
  order_id    INT REFERENCES orders(id),
  product_id  INT REFERENCES products(id),
  quantity    INT NOT NULL,
  unit_price  NUMERIC(10,2) NOT NULL
);

CREATE TABLE reviews (
  id          SERIAL PRIMARY KEY,
  product_id  INT REFERENCES products(id),
  customer_id INT REFERENCES customers(id),
  rating      INT CHECK (rating BETWEEN 1 AND 5),
  created_at  TIMESTAMPTZ DEFAULT NOW()
);
