import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import { getGraphqlShopifyUserError, LoadProductsResponse, LoadVariantsByIdResponse } from "../ShopifyClientPort.js";
import { productFragment, productIdFragment, productVariantsFragment, productImagesFragment } from "../shared/fragments.js";

export class ProductOperations extends BaseRequestHandler {
  async loadProducts(
    accessToken: string,
    myshopifyDomain: string,
    searchTitle: string | null,
    limit = 250,
    afterCursor?: string
  ): Promise<any> {
    const graphqlQuery = gql`
      query getProducts($first: Int!, $query: String, $after: String) {
        products(first: $first, query: $query, after: $after) {
          edges {
            node {
              ${productIdFragment}
            }
          }
          pageInfo {
            hasNextPage
            endCursor
          }
        }
      }
    `;
    const titleFilter = searchTitle ? `title:*${searchTitle}*` : undefined;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { first: limit, query: titleFilter, after: afterCursor },
    });
    const data = res.data.data;
    const productIds = data.products.edges.map((edge: any) => edge.node);
    const pageInfo = data.products.pageInfo;
    const next = pageInfo.hasNextPage ? pageInfo.endCursor : undefined;
    return { productIds, next };
  }

  async loadProductIdsByCollectionId(
    accessToken: string,
    shop: string,
    collectionId: string,
    limit = 250,
    afterCursor?: string
  ): Promise<any> {
    const collectionGid = collectionId.startsWith("gid://")
      ? collectionId
      : `gid://shopify/Collection/${collectionId}`;
    const graphqlQuery = gql`
      query collectionProducts($id: ID!, $first: Int!, $after: String) {
        collection(id: $id) {
          products(first: $first, after: $after) {
            edges {
              node {
                ${productIdFragment}
              }
            }
            pageInfo {
              hasNextPage
              endCursor
            }
          }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { id: collectionGid, first: limit, after: afterCursor },
    });
    const data = res.data.data;
    const productIds = data.collection.products.edges.map((edge: any) => edge.node);
    const pageInfo = data.collection.products.pageInfo;
    const next = pageInfo.hasNextPage ? pageInfo.endCursor : undefined;
    return { productIds, next };
  }

  async loadProductsByCollectionId(
    accessToken: string,
    shop: string,
    collectionId: string,
    limit = 10,
    afterCursor?: string
  ): Promise<LoadProductsResponse> {
    const collectionGid = collectionId.startsWith("gid://")
      ? collectionId
      : `gid://shopify/Collection/${collectionId}`;
    const graphqlQuery = gql`
      query collectionProductsFull($id: ID!, $first: Int!, $after: String) {
        shop { currencyCode }
        collection(id: $id) {
          products(first: $first, after: $after) {
            edges { node { ${productFragment} } }
            pageInfo { hasNextPage endCursor }
          }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { id: collectionGid, first: limit, after: afterCursor },
    });
    const data = res.data.data;
    const products = data.collection.products.edges.map((edge: any) => edge.node);
    const pageInfo = data.collection.products.pageInfo;
    const next = pageInfo.hasNextPage ? pageInfo.endCursor : undefined;
    return { products, next, currencyCode: data.shop.currencyCode };
  }

  async loadVariantsByIds(
    accessToken: string,
    shop: string,
    variantIds: string[]
  ): Promise<LoadVariantsByIdResponse> {
    const graphqlQuery = gql`
      query getVariantNodes($ids: [ID!]!) {
        shop { currencyCode }
        nodes(ids: $ids) {
          __typename
          ... on ProductVariant {
            ${productVariantsFragment}
            product {
              id title description
              images(first: 20) { edges { node { ${productImagesFragment} } } }
            }
          }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { ids: variantIds },
    });
    const variants = res.data.data.nodes.filter((n: any) => n?.__typename === "ProductVariant");
    return { variants, currencyCode: res.data.data.shop.currencyCode };
  }

  async loadProductsByIds(
    accessToken: string,
    shop: string,
    productIds: string[]
  ): Promise<LoadProductsResponse> {
    const formattedIds = productIds.map(id =>
      id.startsWith("gid://") ? id : `gid://shopify/Product/${id}`
    );
    const graphqlQuery = gql`
      query getProductNodes($ids: [ID!]!) {
        shop { currencyCode }
        nodes(ids: $ids) {
          __typename
          ... on Product { ${productFragment} }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { ids: formattedIds },
    });
    const data = res.data.data;
    const products = data.nodes.filter((n: any) => n?.__typename === "Product");
    return { products, currencyCode: data.shop.currencyCode };
  }

  async updateProduct(
    accessToken: string,
    shop: string,
    updateInput: Record<string, any>
  ): Promise<any> {
    const graphqlQuery = gql`
      mutation productUpdate($input: ProductInput!) {
        productUpdate(input: $input) {
          product { id title handle status seo { title description } }
          userErrors { field message }
        }
      }
    `;
    const productGid = updateInput.id.startsWith("gid://") ? updateInput.id : `gid://shopify/Product/${updateInput.id}`;
    const variables = {
      input: {
        id: productGid,
        ...(updateInput.title && { title: updateInput.title }),
        ...(updateInput.description && { descriptionHtml: updateInput.description }),
        ...(updateInput.handle && { handle: updateInput.handle }),
        ...(updateInput.status && { status: updateInput.status.toUpperCase() }),
        ...(updateInput.tags && { tags: updateInput.tags }),
        ...(updateInput.vendor && { vendor: updateInput.vendor }),
        ...(updateInput.productType && { productType: updateInput.productType }),
        ...(updateInput.metafields && { metafields: updateInput.metafields }),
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
      query: graphqlQuery,
      variables,
    });
    const product = res.data.data.productUpdate.product;
    const userErrors = res.data.data.productUpdate.userErrors;
    if (userErrors.length > 0) {
      throw getGraphqlShopifyUserError(userErrors, { shop, updateInput });
    }
    return product;
  }
}
