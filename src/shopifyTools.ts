import { z } from "zod";
import { ShopifyClient } from "./ShopifyClient/ShopifyClient.js";
import { CreateBasicDiscountCodeInput } from "./ShopifyClient/ShopifyClientPort.js";

export interface ShopifyTool {
  name: string;
  description: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  run: (input: Record<string, unknown>) => Promise<string>;
}

export function createShopifyTools(token: string, domain: string): ShopifyTool[] {
  const client = new ShopifyClient();

  return [
    {
      name: "get-products",
      description: "Get all products or search by title (lightweight: id, handle, title)",
      inputSchema: z.object({
        searchTitle: z.string().optional().describe("Search title filter"),
        limit: z.number().optional().default(250).describe("Max products (max 250)"),
        after: z.string().optional().describe("Pagination cursor"),
      }),
      run: async ({ searchTitle, limit, after }: { searchTitle?: string; limit?: number; after?: string }) => {
        const response = await client.loadProducts(token, domain, searchTitle ?? null, limit, after);
        const lines = (response as any).productIds.map((p: any) => `ID: ${p.id} | Handle: ${p.handle} | Title: ${p.title}`).join("\n");
        const pagination = (response as any).next ? `\nNext cursor: ${(response as any).next}` : "\nNo more pages.";
        return `Products (${(response as any).productIds.length}):\n${lines}${pagination}`;
      },
    },
    {
      name: "get-products-id-by-collection",
      description: "Get product IDs (id, handle, title) from a collection",
      inputSchema: z.object({
        collectionId: z.string().describe("Collection ID"),
        limit: z.number().optional().default(250),
        after: z.string().optional(),
      }),
      run: async ({ collectionId, limit, after }: { collectionId: string; limit?: number; after?: string }) => {
        const response = await client.loadProductIdsByCollectionId(token, domain, collectionId, limit, after);
        const lines = (response as any).productIds.map((p: any) => `ID: ${p.id} | Handle: ${p.handle} | Title: ${p.title}`).join("\n");
        const pagination = (response as any).next ? `\nNext cursor: ${(response as any).next}` : "\nNo more pages.";
        return `Products in collection (${(response as any).productIds.length}):\n${lines}${pagination}`;
      },
    },
    {
      name: "get-products-by-ids",
      description: "Get full product details by IDs",
      inputSchema: z.object({
        productIds: z.array(z.string()).describe("Array of product IDs"),
      }),
      run: async ({ productIds }: { productIds: string[] }) => {
        const result = await client.loadProductsByIds(token, domain, productIds);
        return JSON.stringify((result as any).products, null, 2);
      },
    },
    {
      name: "get-variants-by-ids",
      description: "Get full variant details by IDs",
      inputSchema: z.object({
        variantIds: z.array(z.string()).describe("Array of variant IDs"),
      }),
      run: async ({ variantIds }: { variantIds: string[] }) => {
        const result = await client.loadVariantsByIds(token, domain, variantIds);
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "update-product",
      description: "Update an existing product",
      inputSchema: z.object({
        productId: z.string(),
        title: z.string().optional(),
        description: z.string().optional(),
        handle: z.string().optional(),
        status: z.enum(["active", "archived", "draft"]).optional(),
        tags: z.array(z.string()).optional(),
        vendor: z.string().optional(),
        productType: z.string().optional(),
      }),
      run: async ({ productId, title, description, handle, status, tags, vendor, productType }: {
        productId: string; title?: string; description?: string; handle?: string;
        status?: string; tags?: string[]; vendor?: string; productType?: string;
      }) => {
        const input: Record<string, unknown> = {
          id: productId,
          ...(title && { title }),
          ...(description && { description }),
          ...(handle && { handle }),
          ...(status && { status }),
          ...(tags && { tags }),
          ...(vendor && { vendor }),
          ...(productType && { productType }),
        };
        const updated = await client.updateProduct(token, domain, input as any);
        return `Updated: ID=${(updated as any).id} Title=${(updated as any).title} Handle=${(updated as any).handle} Status=${(updated as any).status}`;
      },
    },
    {
      name: "get-customers",
      description: "Get Shopify customers with pagination",
      inputSchema: z.object({
        limit: z.number().optional(),
        next: z.string().optional(),
      }),
      run: async ({ limit, next }: { limit?: number; next?: string }) => {
        const result = await client.loadCustomers(token, domain, limit, next);
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "tag-customer",
      description: "Add tags to a customer",
      inputSchema: z.object({
        customerId: z.string(),
        tags: z.array(z.string()),
      }),
      run: async ({ customerId, tags }: { customerId: string; tags: string[] }) => {
        const success = await client.tagCustomer(token, domain, tags, customerId);
        return success ? "Successfully tagged customer" : "Failed to tag customer";
      },
    },
    {
      name: "get-orders",
      description: "Get Shopify orders with filtering and sorting",
      inputSchema: z.object({
        first: z.number().optional().default(50),
        after: z.string().optional(),
        query: z.string().optional().describe("Filter query"),
        sortKey: z.enum(["PROCESSED_AT", "TOTAL_PRICE", "ID", "CREATED_AT", "UPDATED_AT", "ORDER_NUMBER"]).optional(),
        reverse: z.boolean().optional(),
      }),
      run: async ({ first, after, query, sortKey, reverse }: {
        first?: number; after?: string; query?: string; sortKey?: string; reverse?: boolean;
      }) => {
        const result = await client.loadOrders(token, domain, { first, after, query, sortKey, reverse } as any);
        const lines = (result as any).orders.map((o: any) =>
          `ID: ${o.id} | ${o.name} | ${o.createdAt} | ${o.displayFinancialStatus || "N/A"} | ${o.totalPriceSet?.shopMoney?.amount || "0"} ${o.totalPriceSet?.shopMoney?.currencyCode || ""}`
        ).join("\n");
        const pagination = (result as any).pageInfo.hasNextPage
          ? `\nNext cursor: ${(result as any).pageInfo.endCursor}`
          : "\nNo more pages.";
        return `Orders (${(result as any).orders.length}):\n${lines}${pagination}`;
      },
    },
    {
      name: "get-order",
      description: "Get full order details by ID",
      inputSchema: z.object({
        orderId: z.string(),
      }),
      run: async ({ orderId }: { orderId: string }) => {
        const order = await client.loadOrder(token, domain, { orderId });
        return JSON.stringify(order, null, 2);
      },
    },
    {
      name: "create-discount",
      description: "Create a basic discount code",
      inputSchema: z.object({
        title: z.string(),
        code: z.string(),
        valueType: z.enum(["percentage", "fixed_amount"]),
        value: z.number(),
        startsAt: z.string(),
        endsAt: z.string().optional(),
        appliesOncePerCustomer: z.boolean(),
      }),
      run: async ({ title, code, valueType, value, startsAt, endsAt, appliesOncePerCustomer }: {
        title: string; code: string; valueType: "percentage" | "fixed_amount";
        value: number; startsAt: string; endsAt?: string; appliesOncePerCustomer: boolean;
      }) => {
        const input: CreateBasicDiscountCodeInput = {
          title, code, valueType, value, startsAt, endsAt,
          includeCollectionIds: [], excludeCollectionIds: [],
          appliesOncePerCustomer,
          combinesWith: { productDiscounts: true, orderDiscounts: true, shippingDiscounts: true },
        };
        const result = await client.createBasicDiscountCode(token, domain, input);
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "update-variant-price",
      description: "Set sale price and compare-at price for a product variant",
      inputSchema: z.object({
        variantId: z.string(),
        price: z.string().optional(),
        compareAtPrice: z.string().optional(),
      }),
      run: async ({ variantId, price, compareAtPrice }: { variantId: string; price?: string; compareAtPrice?: string }) => {
        const input = {
          variantId: variantId.startsWith("gid://") ? variantId : `gid://shopify/ProductVariant/${variantId}`,
          price, compareAtPrice,
        };
        const result = await client.updateVariantPrice(token, domain, input as any);
        return `Updated ${(result as any).updatedVariants} variant(s)${(result as any).errors.length ? `. Errors: ${(result as any).errors.join(", ")}` : ""}`;
      },
    },
    {
      name: "remove-compare-at-prices",
      description: "Remove compare-at prices from all variants of specified products",
      inputSchema: z.object({
        productIds: z.array(z.string()),
      }),
      run: async ({ productIds }: { productIds: string[] }) => {
        const formattedIds = productIds.map(id => id.startsWith("gid://") ? id : `gid://shopify/Product/${id}`);
        const input = { productIds: formattedIds, compareAtPrice: null };
        const result = await client.bulkUpdatePrices(token, domain, input as any);
        return `Updated ${(result as any).updatedVariants} variants${(result as any).errors.length ? `. Errors: ${(result as any).errors.length}` : ""}`;
      },
    },
    {
      name: "bulk-update-prices",
      description: "Apply sale pricing to multiple products/collections/variants",
      inputSchema: z.object({
        productIds: z.array(z.string()).optional(),
        collectionIds: z.array(z.string()).optional(),
        variantIds: z.array(z.string()).optional(),
        price: z.string().optional(),
        compareAtPrice: z.string().optional(),
        discountPercentage: z.number().optional().describe("Percentage discount (e.g., 25 for 25% off)"),
      }),
      run: async ({ productIds, collectionIds, variantIds, price, compareAtPrice, discountPercentage }: {
        productIds?: string[]; collectionIds?: string[]; variantIds?: string[];
        price?: string; compareAtPrice?: string; discountPercentage?: number;
      }) => {
        const fmtIds = (ids: string[] | undefined, type: string) =>
          ids?.map(id => id.startsWith("gid://") ? id : `gid://shopify/${type}/${id}`);
        const input = {
          productIds: fmtIds(productIds, "Product"),
          collectionIds: fmtIds(collectionIds, "Collection"),
          variantIds: fmtIds(variantIds, "ProductVariant"),
          price, compareAtPrice, discountPercentage,
        };
        const result = await client.bulkUpdatePrices(token, domain, input as any);
        return `Updated ${(result as any).updatedVariants} variants${(result as any).errors.length ? `. Errors: ${(result as any).errors.length}` : ""}`;
      },
    },
    {
      name: "get-collections",
      description: "Get all collections",
      inputSchema: z.object({
        limit: z.number().optional().default(10),
        name: z.string().optional(),
      }),
      run: async ({ limit, name }: { limit?: number; name?: string }) => {
        const result = await client.loadCollections(token, domain, { limit, name });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "update-collection",
      description: "Update an existing collection",
      inputSchema: z.object({
        collectionId: z.string(),
        title: z.string().optional(),
        description: z.string().optional(),
        handle: z.string().optional(),
        sortOrder: z.enum(["alpha-asc", "alpha-desc", "best-selling", "created", "created-desc", "manual", "price-asc", "price-desc"]).optional(),
      }),
      run: async ({ collectionId, title, description, handle, sortOrder }: {
        collectionId: string; title?: string; description?: string; handle?: string; sortOrder?: string;
      }) => {
        const input: Record<string, unknown> = {
          id: collectionId,
          ...(title && { title }),
          ...(description !== undefined && { description }),
          ...(handle && { handle }),
          ...(sortOrder && { sort_order: sortOrder }),
        };
        const result = await client.updateCollection(token, domain, input as any);
        return `Updated collection: ID=${(result as any).id} Title=${(result as any).title} Handle=${(result as any).handle}`;
      },
    },
    {
      name: "get-shop",
      description: "Get basic shop details",
      inputSchema: z.object({}),
      run: async () => {
        const result = await client.loadShop(token, domain);
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-shop-details",
      description: "Get extended shop details including shipping countries",
      inputSchema: z.object({}),
      run: async () => {
        const result = await client.loadShopDetail(token, domain);
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-product-metafields",
      description: "Retrieve and filter product metafields",
      inputSchema: z.object({
        productId: z.string(),
        namespace: z.string().optional(),
        key: z.string().optional(),
        limit: z.number().optional().default(50),
      }),
      run: async ({ productId, namespace, key, limit }: { productId: string; namespace?: string; key?: string; limit?: number }) => {
        const product = await client.loadProductById(token, domain, productId);
        if (!product) return "Product not found";
        let metafields: any[] = (product as any).metafields?.edges?.map((e: any) => e.node) || [];
        if (namespace) metafields = metafields.filter((m: any) => m.namespace === namespace);
        if (key) metafields = metafields.filter((m: any) => m.key === key);
        return JSON.stringify({ product: (product as any).title, metafields: metafields.slice(0, limit) }, null, 2);
      },
    },
    {
      name: "create-product-metafield",
      description: "Create a metafield for a product",
      inputSchema: z.object({
        productId: z.string(),
        namespace: z.string(),
        key: z.string(),
        value: z.string(),
        type: z.string().optional().default("single_line_text_field"),
      }),
      run: async ({ productId, namespace, key, value, type }: {
        productId: string; namespace: string; key: string; value: string; type?: string;
      }) => {
        const input = { id: productId, metafields: [{ namespace, key, value, type }] };
        const updated = await client.updateProduct(token, domain, input as any);
        return `Metafield created on product ${(updated as any).id}: ${namespace}.${key} = ${value}`;
      },
    },
    {
      name: "update-product-metafield",
      description: "Update an existing metafield for a product",
      inputSchema: z.object({
        productId: z.string(),
        namespace: z.string(),
        key: z.string(),
        value: z.string(),
      }),
      run: async ({ productId, namespace, key, value }: {
        productId: string; namespace: string; key: string; value: string;
      }) => {
        const input = { id: productId, metafields: [{ namespace, key, value }] };
        const updated = await client.updateProduct(token, domain, input as any);
        return `Metafield updated on product ${(updated as any).id}: ${namespace}.${key} = ${value}`;
      },
    },
    {
      name: "delete-product-metafield",
      description: "Delete a specific metafield from a product",
      inputSchema: z.object({
        productId: z.string(),
        namespace: z.string(),
        key: z.string(),
      }),
      run: async ({ productId, namespace, key }: { productId: string; namespace: string; key: string }) => {
        await client.deleteMetafield(token, domain, productId, namespace, key);
        return `Deleted metafield ${namespace}.${key} from product ${productId}`;
      },
    },
    {
      name: "set-product-countdown",
      description: "Create countdown timer for a product sale (sets theme.countdown metafield)",
      inputSchema: z.object({
        productId: z.string(),
        endDateTime: z.string().describe("ISO format end date/time"),
        namespace: z.string().optional().default("theme"),
        key: z.string().optional().default("countdown"),
      }),
      run: async ({ productId, endDateTime, namespace = "theme", key = "countdown" }: {
        productId: string; endDateTime: string; namespace?: string; key?: string;
      }) => {
        const ownerId = productId.startsWith("gid://") ? productId : `gid://shopify/Product/${productId}`;
        const result = await client.createProductMetafield(token, domain, { ownerId, namespace, key, value: endDateTime, type: "date_time" });
        if ((result as any).errors.length > 0) return `Failed: ${(result as any).errors.join(", ")}`;
        return `Countdown set for product ${productId}: ends ${endDateTime}`;
      },
    },
    {
      name: "get-product-countdown",
      description: "Get countdown timer for a product",
      inputSchema: z.object({
        productId: z.string(),
        namespace: z.string().optional().default("theme"),
        key: z.string().optional().default("countdown"),
      }),
      run: async ({ productId, namespace = "theme", key = "countdown" }: {
        productId: string; namespace?: string; key?: string;
      }) => {
        const product = await client.loadProductById(token, domain, productId);
        if (!product) return "Product not found";
        const metafields: any[] = (product as any).metafields?.edges?.map((e: any) => e.node) || [];
        const countdown = metafields.find((m: any) => m.namespace === namespace && m.key === key);
        if (!countdown) return `No countdown found for ${namespace}.${key} on product ${productId}`;
        return `Countdown for product ${productId}: ends ${countdown.value}`;
      },
    },
    {
      name: "check-inventory-status",
      description: "Check inventory status for all variants of a product",
      inputSchema: z.object({
        productId: z.string(),
      }),
      run: async ({ productId }: { productId: string }) => {
        const result = await client.getProductVariantsInventoryStatus(token, domain, productId);
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "setup-made-to-order-inventory",
      description: "Configure made-to-order (continue selling when out of stock) inventory policy for a product",
      inputSchema: z.object({
        productId: z.string(),
      }),
      run: async ({ productId }: { productId: string }) => {
        const result = await client.bulkUpdateInventoryPolicy(token, domain, { productId, policy: "CONTINUE" });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "fetch-sales-analytics",
      description: "Fetch sales analytics data",
      inputSchema: z.object({
        startDate: z.string().describe("Start date in YYYY-MM-DD format"),
        endDate: z.string().describe("End date in YYYY-MM-DD format"),
      }),
      run: async ({ startDate, endDate }: { startDate: string; endDate: string }) => {
        const result = await client.getSalesAnalytics(token, domain, { startDate, endDate });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-order-analytics",
      description: "Get order analytics data",
      inputSchema: z.object({ startDate: z.string(), endDate: z.string() }),
      run: async ({ startDate, endDate }: { startDate: string; endDate: string }) => {
        const result = await client.getOrderAnalytics(token, domain, { startDate, endDate });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-customer-analytics",
      description: "Get customer analytics data",
      inputSchema: z.object({ startDate: z.string(), endDate: z.string() }),
      run: async ({ startDate, endDate }: { startDate: string; endDate: string }) => {
        const result = await client.getCustomerAnalytics(token, domain, { startDate, endDate });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-product-performance",
      description: "Get product performance metrics",
      inputSchema: z.object({
        startDate: z.string(),
        endDate: z.string(),
        limit: z.number().optional().default(10),
      }),
      run: async ({ startDate, endDate, limit }: { startDate: string; endDate: string; limit?: number }) => {
        const result = await client.getProductPerformance(token, domain, { startDate, endDate, limit });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-conversion-analytics",
      description: "Get conversion analytics data",
      inputSchema: z.object({ startDate: z.string(), endDate: z.string() }),
      run: async ({ startDate, endDate }: { startDate: string; endDate: string }) => {
        const result = await client.getConversionAnalytics(token, domain, { startDate, endDate });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-product-conversion",
      description: "Get product conversion metrics",
      inputSchema: z.object({
        startDate: z.string(),
        endDate: z.string(),
        productId: z.string().optional(),
      }),
      run: async ({ startDate, endDate, productId }: { startDate: string; endDate: string; productId?: string }) => {
        const result = await client.getProductConversion(token, domain, { startDate, endDate, productId });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-funnel-analytics",
      description: "Get sales funnel analytics",
      inputSchema: z.object({ startDate: z.string(), endDate: z.string() }),
      run: async ({ startDate, endDate }: { startDate: string; endDate: string }) => {
        const result = await client.getFunnelAnalytics(token, domain, { startDate, endDate });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-blogs",
      description: "Get all blogs in the store",
      inputSchema: z.object({
        limit: z.number().optional().default(10),
      }),
      run: async ({ limit }: { limit?: number }) => {
        const result = await client.getBlogs(token, domain, limit);
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-articles",
      description: "Get articles from a blog",
      inputSchema: z.object({
        blogId: z.string().optional(),
        first: z.number().optional().default(10),
        after: z.string().optional(),
      }),
      run: async ({ blogId, first, after }: { blogId?: string; first?: number; after?: string }) => {
        const result = await client.getArticles(token, domain, { blogId, first, after });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-article",
      description: "Get a specific article by ID",
      inputSchema: z.object({ articleId: z.string() }),
      run: async ({ articleId }: { articleId: string }) => {
        const result = await client.getArticle(token, domain, articleId);
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "create-article",
      description: "Create a new blog article",
      inputSchema: z.object({
        blogId: z.string(),
        title: z.string(),
        body: z.string().optional(),
        authorName: z.string().optional(),
        tags: z.array(z.string()).optional(),
        isPublished: z.boolean().optional(),
      }),
      run: async ({ blogId, title, body, authorName, tags, isPublished }: {
        blogId: string; title: string; body?: string; authorName?: string; tags?: string[]; isPublished?: boolean;
      }) => {
        const result = await client.createArticle(token, domain, { blogId, title, body, authorName, tags, isPublished });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "update-article",
      description: "Update an existing blog article",
      inputSchema: z.object({
        articleId: z.string(),
        title: z.string().optional(),
        body: z.string().optional(),
        authorName: z.string().optional(),
        tags: z.array(z.string()).optional(),
        isPublished: z.boolean().optional(),
      }),
      run: async ({ articleId, title, body, authorName, tags, isPublished }: {
        articleId: string; title?: string; body?: string; authorName?: string; tags?: string[]; isPublished?: boolean;
      }) => {
        const result = await client.updateArticle(token, domain, { articleId, title, body, authorName, tags, isPublished });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "delete-article",
      description: "Delete a blog article",
      inputSchema: z.object({ articleId: z.string() }),
      run: async ({ articleId }: { articleId: string }) => {
        const result = await client.deleteArticle(token, domain, articleId);
        return JSON.stringify(result, null, 2);
      },
    },
  ];
}
