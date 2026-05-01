import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createAnalyticsTools(client: ShopifyClient): ShopifyTool[] {
  return [
    {
      name: "fetch-sales-analytics",
      description: "Fetch sales analytics data",
      inputSchema: z.object({
        startDate: z.string().describe("Start date in YYYY-MM-DD format"),
        endDate: z.string().describe("End date in YYYY-MM-DD format"),
      }),
      run: async ({ startDate, endDate }: { startDate: string; endDate: string }) => {
        const result = await client.getSalesAnalytics({ startDate, endDate });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-order-analytics",
      description: "Get order analytics data",
      inputSchema: z.object({ startDate: z.string(), endDate: z.string() }),
      run: async ({ startDate, endDate }: { startDate: string; endDate: string }) => {
        const result = await client.getOrderAnalytics({ startDate, endDate });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-customer-analytics",
      description: "Get customer analytics data",
      inputSchema: z.object({ startDate: z.string(), endDate: z.string() }),
      run: async ({ startDate, endDate }: { startDate: string; endDate: string }) => {
        const result = await client.getCustomerAnalytics({ startDate, endDate });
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
        const result = await client.getProductPerformance({ startDate, endDate, limit });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-conversion-analytics",
      description: "Get conversion analytics data",
      inputSchema: z.object({ startDate: z.string(), endDate: z.string() }),
      run: async ({ startDate, endDate }: { startDate: string; endDate: string }) => {
        const result = await client.getConversionAnalytics({ startDate, endDate });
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
        const result = await client.getProductConversion({ startDate, endDate, productId });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-funnel-analytics",
      description: "Get sales funnel analytics",
      inputSchema: z.object({ startDate: z.string(), endDate: z.string() }),
      run: async ({ startDate, endDate }: { startDate: string; endDate: string }) => {
        const result = await client.getFunnelAnalytics({ startDate, endDate });
        return JSON.stringify(result, null, 2);
      },
    },
  ];
}
