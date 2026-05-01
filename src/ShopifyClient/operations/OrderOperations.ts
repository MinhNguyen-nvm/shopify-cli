import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import {
  ShopifyProductVariantNotFoundError,
  ShopifyProductVariantNotAvailableForSaleError,
  getGraphqlShopifyUserError,
  ShopifyOrdersGraphqlQueryParams,
  ShopifyOrdersGraphqlResponse,
  ShopifyOrder,
  ShopifyLoadOrderQueryParams,
  CreateDraftOrderPayload,
  DraftOrderResponse,
  CompleteDraftOrderResponse,
  LoadVariantsByIdResponse,
} from "../ShopifyClientPort.js";

type GetDomainFn = (accessToken: string, shop: string) => Promise<string>;
type LoadVariantsFn = (accessToken: string, shop: string, ids: string[]) => Promise<LoadVariantsByIdResponse>;

export class OrderOperations extends BaseRequestHandler {
  private getOrdersFields(fields?: string[]): string {
    const defaultFields = [
      "id", "order_number", "total_price", "discount_codes", "currency",
      "financial_status", "total_shipping_price_set", "created_at", "customer", "email",
    ];
    if (!fields) return defaultFields.join(",");
    return [...defaultFields, ...fields].join(",");
  }

  async loadOrders(
    accessToken: string,
    shop: string,
    queryParams: ShopifyOrdersGraphqlQueryParams,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<ShopifyOrdersGraphqlResponse> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      query getOrdersLightweight(
        $first: Int $after: String $query: String $sortKey: OrderSortKeys $reverse: Boolean
      ) {
        orders(first: $first after: $after query: $query sortKey: $sortKey reverse: $reverse) {
          nodes {
            id name createdAt displayFinancialStatus
            totalPriceSet { shopMoney { amount currencyCode } }
          }
          pageInfo { hasNextPage endCursor }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: {
        first: queryParams.first || 50,
        after: queryParams.after,
        query: queryParams.query,
        sortKey: queryParams.sortKey,
        reverse: queryParams.reverse,
      },
    });
    return {
      orders: res.data.data.orders.nodes,
      pageInfo: res.data.data.orders.pageInfo,
    };
  }

  async loadOrder(
    accessToken: string,
    shop: string,
    queryParams: ShopifyLoadOrderQueryParams
  ): Promise<ShopifyOrder> {
    const res = await this.shopifyHTTPRequest<{ order: ShopifyOrder }>({
      method: "GET",
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/orders/${queryParams.orderId}.json`,
      accessToken,
      params: { fields: this.getOrdersFields(queryParams.fields) },
    });
    return res.data.order;
  }

  async createDraftOrder(
    accessToken: string,
    myshopifyDomain: string,
    draftOrderData: CreateDraftOrderPayload,
    idempotencyKey: string = Math.random().toString(36)
  ): Promise<DraftOrderResponse> {
    const graphqlQuery = gql`
      mutation draftOrderCreate($input: DraftOrderInput!) {
        draftOrderCreate(input: $input) {
          draftOrder { id name }
          userErrors { field message }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { input: draftOrderData },
    });
    const draftOrder = res.data.data.draftOrderCreate.draftOrder;
    const userErrors = res.data.data.draftOrderCreate.userErrors;
    if (userErrors.length > 0) {
      throw getGraphqlShopifyUserError(userErrors, { myshopifyDomain, draftOrderData });
    }
    return { draftOrderId: draftOrder.id, draftOrderName: draftOrder.name };
  }

  async completeDraftOrder(
    accessToken: string,
    shop: string,
    draftOrderId: string,
    variantId: string,
    getMyShopifyDomainFn?: GetDomainFn,
    loadVariantsByIdsFn?: LoadVariantsFn
  ): Promise<CompleteDraftOrderResponse> {
    if (!loadVariantsByIdsFn) {
      throw new Error("loadVariantsByIds function must be provided");
    }
    const variantResult = await loadVariantsByIdsFn(accessToken, shop, [variantId]);
    if (!variantResult.variants || variantResult.variants.length === 0) {
      throw new ShopifyProductVariantNotFoundError({ contextData: { shop, variantId } });
    }
    const variant = variantResult.variants[0];
    if (!variant.availableForSale) {
      throw new ShopifyProductVariantNotAvailableForSaleError({ contextData: { shop, variantId } });
    }
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      mutation draftOrderComplete($id: ID!) {
        draftOrderComplete(id: $id) {
          draftOrder { id name order { id } }
          userErrors { field message }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { id: draftOrderId },
    });
    const draftOrder = res.data.data.draftOrderComplete.draftOrder;
    const userErrors = res.data.data.draftOrderComplete.userErrors;
    if (userErrors && userErrors.length > 0) {
      throw getGraphqlShopifyUserError(userErrors, { shop, draftOrderId, variantId });
    }
    return {
      draftOrderId: draftOrder.id,
      orderId: draftOrder.order.id,
      draftOrderName: draftOrder.name,
    };
  }
}
