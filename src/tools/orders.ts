import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createOrderTools(client: ShopifyClient): ShopifyTool[] {
  return [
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
        const result = await client.loadOrders({ first, after, query, sortKey, reverse } as any);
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
        const order = await client.loadOrder({ orderId });
        return JSON.stringify(order, null, 2);
      },
    },
  ];
}
