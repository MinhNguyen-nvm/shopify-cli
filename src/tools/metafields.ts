import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createMetafieldTools(client: ShopifyClient): ShopifyTool[] {
  return [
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
        const product = await client.loadProductById(productId);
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
        const updated = await client.updateProduct(input as any);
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
        const updated = await client.updateProduct(input as any);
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
        await client.deleteMetafield(productId, namespace, key);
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
        const result = await client.createProductMetafield({ ownerId, namespace, key, value: endDateTime, type: "date_time" });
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
        const product = await client.loadProductById(productId);
        if (!product) return "Product not found";
        const metafields: any[] = (product as any).metafields?.edges?.map((e: any) => e.node) || [];
        const countdown = metafields.find((m: any) => m.namespace === namespace && m.key === key);
        if (!countdown) return `No countdown found for ${namespace}.${key} on product ${productId}`;
        return `Countdown for product ${productId}: ends ${countdown.value}`;
      },
    },
  ];
}
