# Shopify CLI

A command-line tool for interacting with your Shopify store via the GraphQL Admin API. Manage products, customers, orders, collections, analytics, and more — directly from your terminal.

## Setup

### 1. Create a Shopify Access Token

Create a custom app in your Shopify store:

1. From your Shopify admin, go to **Settings** > **Apps and sales channels**
2. Click **Develop apps** (enable developer preview if needed)
3. Click **Create an app** and give it a name
4. Click **Configure Admin API scopes** and select:
   - `read_products`, `write_products`
   - `read_customers`, `write_customers`
   - `read_orders`, `write_orders`
5. Click **Save**, then **Install app**
6. Copy the **Admin API access token**

More details: [Shopify custom app docs](https://help.shopify.com/en/manual/apps/app-types/custom-apps)

### 2. Configure credentials

Create a `.env` file in the project root:

```
SHOPIFY_ACCESS_TOKEN=your_access_token
MYSHOPIFY_DOMAIN=your-store.myshopify.com
```

Or set them as environment variables.

### 3. Install and build

```bash
npm install
npm run build
```

### 4. Link globally (optional)

```bash
npm link
```

## Usage

```
shopify-cli list                         List all available tools
shopify-cli schema <tool-name>           Show input fields for a tool
shopify-cli <tool-name> '<json-input>'   Run a tool with JSON input
shopify-cli <tool-name> '{}'             Run a tool with no input
```

## Examples

```bash
# List all available tools
shopify-cli list

# Show input schema for a tool
shopify-cli schema get-orders

# Get products
shopify-cli get-products '{}'
shopify-cli get-products '{"searchTitle": "leather", "limit": 50}'

# Get orders with sorting
shopify-cli get-orders '{"first": 10, "sortKey": "CREATED_AT", "reverse": true}'

# Get a specific order
shopify-cli get-order '{"orderId": "gid://shopify/Order/123456"}'

# Update a product
shopify-cli update-product '{"productId": "gid://shopify/Product/123", "status": "draft"}'

# Bulk update prices with a discount
shopify-cli bulk-update-prices '{"collectionIds": ["gid://shopify/Collection/456"], "discountPercentage": 20}'

# Fetch sales analytics
shopify-cli fetch-sales-analytics '{"startDate": "2026-01-01", "endDate": "2026-03-01"}'

# Tag a customer
shopify-cli tag-customer '{"customerId": "gid://shopify/Customer/789", "tags": ["vip", "wholesale"]}'
```

## Available Tools

### Products
| Tool | Description |
|------|-------------|
| `get-products` | Get all products or search by title |
| `get-products-id-by-collection` | Get product IDs from a collection |
| `get-products-by-ids` | Get full product details by IDs |
| `get-variants-by-ids` | Get full variant details by IDs |
| `update-product` | Update product title, description, status, tags, etc. |

### Pricing
| Tool | Description |
|------|-------------|
| `update-variant-price` | Set sale price and compare-at price for a variant |
| `remove-compare-at-prices` | Remove compare-at prices from product variants |
| `bulk-update-prices` | Apply sale pricing to multiple products/collections/variants |
| `create-discount` | Create a basic discount code |

### Customers
| Tool | Description |
|------|-------------|
| `get-customers` | Get customers with pagination |
| `tag-customer` | Add tags to a customer |

### Orders
| Tool | Description |
|------|-------------|
| `get-orders` | Get orders with filtering and sorting |
| `get-order` | Get full order details by ID |

### Collections
| Tool | Description |
|------|-------------|
| `get-collections` | Get all collections |
| `update-collection` | Update collection title, description, sort order |

### Shop
| Tool | Description |
|------|-------------|
| `get-shop` | Get basic shop details |
| `get-shop-details` | Get extended shop details including shipping countries |

### Metafields
| Tool | Description |
|------|-------------|
| `get-product-metafields` | Retrieve and filter product metafields |
| `create-product-metafield` | Create a metafield for a product |
| `update-product-metafield` | Update an existing metafield |
| `delete-product-metafield` | Delete a metafield from a product |
| `set-product-countdown` | Set a countdown timer metafield on a product |
| `get-product-countdown` | Get the countdown timer for a product |

### Inventory
| Tool | Description |
|------|-------------|
| `check-inventory-status` | Check inventory status for all variants of a product |
| `setup-made-to-order-inventory` | Configure continue-selling policy for a product |

### Analytics
| Tool | Description |
|------|-------------|
| `fetch-sales-analytics` | Fetch sales analytics data for a date range |
| `get-order-analytics` | Get order analytics data |
| `get-customer-analytics` | Get customer analytics data |
| `get-product-performance` | Get product performance metrics |
| `get-conversion-analytics` | Get conversion analytics data |
| `get-product-conversion` | Get product conversion metrics |
| `get-funnel-analytics` | Get sales funnel analytics |

### Blog & Articles
| Tool | Description |
|------|-------------|
| `get-blogs` | Get all blogs in the store |
| `get-articles` | Get articles from a blog |
| `get-article` | Get a specific article by ID |
| `create-article` | Create a new blog article |
| `update-article` | Update an existing blog article |
| `delete-article` | Delete a blog article |

## Development

```bash
# Install dependencies
npm install

# Build
npm run build

# Run tests
npm test
```

## Dependencies

- `graphql-request` — GraphQL client for Shopify Admin API
- `zod` — Runtime type validation
- `dotenv` — Environment variable loading
- `@anthropic-ai/sdk` — Claude AI integration

## License

MIT
