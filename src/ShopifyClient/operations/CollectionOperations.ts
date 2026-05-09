import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import { ShopifyInputError, LoadCollectionsResponse, ShopifyCollectionsQueryParams } from "../ShopifyClientPort.js";

export class CollectionOperations extends BaseRequestHandler {
  async loadCollections(
    accessToken: string,
    shop: string,
    queryParams: ShopifyCollectionsQueryParams,
    after?: string
  ): Promise<LoadCollectionsResponse> {
    const query = gql`
      query getCollections($first: Int!, $after: String, $query: String) {
        collections(first: $first, after: $after, query: $query) {
          nodes {
            id title handle descriptionHtml sortOrder updatedAt
            image { url altText }
          }
          pageInfo { hasNextPage endCursor }
        }
      }
    `;
    const titleQuery = queryParams.name ? `title:${queryParams.name}` : undefined;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query,
      variables: { first: queryParams.limit, after, query: titleQuery },
    });
    const { nodes, pageInfo } = res.data.data.collections;
    return {
      collections: nodes,
      next: pageInfo.hasNextPage ? pageInfo.endCursor : undefined,
    };
  }

  async updateCollection(
    accessToken: string,
    shop: string,
    updateInput: Record<string, any>
  ): Promise<any> {
    const mutation = gql`
      mutation collectionUpdate($input: CollectionInput!) {
        collectionUpdate(input: $input) {
          collection { id title handle descriptionHtml seo { title description } }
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
        ...((updateInput.seoTitle !== undefined || updateInput.seoDescription !== undefined) && {
          seo: {
            ...(updateInput.seoTitle !== undefined && { title: updateInput.seoTitle }),
            ...(updateInput.seoDescription !== undefined && { description: updateInput.seoDescription }),
          },
        }),
      },
    };
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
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
