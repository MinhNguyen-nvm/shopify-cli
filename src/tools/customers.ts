import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createCustomerTools(client: ShopifyClient): ShopifyTool[] {
  return [
    {
      name: "get-customers",
      description: "Get Shopify customers with pagination",
      inputSchema: z.object({
        limit: z.number().optional(),
        next: z.string().optional(),
      }),
      run: async ({ limit, next }: { limit?: number; next?: string }) => {
        const result = await client.loadCustomers(limit, next);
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
        const success = await client.tagCustomer(tags, customerId);
        return success ? "Successfully tagged customer" : "Failed to tag customer";
      },
    },
  ];
}
