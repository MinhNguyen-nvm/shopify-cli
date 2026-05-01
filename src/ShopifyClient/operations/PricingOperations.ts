import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";

type GetDomainFn = (accessToken: string, shop: string) => Promise<string>;

export class PricingOperations extends BaseRequestHandler {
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

  async updateVariantPrice(
    accessToken: string,
    shop: string,
    input: { variantId: string; price?: string; compareAtPrice?: string | null },
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<{ updatedVariants: number; errors: string[] }> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const productId = await this.getProductIdFromVariant(accessToken, myshopifyDomain, input.variantId);
    const mutation = gql`
      mutation productVariantsBulkUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          productVariants { id price compareAtPrice }
          userErrors { field message }
        }
      }
    `;
    const variantUpdate: Record<string, any> = { id: input.variantId };
    if (input.price !== undefined) variantUpdate.price = input.price;
    if (input.compareAtPrice !== undefined) variantUpdate.compareAtPrice = input.compareAtPrice;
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

  async bulkUpdatePrices(
    accessToken: string,
    shop: string,
    input: {
      productIds?: string[];
      collectionIds?: string[];
      variantIds?: string[];
      price?: string;
      compareAtPrice?: string | null;
      discountPercentage?: number;
    },
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<{ updatedVariants: number; errors: string[] }> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    let totalUpdatedVariants = 0;
    const allErrors: string[] = [];

    if (input.variantIds?.length) {
      for (const variantId of input.variantIds) {
        try {
          const result = await this.updateVariantPrice(accessToken, shop, { variantId, price: input.price, compareAtPrice: input.compareAtPrice }, getMyShopifyDomainFn);
          totalUpdatedVariants += result.updatedVariants;
          allErrors.push(...result.errors);
        } catch (error: any) {
          allErrors.push(`Failed to update variant ${variantId}: ${error.message}`);
        }
      }
    }

    if (input.productIds?.length) {
      for (const productId of input.productIds) {
        try {
          const result = await this.updateProductVariantsPrices(accessToken, myshopifyDomain, productId, { price: input.price, compareAtPrice: input.compareAtPrice, discountPercentage: input.discountPercentage });
          totalUpdatedVariants += result.updatedVariants;
          allErrors.push(...result.errors);
        } catch (error: any) {
          allErrors.push(`Failed to update product ${productId}: ${error.message}`);
        }
      }
    }

    if (input.collectionIds?.length) {
      for (const collectionId of input.collectionIds) {
        try {
          const result = await this.updateCollectionProductsPrices(accessToken, myshopifyDomain, collectionId, { price: input.price, compareAtPrice: input.compareAtPrice, discountPercentage: input.discountPercentage });
          totalUpdatedVariants += result.updatedVariants;
          allErrors.push(...result.errors);
        } catch (error: any) {
          allErrors.push(`Failed to update collection ${collectionId}: ${error.message}`);
        }
      }
    }

    return { updatedVariants: totalUpdatedVariants, errors: allErrors };
  }

  private async updateProductVariantsPrices(
    accessToken: string,
    shop: string,
    productId: string,
    priceInput: { price?: string; compareAtPrice?: string | null; discountPercentage?: number }
  ): Promise<{ updatedVariants: number; errors: string[] }> {
    const variantsQuery = gql`
      query getProductVariants($id: ID!) {
        product(id: $id) {
          variants(first: 100) { edges { node { id price compareAtPrice } } }
        }
      }
    `;
    const variantsRes = await this.shopifyGraphqlRequest<any>({
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: variantsQuery,
      variables: { id: productId },
    });
    const variants = variantsRes.data.data.product.variants.edges.map((e: any) => e.node);
    const variantUpdates = variants.map((variant: any) => {
      const update: Record<string, any> = { id: variant.id };
      if (priceInput.discountPercentage !== undefined) {
        const originalPrice = parseFloat(variant.price);
        const salePrice = originalPrice - originalPrice * (priceInput.discountPercentage / 100);
        update.price = salePrice.toFixed(2);
        update.compareAtPrice = variant.price;
      } else {
        if (priceInput.price !== undefined) update.price = priceInput.price;
        if (priceInput.compareAtPrice !== undefined) update.compareAtPrice = priceInput.compareAtPrice;
      }
      return update;
    });
    const mutation = gql`
      mutation productVariantsBulkUpdate($productId: ID!, $variants: [ProductVariantsBulkInput!]!) {
        productVariantsBulkUpdate(productId: $productId, variants: $variants) {
          productVariants { id price compareAtPrice }
          userErrors { field message }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: mutation,
      variables: { productId, variants: variantUpdates },
    });
    if (res.data.data.productVariantsBulkUpdate.userErrors.length > 0) {
      return { updatedVariants: 0, errors: res.data.data.productVariantsBulkUpdate.userErrors.map((e: any) => `Product ${productId}: ${e.message}`) };
    }
    return { updatedVariants: res.data.data.productVariantsBulkUpdate.productVariants.length, errors: [] };
  }

  private async updateCollectionProductsPrices(
    accessToken: string,
    shop: string,
    collectionId: string,
    priceInput: { price?: string; compareAtPrice?: string | null; discountPercentage?: number }
  ): Promise<{ updatedVariants: number; errors: string[] }> {
    const productsQuery = gql`
      query getCollectionProducts($id: ID!) {
        collection(id: $id) {
          products(first: 100) { edges { node { id } } }
        }
      }
    `;
    const productsRes = await this.shopifyGraphqlRequest<any>({
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: productsQuery,
      variables: { id: collectionId },
    });
    const productIds = productsRes.data.data.collection.products.edges.map((e: any) => e.node.id);
    let totalUpdatedVariants = 0;
    const allErrors: string[] = [];
    for (const productId of productIds) {
      try {
        const result = await this.updateProductVariantsPrices(accessToken, shop, productId, priceInput);
        totalUpdatedVariants += result.updatedVariants;
        allErrors.push(...result.errors);
      } catch (error: any) {
        allErrors.push(`Failed to update product ${productId} in collection: ${error.message}`);
      }
    }
    return { updatedVariants: totalUpdatedVariants, errors: allErrors };
  }
}
