import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { CreateBasicDiscountCodeInput } from "../ShopifyClient/ShopifyClientPort.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createDiscountTools(client: ShopifyClient): ShopifyTool[] {
  return [
    {
      name: "create-discount",
      description: "Create a basic discount code",
      inputSchema: z.object({
        title: z.string(),
        code: z.string(),
        valueType: z.enum(["percentage", "fixed_amount"]),
        value: z.number(),
        startsAt: z.string(),
        endsAt: z.string().optional(),
        appliesOncePerCustomer: z.boolean(),
      }),
      run: async ({ title, code, valueType, value, startsAt, endsAt, appliesOncePerCustomer }: {
        title: string; code: string; valueType: "percentage" | "fixed_amount";
        value: number; startsAt: string; endsAt?: string; appliesOncePerCustomer: boolean;
      }) => {
        const input: CreateBasicDiscountCodeInput = {
          title, code, valueType, value, startsAt, endsAt,
          includeCollectionIds: [], excludeCollectionIds: [],
          appliesOncePerCustomer,
          combinesWith: { productDiscounts: true, orderDiscounts: true, shippingDiscounts: true },
        };
        const result = await client.createBasicDiscountCode(input);
        return JSON.stringify(result, null, 2);
      },
    },
  ];
}
