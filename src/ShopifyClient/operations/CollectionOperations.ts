import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import { ShopifyInputError, LoadCollectionsResponse, ShopifyCollectionsQueryParams } from "../ShopifyClientPort.js";

type GetDomainFn = (accessToken: string, shop: string) => Promise<string>;

export class CollectionOperations extends BaseRequestHandler {
  private static getNextPage(link: string | null | undefined): string | undefined {
    if (!link || !link.includes("next")) return;
    if (link.includes("previous")) {
      return link.split('rel="previous"')[1].split("page_info=")[1].split('>; rel="next"')[0];
    }
    return link.split("page_info=")[1].split('>; rel="next"')[0];
  }

  async loadCollections(
    accessToken: string,
    shop: string,
    queryParams: ShopifyCollectionsQueryParams,
    next?: string
  ): Promise<LoadCollectionsResponse> {
    const nextList = next?.split(",");
    const customNext = nextList?.[0];
    const smartNext = nextList?.[1];
    let customCollections: any[] = [];
    let customCollectionsNextPage: string | undefined;
    let smartCollections: any[] = [];
    let smartCollectionsNextPage: string | undefined;

    if (customNext !== "undefined") {
      const customRes = await this.shopifyHTTPRequest<any>({
        method: "GET",
        url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/custom_collections.json`,
        accessToken,
        params: {
          limit: queryParams.limit,
          page_info: customNext,
          title: customNext ? undefined : queryParams.name,
          since_id: customNext ? undefined : queryParams.sinceId,
        },
      });
      customCollections = customRes.data?.custom_collections || [];
      customCollectionsNextPage = CollectionOperations.getNextPage(customRes.headers?.get("link"));
    }

    if (smartNext !== "undefined") {
      const smartRes = await this.shopifyHTTPRequest<any>({
        method: "GET",
        url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/smart_collections.json`,
        accessToken,
        params: {
          limit: queryParams.limit,
          page_info: smartNext,
          title: smartNext ? undefined : queryParams.name,
          since_id: smartNext ? undefined : queryParams.sinceId,
        },
      });
      smartCollections = smartRes.data?.smart_collections || [];
      smartCollectionsNextPage = CollectionOperations.getNextPage(smartRes.headers?.get("link"));
    }

    const collections = [...customCollections, ...smartCollections];
    const nextCursor =
      customCollectionsNextPage || smartCollectionsNextPage
        ? `${customCollectionsNextPage},${smartCollectionsNextPage}`
        : undefined;

    return { collections, next: nextCursor };
  }

  async updateCollection(
    accessToken: string,
    shop: string,
    updateInput: Record<string, any>,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<any> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const mutation = gql`
      mutation collectionUpdate($input: CollectionInput!) {
        collectionUpdate(input: $input) {
          collection { id title handle descriptionHtml }
          userErrors { field message }
        }
      }
    `;
    const collectionId = updateInput.id.startsWith("gid://")
      ? updateInput.id
      : `gid://shopify/Collection/${updateInput.id}`;
    const variables = {
      input: {
        id: collectionId,
        ...(updateInput.title && { title: updateInput.title }),
        ...(updateInput.description !== undefined && { descriptionHtml: updateInput.description }),
        ...(updateInput.handle && { handle: updateInput.handle }),
        ...(updateInput.published !== undefined && { published: updateInput.published }),
        ...(updateInput.sort_order && {
          sortOrder: updateInput.sort_order.toUpperCase().replace("-", "_"),
        }),
      },
    };
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: mutation,
      variables,
    });
    if (!res.data.data.collectionUpdate) {
      throw new ShopifyInputError({ message: "Failed to update collection: GraphQL mutation failed" });
    }
    if (res.data.data.collectionUpdate.userErrors.length > 0) {
      throw new ShopifyInputError({
        message: `Failed to update collection: ${res.data.data.collectionUpdate.userErrors.map((e: any) => e.message).join(", ")}`,
      });
    }
    return res.data.data.collectionUpdate.collection;
  }
}
