import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import {
  CustomError,
  getGraphqlShopifyUserError,
  CreateBasicDiscountCodeInput,
  CreateBasicDiscountCodeResponse,
  CreatePriceRuleInput,
  CreatePriceRuleResponse,
  CreateDiscountCodeResponse,
  GetPriceRuleInput,
  GetPriceRuleResponse,
} from "../ShopifyClientPort.js";

type GetDomainFn = (accessToken: string, shop: string) => Promise<string>;

export class DiscountOperations extends BaseRequestHandler {
  async checkSubscriptionEligibility(accessToken: string, myshopifyDomain: string): Promise<boolean> {
    const graphqlQuery = gql`
      query CheckSubscriptionEligibility {
        shop { features { eligibleForSubscriptions sellsSubscriptions } }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
    });
    return (
      res.data.data.shop.features.eligibleForSubscriptions &&
      res.data.data.shop.features.sellsSubscriptions
    );
  }

  async createBasicDiscountCode(
    accessToken: string,
    shop: string,
    discountInput: CreateBasicDiscountCodeInput,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<CreateBasicDiscountCodeResponse> {
    if (discountInput.valueType === "percentage" && (discountInput.value < 0 || discountInput.value > 1)) {
      throw new CustomError("Invalid input: percentage value must be between 0 and 1", "InvalidInputError", {
        contextData: { discountInput, shop },
      });
    }
    if (discountInput.valueType === "fixed_amount" && discountInput.value <= 0) {
      throw new CustomError("Invalid input: fixed_amount value must be greater than 0", "InvalidInputError", {
        contextData: { discountInput, shop },
      });
    }
    const myShopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const isEligibleForSubscription = await this.checkSubscriptionEligibility(accessToken, myShopifyDomain);
    const graphqlQuery = gql`
      mutation discountCodeBasicCreate($basicCodeDiscount: DiscountCodeBasicInput!) {
        discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
          codeDiscountNode {
            id
            codeDiscount {
              ... on DiscountCodeBasic {
                title codes(first: 10) { nodes { code } }
                startsAt endsAt appliesOncePerCustomer
                customerSelection { ... on DiscountCustomerAll { allCustomers } }
                customerGets {
                  appliesOnOneTimePurchase appliesOnSubscription
                  value {
                    ... on DiscountPercentage { percentage }
                    ... on DiscountAmount { amount { amount currencyCode } appliesOnEachItem }
                  }
                  items { ... on AllDiscountItems { allItems } }
                }
              }
            }
          }
          userErrors { field code message }
        }
      }
    `;
    const variables = {
      basicCodeDiscount: {
        title: discountInput.title,
        code: discountInput.code,
        startsAt: discountInput.startsAt,
        endsAt: discountInput.endsAt,
        customerSelection: { all: true },
        customerGets: {
          appliesOnOneTimePurchase: isEligibleForSubscription ? true : undefined,
          appliesOnSubscription: isEligibleForSubscription ? true : undefined,
          value: {
            percentage: discountInput.valueType === "percentage" ? discountInput.value : undefined,
            discountAmount:
              discountInput.valueType === "fixed_amount"
                ? { amount: discountInput.value, appliesOnEachItem: false }
                : undefined,
          },
          items: {
            all: discountInput.excludeCollectionIds.length === 0 && discountInput.includeCollectionIds.length === 0,
            collections:
              discountInput.includeCollectionIds.length || discountInput.excludeCollectionIds.length
                ? {
                    add: discountInput.includeCollectionIds.map(id => `gid://shopify/Collection/${id}`),
                    remove: discountInput.excludeCollectionIds.map(id => `gid://shopify/Collection/${id}`),
                  }
                : undefined,
          },
        },
        appliesOncePerCustomer: discountInput.appliesOncePerCustomer,
        recurringCycleLimit: isEligibleForSubscription
          ? discountInput.valueType === "fixed_amount" ? 1 : null
          : undefined,
        usageLimit: discountInput.usageLimit,
        combinesWith: {
          productDiscounts: discountInput.combinesWith.productDiscounts,
          orderDiscounts: discountInput.combinesWith.orderDiscounts,
          shippingDiscounts: discountInput.combinesWith.shippingDiscounts,
        },
      },
    };
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myShopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables,
    });
    const id = res.data.data.discountCodeBasicCreate.codeDiscountNode.id;
    const codeDiscount =
      res.data.data.discountCodeBasicCreate.codeDiscountNode.codeDiscount.codes.nodes[0];
    const userErrors = res.data.data.discountCodeBasicCreate.userErrors;
    if (userErrors.length > 0) {
      throw getGraphqlShopifyUserError(userErrors, { shop, discountInput });
    }
    return { id, code: codeDiscount.code };
  }

  async deleteBasicDiscountCode(
    accessToken: string,
    shop: string,
    discountCodeId: string,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<void> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      mutation discountCodeDelete($id: ID!) {
        discountCodeDelete(id: $id) {
          deletedCodeDiscountId
          userErrors { field code message }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { id: discountCodeId },
    });
    const userErrors = res.data.data.discountCodeDelete.userErrors;
    if (userErrors.length > 0) {
      throw getGraphqlShopifyUserError(userErrors, { shop, discountCodeId });
    }
  }

  async createPriceRule(
    accessToken: string,
    shop: string,
    priceRuleInput: CreatePriceRuleInput,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<CreatePriceRuleResponse> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      mutation priceRuleCreate($priceRule: PriceRuleInput!) {
        priceRuleCreate(priceRule: $priceRule) {
          priceRule { id }
          priceRuleDiscountCode { id code }
          priceRuleUserErrors { field message }
          userErrors { field message }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: {
        priceRule: {
          title: priceRuleInput.title,
          allocationMethod: priceRuleInput.allocationMethod,
          target: priceRuleInput.targetType,
          value:
            priceRuleInput.valueType === "fixed_amount"
              ? { fixedAmountValue: priceRuleInput.value }
              : { percentageValue: parseFloat(priceRuleInput.value) },
          validityPeriod: { start: priceRuleInput.startsAt, end: priceRuleInput.endsAt },
          usageLimit: priceRuleInput.usageLimit,
          customerSelection: { forAllCustomers: true },
          itemEntitlements: {
            collectionIds: priceRuleInput.entitledCollectionIds.map(id => `gid://shopify/Collection/${id}`),
            targetAllLineItems: priceRuleInput.entitledCollectionIds.length === 0,
          },
          combinesWith: { productDiscounts: true, orderDiscounts: false, shippingDiscounts: true },
        },
      },
    });
    const priceRule = res.data.data.priceRuleCreate.priceRule;
    const userErrors = res.data.data.priceRuleCreate.userErrors;
    if (userErrors.length > 0) {
      throw getGraphqlShopifyUserError(userErrors, { shop, priceRuleInput });
    }
    return { id: priceRule.id };
  }

  async createDiscountCode(
    accessToken: string,
    shop: string,
    code: string,
    priceRuleId: string,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<CreateDiscountCodeResponse> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      mutation priceRuleDiscountCodeCreate($priceRuleId: ID!, $code: String!) {
        priceRuleDiscountCodeCreate(priceRuleId: $priceRuleId, code: $code) {
          priceRuleUserErrors { field message code }
          priceRule { id title }
          priceRuleDiscountCode { id code usageCount }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { priceRuleId, code },
    });
    const discountCode = res.data.data.priceRuleDiscountCodeCreate.priceRuleDiscountCode;
    const userErrors = res.data.data.priceRuleDiscountCodeCreate.priceRuleUserErrors;
    if (userErrors.length > 0) {
      throw getGraphqlShopifyUserError(userErrors, { shop, code, priceRuleId });
    }
    return { id: priceRuleId, priceRuleId, code: discountCode.code, usageCount: discountCode.usageCount };
  }

  async deletePriceRule(
    accessToken: string,
    shop: string,
    priceRuleId: string,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<void> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    await this.shopifyHTTPRequest({
      method: "DELETE",
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/price_rules/${priceRuleId}.json`,
      accessToken,
    });
  }

  async deleteDiscountCode(
    accessToken: string,
    shop: string,
    priceRuleId: string,
    discountCodeId: string,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<void> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    await this.shopifyHTTPRequest({
      method: "DELETE",
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/price_rules/${priceRuleId}/discount_codes/${discountCodeId}.json`,
      accessToken,
    });
  }

  async getPriceRule(
    accessToken: string,
    shop: string,
    priceRuleInput: GetPriceRuleInput,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<GetPriceRuleResponse> {
    const myShopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      query priceRules($query: String) {
        priceRules(first: 250, query: $query) {
          nodes { id title status }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myShopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: priceRuleInput,
    });
    return res.data.data;
  }
}
