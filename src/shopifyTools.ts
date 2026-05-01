import { z } from "zod";
import { ShopifyClient } from "./ShopifyClient/ShopifyClient.js";
import { createProductTools } from "./tools/products.js";
import { createOrderTools } from "./tools/orders.js";
import { createCustomerTools } from "./tools/customers.js";
import { createCollectionTools } from "./tools/collections.js";
import { createDiscountTools } from "./tools/discounts.js";
import { createShopTools } from "./tools/shop.js";
import { createMetafieldTools } from "./tools/metafields.js";
import { createPricingTools } from "./tools/pricing.js";
import { createInventoryTools } from "./tools/inventory.js";
import { createAnalyticsTools } from "./tools/analytics.js";
import { createBlogTools } from "./tools/blogs.js";

export interface ShopifyTool {
  name: string;
  description: string;
  inputSchema: z.ZodObject<z.ZodRawShape>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  run: (input: any) => Promise<string>;
}

export function createShopifyTools(token: string, domain: string): ShopifyTool[] {
  const client = new ShopifyClient(token, domain);

  return [
    ...createProductTools(client),
    ...createOrderTools(client),
    ...createCustomerTools(client),
    ...createCollectionTools(client),
    ...createDiscountTools(client),
    ...createShopTools(client),
    ...createMetafieldTools(client),
    ...createPricingTools(client),
    ...createInventoryTools(client),
    ...createAnalyticsTools(client),
    ...createBlogTools(client),
  ];
}
