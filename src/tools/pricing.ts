import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createPricingTools(client: ShopifyClient): ShopifyTool[] {
  return [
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
          price,
          compareAtPrice,
        };
        const result = await client.updateVariantPrice(input as any);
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
        const result = await client.bulkUpdatePrices(input as any);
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
        const result = await client.bulkUpdatePrices(input as any);
        return `Updated ${(result as any).updatedVariants} variants${(result as any).errors.length ? `. Errors: ${(result as any).errors.length}` : ""}`;
      },
    },
  ];
}
