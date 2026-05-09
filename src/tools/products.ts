import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createProductTools(client: ShopifyClient): ShopifyTool[] {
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
        const response = await client.loadProducts(searchTitle ?? null, limit, after);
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
        const response = await client.loadProductIdsByCollectionId(collectionId, limit, after);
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
        const result = await client.loadProductsByIds(productIds);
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
        const result = await client.loadVariantsByIds(variantIds);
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
        seoTitle: z.string().optional(),
        seoDescription: z.string().optional(),
      }),
      run: async ({ productId, title, description, handle, status, tags, vendor, productType, seoTitle, seoDescription }: {
        productId: string; title?: string; description?: string; handle?: string;
        status?: string; tags?: string[]; vendor?: string; productType?: string; seoTitle?: string; seoDescription?: string;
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
          ...(seoTitle !== undefined && { seoTitle }),
          ...(seoDescription !== undefined && { seoDescription }),
        };
        const updated = await client.updateProduct(input);
        return `Updated: ID=${(updated as any).id} Title=${(updated as any).title} Handle=${(updated as any).handle} Status=${(updated as any).status}`;
      },
    },
  ];
}
