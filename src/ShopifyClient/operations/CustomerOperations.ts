import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import { LoadCustomersResponse } from "../ShopifyClientPort.js";

type GetDomainFn = (accessToken: string, shop: string) => Promise<string>;

export class CustomerOperations extends BaseRequestHandler {
  private static getNextPage(link: string | null | undefined): string | undefined {
    if (!link || !link.includes("next")) return;
    if (link.includes("previous")) {
      return link.split('rel="previous"')[1].split("page_info=")[1].split('>; rel="next"')[0];
    }
    return link.split("page_info=")[1].split('>; rel="next"')[0];
  }

  async loadCustomers(
    accessToken: string,
    shop: string,
    limit?: number,
    next?: string
  ): Promise<LoadCustomersResponse> {
    const res = await this.shopifyHTTPRequest<{ customers: any[] }>({
      method: "GET",
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/customers.json`,
      accessToken,
      params: {
        limit: limit ?? 250,
        page_info: next,
        fields: ["id", "email", "tags"].join(","),
      },
    });
    const customers = res.data.customers;
    const nextPageInfo = CustomerOperations.getNextPage(res.headers.get("link"));
    return { customers, next: nextPageInfo };
  }

  async tagCustomer(
    accessToken: string,
    shop: string,
    tags: string[],
    externalCustomerId: string,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<boolean> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      mutation tagsAdd($id: ID!, $tags: [String!]!) {
        tagsAdd(id: $id, tags: $tags) {
          userErrors { field message }
          node { id }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: {
        id: `gid://shopify/Customer/${externalCustomerId}`,
        tags,
      },
    });
    const userErrors = res.data.data.tagsAdd.userErrors;
    if (userErrors.length > 0) {
      throw new Error(userErrors.map((e: any) => e.message).join(", "));
    }
    return true;
  }
}
