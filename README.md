# Shopify CLI

A command-line tool for interacting with your Shopify store via the Admin API.

## Setup

### 1. Get a Shopify access token

1. Go to your Shopify admin → **Settings** → **Apps and sales channels**
2. Click **Develop apps** → **Create an app**
3. Under **Admin API scopes**, enable read/write for products, customers, orders, etc.
4. Click **Install app** and copy the **Admin API access token**

### 2. Configure credentials

Create a `.env` file in the project root:

```
SHOPIFY_ACCESS_TOKEN=your_access_token
MYSHOPIFY_DOMAIN=your-store.myshopify.com
```

### 3. Install and build

```bash
npm install
npm run build
```

## Running

**From the project directory:**

```bash
node build/index.js list
node build/index.js get-products '{}'
```

**Or install globally with `npm link`:**

```bash
npm link
shopify-cli list
```

> The `.env` file is loaded from the current working directory, so run from the project root or export the vars in your shell.

## Usage

```
shopify-cli list                         List all available tools
shopify-cli schema <tool-name>           Show input fields for a tool
shopify-cli <tool-name> '<json>'         Run a tool with inline JSON input
shopify-cli <tool-name> < payload.json   Run a tool with JSON piped from a file
shopify-cli <tool-name>                  Run a tool with no input
```

For payloads containing HTML or long strings, use stdin to avoid shell escaping issues:

```bash
echo '{"articleId": "gid://shopify/Article/123", "body": "<p>Hello</p>"}' | shopify-cli update-article
shopify-cli update-article < payload.json
```

## Examples

```bash
shopify-cli get-products '{"searchTitle": "leather", "limit": 50}'
shopify-cli get-orders '{"first": 10, "sortKey": "CREATED_AT", "reverse": true}'
shopify-cli get-order '{"orderId": "gid://shopify/Order/123456"}'
shopify-cli update-product '{"productId": "gid://shopify/Product/123", "status": "draft"}'
shopify-cli bulk-update-prices '{"collectionIds": ["gid://shopify/Collection/456"], "discountPercentage": 20}'
shopify-cli fetch-sales-analytics '{"startDate": "2026-01-01", "endDate": "2026-03-01"}'
shopify-cli tag-customer '{"customerId": "gid://shopify/Customer/789", "tags": ["vip"]}'
```

## Available Tools

| Tool | Description |
|------|-------------|
| `get-products` | Get all products or search by title |
| `get-products-id-by-collection` | Get product IDs from a collection |
| `get-products-by-ids` | Get full product details by IDs |
| `get-variants-by-ids` | Get full variant details by IDs |
| `update-product` | Update product title, description, status, tags, SEO metadata, etc. |
| `get-orders` | Get orders with filtering and sorting |
| `get-order` | Get full order details by ID |
| `get-customers` | Get customers with pagination |
| `tag-customer` | Add tags to a customer |
| `get-collections` | Get all collections |
| `update-collection` | Update collection title, description, sort order, SEO metadata |
| `get-shop` | Get basic shop details |
| `get-shop-details` | Get extended shop details |
| `update-variant-price` | Set price and compare-at price for a variant |
| `remove-compare-at-prices` | Remove compare-at prices from product variants |
| `bulk-update-prices` | Apply pricing to multiple products/collections/variants |
| `create-discount` | Create a basic discount code |
| `check-inventory-status` | Check inventory status for all variants of a product |
| `setup-made-to-order-inventory` | Set continue-selling policy for a product |
| `get-product-metafields` | Retrieve and filter product metafields |
| `create-product-metafield` | Create a metafield for a product |
| `update-product-metafield` | Update an existing metafield |
| `delete-product-metafield` | Delete a metafield from a product |
| `set-product-countdown` | Set a countdown timer metafield on a product |
| `get-product-countdown` | Get the countdown timer for a product |
| `fetch-sales-analytics` | Fetch sales analytics for a date range |
| `get-order-analytics` | Get order analytics data |
| `get-customer-analytics` | Get customer analytics data |
| `get-product-performance` | Get product performance metrics |
| `get-conversion-analytics` | Get conversion analytics data |
| `get-product-conversion` | Get product conversion metrics |
| `get-funnel-analytics` | Get sales funnel analytics |
| `get-blogs` | Get all blogs in the store |
| `get-articles` | Get articles from a blog |
| `get-article` | Get a specific article by ID |
| `create-article` | Create a new blog article with optional SEO metadata |
| `update-article` | Update an existing blog article body, tags, or SEO metadata |
| `delete-article` | Delete a blog article |
