# E-commerce demo database

A realistic Postgres database for demoing the Cursor + Postgres MCP server.

## What's in it

| Table | Rows (approx) | Description |
|---|---|---|
| customers | 500 | Users with signup dates spread over 18 months |
| products | 22 | Across 7 categories with price and cost |
| categories | 7 | Electronics, Clothing, Home, Sports, Books, Beauty, Toys |
| orders | ~3,000 | Realistic status mix: delivered, cancelled, refunded |
| order_items | ~9,000 | 1–4 items per order |
| reviews | ~2,000 | Only from delivered orders, biased positive |

## Setup

### 1. Create the database

```bash
createdb ecommerce_demo
```

### 2. Run the schema

```bash
psql ecommerce_demo < schema.sql
```

### 3. Install dependencies and seed

```bash
npm install pg @faker-js/faker
DATABASE_URL=postgresql://your_user:your_password@localhost:5432/ecommerce_demo node seed.js
```

### 4. Create a read-only user (for MCP)

```sql
CREATE USER mcp_readonly WITH PASSWORD 'choose_a_password';
GRANT CONNECT ON DATABASE ecommerce_demo TO mcp_readonly;
GRANT USAGE ON SCHEMA public TO mcp_readonly;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO mcp_readonly;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO mcp_readonly;
```

### 5. Add to .cursor/mcp.json

```json
{
  "mcpServers": {
    "postgres": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-postgres"],
      "env": {
        "DATABASE_URL": "postgresql://mcp_readonly:choose_a_password@localhost:5432/ecommerce_demo"
      }
    }
  }
}
```

## Demo prompts (in order)

These are designed to escalate in impressiveness:

**Orientation**
> What tables are in this database and what does each one store?

**Simple aggregate**
> How many customers signed up each month for the last 6 months?

**Business metric**
> What are the top 5 products by total revenue? Show name, units sold, and revenue.

**Trend analysis**
> Show me week-over-week revenue for the last 8 weeks.

**Problem detection**
> Which products have an average rating below 3? How many reviews do they have?

**Margin insight**
> What's the gross margin percentage for each product category?

**Churn signal**
> How many customers placed exactly one order and never came back?

**Operational**
> What percentage of orders in the last 90 days were cancelled or refunded?
