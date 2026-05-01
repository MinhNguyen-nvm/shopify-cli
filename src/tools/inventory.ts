import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createInventoryTools(client: ShopifyClient): ShopifyTool[] {
  return [
    {
      name: "check-inventory-status",
      description: "Check inventory status for all variants of a product",
      inputSchema: z.object({
        productId: z.string(),
      }),
      run: async ({ productId }: { productId: string }) => {
        const result = await client.getProductVariantsInventoryStatus(productId);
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
        const result = await client.bulkUpdateInventoryPolicy({ productId, policy: "CONTINUE" });
        return JSON.stringify(result, null, 2);
      },
    },
  ];
}
