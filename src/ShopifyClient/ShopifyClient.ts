import { ProductOperations } from "./operations/ProductOperations.js";
import { OrderOperations } from "./operations/OrderOperations.js";
import { CollectionOperations } from "./operations/CollectionOperations.js";
import { CustomerOperations } from "./operations/CustomerOperations.js";
import { DiscountOperations } from "./operations/DiscountOperations.js";
import { WebhookOperations } from "./operations/WebhookOperations.js";
import { AnalyticsOperations } from "./operations/AnalyticsOperations.js";
import { ShopOperations } from "./operations/ShopOperations.js";
import { InventoryOperations } from "./operations/InventoryOperations.js";
import { PricingOperations } from "./operations/PricingOperations.js";
import { MetafieldOperations } from "./operations/MetafieldOperations.js";
import { BlogOperations } from "./operations/BlogOperations.js";
import {
  CreateBasicDiscountCodeInput,
  CreateBasicDiscountCodeResponse,
  CreateDiscountCodeResponse,
  CreateDraftOrderPayload,
  CreatePriceRuleInput,
  CreatePriceRuleResponse,
  CompleteDraftOrderResponse,
  DraftOrderResponse,
  GetPriceRuleInput,
  GetPriceRuleResponse,
  LoadCollectionsResponse,
  LoadCustomersResponse,
  LoadProductsResponse,
  LoadStorefrontsResponse,
  LoadVariantsByIdResponse,
  ShopifyCollectionsQueryParams,
  ShopifyLoadOrderQueryParams,
  ShopifyOrder,
  ShopifyOrdersGraphqlQueryParams,
  ShopifyOrdersGraphqlResponse,
  ShopifyWebhook,
  ShopifyWebhookTopic,
} from "./ShopifyClientPort.js";

export class ShopifyClient {
  private readonly token: string;
  private readonly domain: string;
  private myshopifyDomainCache: string | null = null;

  private readonly productOps = new ProductOperations();
  private readonly orderOps = new OrderOperations();
  private readonly collectionOps = new CollectionOperations();
  private readonly customerOps = new CustomerOperations();
  private readonly discountOps = new DiscountOperations();
  private readonly webhookOps = new WebhookOperations();
  private readonly analyticsOps = new AnalyticsOperations();
  private readonly shopOps = new ShopOperations();
  private readonly inventoryOps = new InventoryOperations();
  private readonly pricingOps = new PricingOperations();
  private readonly metafieldOps = new MetafieldOperations();
  private readonly blogOps = new BlogOperations();

  constructor(token: string, domain: string) {
    this.token = token;
    this.domain = domain;
  }

  // Resolves and caches the myshopify domain (handles custom domains)
  private async myshopifyDomain(): Promise<string> {
    if (!this.myshopifyDomainCache) {
      const shop = await this.shopOps.loadShop(this.token, this.domain);
      this.myshopifyDomainCache = shop.shop.myshopify_domain;
    }
    return this.myshopifyDomainCache;
  }

  getIdFromGid(gid: string): string {
    const id = gid.split("/").pop();
    if (!id) throw new Error("Invalid GID");
    return id;
  }

  // ── Products ──────────────────────────────────────────────────────────────

  async loadProducts(searchTitle: string | null, limit?: number, afterCursor?: string): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.productOps.loadProducts(this.token, domain, searchTitle, limit, afterCursor);
  }

  async loadProductIdsByCollectionId(collectionId: string, limit?: number, afterCursor?: string): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.productOps.loadProductIdsByCollectionId(this.token, domain, collectionId, limit, afterCursor);
  }

  async loadProductsByCollectionId(collectionId: string, limit?: number, afterCursor?: string): Promise<LoadProductsResponse> {
    const domain = await this.myshopifyDomain();
    return this.productOps.loadProductsByCollectionId(this.token, domain, collectionId, limit, afterCursor);
  }

  async loadVariantsByIds(variantIds: string[]): Promise<LoadVariantsByIdResponse> {
    const domain = await this.myshopifyDomain();
    return this.productOps.loadVariantsByIds(this.token, domain, variantIds);
  }

  async loadProductsByIds(productIds: string[]): Promise<LoadProductsResponse> {
    const domain = await this.myshopifyDomain();
    return this.productOps.loadProductsByIds(this.token, domain, productIds);
  }

  async loadProductById(productId: string): Promise<any> {
    const formattedId = productId.startsWith("gid://") ? productId : `gid://shopify/Product/${productId}`;
    const result = await this.loadProductsByIds([formattedId]);
    return result.products?.[0] || null;
  }

  async updateProduct(updateInput: Record<string, any>): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.productOps.updateProduct(this.token, domain, updateInput);
  }

  // ── Orders ────────────────────────────────────────────────────────────────

  async loadOrders(queryParams: ShopifyOrdersGraphqlQueryParams): Promise<ShopifyOrdersGraphqlResponse> {
    const domain = await this.myshopifyDomain();
    return this.orderOps.loadOrders(this.token, domain, queryParams);
  }

  async loadOrder(queryParams: ShopifyLoadOrderQueryParams): Promise<ShopifyOrder> {
    return this.orderOps.loadOrder(this.token, this.domain, queryParams);
  }

  async createDraftOrder(draftOrderData: CreateDraftOrderPayload): Promise<DraftOrderResponse> {
    const domain = await this.myshopifyDomain();
    return this.orderOps.createDraftOrder(this.token, domain, draftOrderData);
  }

  async completeDraftOrder(draftOrderId: string, variantId: string): Promise<CompleteDraftOrderResponse> {
    const domain = await this.myshopifyDomain();
    return this.orderOps.completeDraftOrder(this.token, domain, draftOrderId, variantId, (_tok, _shop, ids) => this.loadVariantsByIds(ids));
  }

  // ── Collections ───────────────────────────────────────────────────────────

  async loadCollections(queryParams: ShopifyCollectionsQueryParams, after?: string): Promise<LoadCollectionsResponse> {
    const domain = await this.myshopifyDomain();
    return this.collectionOps.loadCollections(this.token, domain, queryParams, after);
  }

  async updateCollection(updateInput: Record<string, any>): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.collectionOps.updateCollection(this.token, domain, updateInput);
  }

  // ── Customers ─────────────────────────────────────────────────────────────

  async loadCustomers(limit?: number, next?: string): Promise<LoadCustomersResponse> {
    return this.customerOps.loadCustomers(this.token, this.domain, limit, next);
  }

  async tagCustomer(tags: string[], externalCustomerId: string): Promise<boolean> {
    const domain = await this.myshopifyDomain();
    return this.customerOps.tagCustomer(this.token, domain, tags, externalCustomerId);
  }

  // ── Discounts ─────────────────────────────────────────────────────────────

  async createBasicDiscountCode(discountInput: CreateBasicDiscountCodeInput): Promise<CreateBasicDiscountCodeResponse> {
    const domain = await this.myshopifyDomain();
    return this.discountOps.createBasicDiscountCode(this.token, domain, discountInput);
  }

  async deleteBasicDiscountCode(discountCodeId: string): Promise<void> {
    const domain = await this.myshopifyDomain();
    return this.discountOps.deleteBasicDiscountCode(this.token, domain, discountCodeId);
  }

  async createPriceRule(priceRuleInput: CreatePriceRuleInput): Promise<CreatePriceRuleResponse> {
    const domain = await this.myshopifyDomain();
    return this.discountOps.createPriceRule(this.token, domain, priceRuleInput);
  }

  async createDiscountCode(code: string, priceRuleId: string): Promise<CreateDiscountCodeResponse> {
    const domain = await this.myshopifyDomain();
    return this.discountOps.createDiscountCode(this.token, domain, code, priceRuleId);
  }

  async deletePriceRule(priceRuleId: string): Promise<void> {
    const domain = await this.myshopifyDomain();
    return this.discountOps.deletePriceRule(this.token, domain, priceRuleId);
  }

  async deleteDiscountCode(priceRuleId: string, discountCodeId: string): Promise<void> {
    const domain = await this.myshopifyDomain();
    return this.discountOps.deleteDiscountCode(this.token, domain, priceRuleId, discountCodeId);
  }

  async getPriceRule(priceRuleInput: GetPriceRuleInput): Promise<GetPriceRuleResponse> {
    const domain = await this.myshopifyDomain();
    return this.discountOps.getPriceRule(this.token, domain, priceRuleInput);
  }

  // ── Webhooks ──────────────────────────────────────────────────────────────

  async subscribeWebhook(callbackUrl: string, topic: ShopifyWebhookTopic): Promise<ShopifyWebhook> {
    const domain = await this.myshopifyDomain();
    return this.webhookOps.subscribeWebhook(this.token, domain, callbackUrl, topic);
  }

  async findWebhookByTopicAndCallbackUrl(callbackUrl: string, topic: ShopifyWebhookTopic): Promise<ShopifyWebhook | null> {
    const domain = await this.myshopifyDomain();
    return this.webhookOps.findWebhookByTopicAndCallbackUrl(this.token, domain, callbackUrl, topic);
  }

  async unsubscribeWebhook(webhookId: string): Promise<void> {
    const domain = await this.myshopifyDomain();
    return this.webhookOps.unsubscribeWebhook(this.token, domain, webhookId);
  }

  // ── Shop ──────────────────────────────────────────────────────────────────

  async loadShop(): Promise<LoadStorefrontsResponse> {
    return this.shopOps.loadShop(this.token, this.domain);
  }

  async loadShopDetail(): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.shopOps.loadShopDetail(this.token, domain);
  }

  async loadMarkets(): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.shopOps.loadMarkets(this.token, domain);
  }

  // ── Analytics ─────────────────────────────────────────────────────────────

  async getSalesAnalytics(params: { startDate: string; endDate: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.analyticsOps.getSalesAnalytics(this.token, domain, params);
  }

  async getOrderAnalytics(params: { startDate: string; endDate: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.analyticsOps.getOrderAnalytics(this.token, domain, params);
  }

  async getCustomerAnalytics(params: { startDate: string; endDate: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.analyticsOps.getCustomerAnalytics(this.token, domain, params);
  }

  async getProductPerformance(params: { startDate: string; endDate: string; limit?: number }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.analyticsOps.getProductPerformance(this.token, domain, params);
  }

  async getConversionAnalytics(params: { startDate: string; endDate: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.analyticsOps.getConversionAnalytics(this.token, domain, params);
  }

  async getProductConversion(params: { startDate: string; endDate: string; productId?: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.analyticsOps.getProductConversion(this.token, domain, params);
  }

  async getFunnelAnalytics(params: { startDate: string; endDate: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.analyticsOps.getFunnelAnalytics(this.token, domain, params);
  }

  // ── Metafields ────────────────────────────────────────────────────────────

  async createProductMetafield(input: { ownerId: string; namespace: string; key: string; value: string; type: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.metafieldOps.createMetafield(this.token, domain, input);
  }

  async deleteMetafield(ownerId: string, namespace: string, key: string): Promise<boolean> {
    const domain = await this.myshopifyDomain();
    return this.metafieldOps.deleteMetafield(this.token, domain, ownerId, namespace, key);
  }

  // ── Inventory ─────────────────────────────────────────────────────────────

  async updateVariantPrice(input: { variantId: string; price?: string; compareAtPrice?: string | null }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.pricingOps.updateVariantPrice(this.token, domain, input);
  }

  async bulkUpdatePrices(input: { productIds?: string[]; collectionIds?: string[]; variantIds?: string[]; price?: string; compareAtPrice?: string | null; discountPercentage?: number }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.pricingOps.bulkUpdatePrices(this.token, domain, input);
  }

  async getProductVariantsInventoryStatus(productId: string): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.inventoryOps.getProductVariantsInventoryStatus(this.token, domain, productId);
  }

  async bulkUpdateInventoryPolicy(input: { productId?: string; productIds?: string[]; collectionIds?: string[]; policy: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.inventoryOps.bulkUpdateInventoryPolicy(this.token, domain, input);
  }

  // ── Blogs & Articles ──────────────────────────────────────────────────────

  async getBlogs(limit?: number, after?: string): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.blogOps.getBlogs(this.token, domain, limit, after);
  }

  async getArticles(params: { blogId?: string; first?: number; after?: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.blogOps.getArticles(this.token, domain, params);
  }

  async getArticle(articleId: string): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.blogOps.getArticle(this.token, domain, articleId);
  }

  async createArticle(input: { blogId: string; title: string; body?: string; authorName?: string; tags?: string[]; isPublished?: boolean; seoTitle?: string; seoDescription?: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.blogOps.createArticle(this.token, domain, input);
  }

  async updateArticle(input: { articleId: string; title?: string; body?: string; authorName?: string; tags?: string[]; isPublished?: boolean; seoTitle?: string; seoDescription?: string }): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.blogOps.updateArticle(this.token, domain, input);
  }

  async deleteArticle(articleId: string): Promise<any> {
    const domain = await this.myshopifyDomain();
    return this.blogOps.deleteArticle(this.token, domain, articleId);
  }

}
