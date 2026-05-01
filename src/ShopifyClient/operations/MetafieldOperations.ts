import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import { ShopifyInputError } from "../ShopifyClientPort.js";

type GetDomainFn = (accessToken: string, shop: string) => Promise<string>;

export class MetafieldOperations extends BaseRequestHandler {
  async createMetafield(
    accessToken: string,
    shop: string,
    input: { ownerId: string; namespace: string; key: string; value: string; type: string },
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<{ metafield: any; errors: string[] }> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const mutation = gql`
      mutation metafieldsSet($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields { id namespace key value type }
          userErrors { field message }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: mutation,
      variables: {
        metafields: [{ ownerId: input.ownerId, namespace: input.namespace, key: input.key, value: input.value, type: input.type }],
      },
    });
    if (res.data.data.metafieldsSet.userErrors.length > 0) {
      return { metafield: null, errors: res.data.data.metafieldsSet.userErrors.map((e: any) => e.message) };
    }
    return { metafield: res.data.data.metafieldsSet.metafields[0] || null, errors: [] };
  }

  async deleteMetafield(
    accessToken: string,
    shop: string,
    ownerId: string,
    namespace: string,
    key: string,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<boolean> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const mutation = gql`
      mutation deleteMetafield($metafields: [MetafieldsDeleteInput!]!) {
        metafieldsDelete(metafields: $metafields) {
          deletedMetafields { key namespace }
          userErrors { field message }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: mutation,
      variables: { metafields: [{ ownerId, namespace, key }] },
    });
    if (res.data.data.metafieldsDelete.userErrors.length > 0) {
      throw new ShopifyInputError({
        message: `Failed to delete metafield: ${res.data.data.metafieldsDelete.userErrors.map((e: any) => e.message).join(", ")}`,
        contextData: res.data.data.metafieldsDelete.userErrors,
      });
    }
    return res.data.data.metafieldsDelete.deletedMetafields.length > 0;
  }
}
