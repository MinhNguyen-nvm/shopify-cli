import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createCollectionTools(client: ShopifyClient): ShopifyTool[] {
  return [
    {
      name: "get-collections",
      description: "Get all collections",
      inputSchema: z.object({
        limit: z.number().optional().default(10),
        name: z.string().optional(),
      }),
      run: async ({ limit, name }: { limit?: number; name?: string }) => {
        const result = await client.loadCollections({ limit: limit ?? 10, name });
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
        seoTitle: z.string().optional(),
        seoDescription: z.string().optional(),
      }),
      run: async ({ collectionId, title, description, handle, sortOrder, seoTitle, seoDescription }: {
        collectionId: string; title?: string; description?: string; handle?: string; sortOrder?: string; seoTitle?: string; seoDescription?: string;
      }) => {
        const input: Record<string, unknown> = {
          id: collectionId,
          ...(title && { title }),
          ...(description !== undefined && { description }),
          ...(handle && { handle }),
          ...(sortOrder && { sort_order: sortOrder }),
          ...(seoTitle !== undefined && { seoTitle }),
          ...(seoDescription !== undefined && { seoDescription }),
        };
        const result = await client.updateCollection(input);
        return `Updated collection: ID=${(result as any).id} Title=${(result as any).title} Handle=${(result as any).handle}`;
      },
    },
  ];
}
