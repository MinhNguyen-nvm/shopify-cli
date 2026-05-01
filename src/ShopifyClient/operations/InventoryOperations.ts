import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import { LoadProductsResponse } from "../ShopifyClientPort.js";

type GetDomainFn = (accessToken: string, shop: string) => Promise<string>;
type LoadProductsByIdsFn = (accessToken: string, shop: string, ids: string[]) => Promise<LoadProductsResponse>;
type LoadProductsByCollectionIdFn = (accessToken: string, shop: string, collectionId: string, limit?: number, afterCursor?: string) => Promise<LoadProductsResponse>;

export class InventoryOperations extends BaseRequestHandler {
  private async getProductIdFromVariant(accessToken: string, shop: string, variantId: string): Promise<string> {
    const query = gql`
      query getVariantProduct($id: ID!) {
        productVariant(id: $id) { product { id } }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query,
      variables: { id: variantId },
    });
    return res.data.data.productVariant.product.id;
  }

  async updateVariantInventoryPolicy(
    accessToken: string,
    shop: string,
    input: { variantId: string; inventoryPolicy?: string; inventoryTracking?: boolean },
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<{ updatedVariants: number; errors: string[] }> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const productId = await this.getProductIdFromVariant(accessToken, myshopifyDomain, input.variantId);
    const mutation = gql`
      mutation productVariantsBulkUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          productVariants { id inventoryPolicy inventoryItem { id tracked } }
          userErrors { field message }
        }
      }
    `;
    const variantUpdate: Record<string, any> = { id: input.variantId };
    if (input.inventoryPolicy) variantUpdate.inventoryPolicy = input.inventoryPolicy;
    if (input.inventoryTracking !== undefined) variantUpdate.inventoryItem = { tracked: input.inventoryTracking };
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: mutation,
      variables: { productId, variants: [variantUpdate] },
    });
    if (res.data.data.productVariantsBulkUpdate.userErrors.length > 0) {
      return { updatedVariants: 0, errors: res.data.data.productVariantsBulkUpdate.userErrors.map((e: any) => e.message) };
    }
    return { updatedVariants: res.data.data.productVariantsBulkUpdate.productVariants.length, errors: [] };
  }

  async bulkUpdateInventoryPolicy(
    accessToken: string,
    shop: string,
    input: { productId?: string; productIds?: string[]; collectionIds?: string[]; policy: string; inventoryTracking?: boolean },
    getMyShopifyDomainFn?: GetDomainFn,
    loadProductsByIdsFn?: LoadProductsByIdsFn,
    loadProductsByCollectionIdFn?: LoadProductsByCollectionIdFn
  ): Promise<{ updatedVariants: number; errors: string[] }> {
    const errors: string[] = [];
    let updatedVariants = 0;
    try {
      const variantIds: string[] = [];
      const productIds = input.productIds || (input.productId ? [input.productId] : []);
      if (productIds.length > 0 && loadProductsByIdsFn) {
        const formattedIds = productIds.map(id => id.startsWith("gid://") ? id : `gid://shopify/Product/${id}`);
        const result = await loadProductsByIdsFn(accessToken, shop, formattedIds);
        for (const product of result.products || []) {
          for (const edge of product.variants?.edges || []) {
            variantIds.push(edge.node.id);
          }
        }
      }
      if (input.collectionIds?.length && loadProductsByCollectionIdFn) {
        for (const collectionId of input.collectionIds) {
          let hasNextPage = true;
          let afterCursor: string | undefined;
          while (hasNextPage) {
            const result = await loadProductsByCollectionIdFn(accessToken, shop, collectionId, 50, afterCursor);
            for (const product of result.products || []) {
              for (const edge of product.variants?.edges || []) {
                variantIds.push(edge.node.id);
              }
            }
            hasNextPage = !!result.next;
            afterCursor = result.next;
          }
        }
      }
      if (variantIds.length > 0) {
        const variants = variantIds.map(variantId => ({
          variantId,
          inventoryPolicy: input.policy,
          inventoryTracking: input.inventoryTracking,
        }));
        const bulkResult = await this.bulkUpdateVariantsInventoryPolicy(accessToken, shop, variants, getMyShopifyDomainFn);
        updatedVariants += bulkResult.updatedVariants;
        errors.push(...bulkResult.errors);
      }
      return { updatedVariants, errors };
    } catch (error: any) {
      return { updatedVariants, errors: [error.message || "Unknown error occurred"] };
    }
  }

  async bulkUpdateVariantsInventoryPolicy(
    accessToken: string,
    shop: string,
    variants: Array<{ variantId: string; inventoryPolicy?: string; inventoryTracking?: boolean }>,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<{ updatedVariants: number; errors: string[] }> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const variantsByProduct: Record<string, typeof variants> = {};
    for (const variant of variants) {
      try {
        const productId = await this.getProductIdFromVariant(accessToken, myshopifyDomain, variant.variantId);
        if (!variantsByProduct[productId]) variantsByProduct[productId] = [];
        variantsByProduct[productId].push(variant);
      } catch (error: any) {
        console.error(`Failed to get product ID for variant ${variant.variantId}:`, error);
      }
    }
    let totalUpdatedVariants = 0;
    const allErrors: string[] = [];
    const mutation = gql`
      mutation productVariantsBulkUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          productVariants { id inventoryPolicy inventoryItem { id tracked } }
          userErrors { field message }
        }
      }
    `;
    for (const [productId, productVariants] of Object.entries(variantsByProduct)) {
      try {
        const variantInputs = productVariants.map(v => {
          const input: Record<string, any> = { id: v.variantId };
          if (v.inventoryPolicy) input.inventoryPolicy = v.inventoryPolicy;
          if (v.inventoryTracking !== undefined) input.inventoryItem = { tracked: v.inventoryTracking };
          return input;
        });
        const res = await this.shopifyGraphqlRequest<any>({
          url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
          accessToken,
          query: mutation,
          variables: { productId, variants: variantInputs },
        });
        if (res.data.data.productVariantsBulkUpdate.userErrors.length > 0) {
          allErrors.push(...res.data.data.productVariantsBulkUpdate.userErrors.map((e: any) => `Product ${productId}: ${e.message}`));
        } else {
          totalUpdatedVariants += res.data.data.productVariantsBulkUpdate.productVariants.length;
        }
      } catch (error: any) {
        allErrors.push(`Failed to update variants for product ${productId}: ${error.message}`);
      }
    }
    return { updatedVariants: totalUpdatedVariants, errors: allErrors };
  }

  async getProductVariantsInventoryStatus(
    accessToken: string,
    shop: string,
    productId: string,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<any> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const query = gql`
      query getProductInventory($id: ID!) {
        product(id: $id) {
          id title
          variants(first: 250) {
            edges {
              node { id title inventoryPolicy inventoryItem { id tracked } }
            }
          }
        }
      }
    `;
    const variables = { id: productId.startsWith("gid://") ? productId : `gid://shopify/Product/${productId}` };
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query,
      variables,
    });
    return res.data.data.product;
  }
}
