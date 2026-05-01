import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import { getGraphqlShopifyUserError, LoadProductsResponse, LoadVariantsByIdResponse } from "../ShopifyClientPort.js";
import { productFragment, productIdFragment, productVariantsFragment, productImagesFragment } from "../shared/fragments.js";

type GetDomainFn = (accessToken: string, shop: string) => Promise<string>;

export class ProductOperations extends BaseRequestHandler {
  async loadProducts(
    accessToken: string,
    myshopifyDomain: string,
    searchTitle: string | null,
    limit = 250,
    afterCursor?: string
  ): Promise<any> {
    const titleFilter = searchTitle ? `title:*${searchTitle}*` : "";
    const graphqlQuery = gql`
      {
        products(first: ${limit}, query: "${titleFilter}"${afterCursor ? `, after: "${afterCursor}"` : ""}) {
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
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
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
    afterCursor?: string,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<any> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      {
        collection(id: "gid://shopify/Collection/${collectionId}") {
          products(first: ${limit}${afterCursor ? `, after: "${afterCursor}"` : ""}) {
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
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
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
    afterCursor?: string,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<LoadProductsResponse> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      {
        shop { currencyCode }
        collection(id: "gid://shopify/Collection/${collectionId}") {
          products(first: ${limit}${afterCursor ? `, after: "${afterCursor}"` : ""}) {
            edges { node { ${productFragment} } }
            pageInfo { hasNextPage endCursor }
          }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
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
    variantIds: string[],
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<LoadVariantsByIdResponse> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      {
        shop { currencyCode }
        nodes(ids: ${JSON.stringify(variantIds)}) {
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
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
    });
    const variants = res.data.data.nodes.filter((n: any) => n?.__typename === "ProductVariant");
    return { variants, currencyCode: res.data.data.shop.currencyCode };
  }

  async loadProductsByIds(
    accessToken: string,
    shop: string,
    productIds: string[],
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<LoadProductsResponse> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const formattedIds = productIds.map(id =>
      id.startsWith("gid://") ? id : `gid://shopify/Product/${id}`
    );
    const graphqlQuery = gql`
      {
        shop { currencyCode }
        nodes(ids: ${JSON.stringify(formattedIds)}) {
          __typename
          ... on Product { ${productFragment} }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
    });
    const data = res.data.data;
    const products = data.nodes.filter((n: any) => n?.__typename === "Product");
    return { products, currencyCode: data.shop.currencyCode };
  }

  async updateProduct(
    accessToken: string,
    shop: string,
    updateInput: Record<string, any>,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<any> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      mutation productUpdate($input: ProductInput!) {
        productUpdate(input: $input) {
          product { id title handle status }
          userErrors { field message }
        }
      }
    `;
    const variables = {
      input: {
        id: updateInput.id,
        ...(updateInput.title && { title: updateInput.title }),
        ...(updateInput.description && { descriptionHtml: updateInput.description }),
        ...(updateInput.handle && { handle: updateInput.handle }),
        ...(updateInput.status && { status: updateInput.status.toUpperCase() }),
        ...(updateInput.tags && { tags: updateInput.tags }),
        ...(updateInput.vendor && { vendor: updateInput.vendor }),
        ...(updateInput.productType && { productType: updateInput.productType }),
        ...(updateInput.metafields && { metafields: updateInput.metafields }),
      },
    };
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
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
