import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createShopTools(client: ShopifyClient): ShopifyTool[] {
  return [
    {
      name: "get-shop",
      description: "Get basic shop details",
      inputSchema: z.object({}),
      run: async () => {
        const result = await client.loadShop();
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-shop-details",
      description: "Get extended shop details including shipping countries",
      inputSchema: z.object({}),
      run: async () => {
        const result = await client.loadShopDetail();
        return JSON.stringify(result, null, 2);
      },
    },
  ];
}
