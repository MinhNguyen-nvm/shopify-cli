import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import {
  ShopifyWebhookTopic,
  ShopifyWebhookTopicGraphql,
  ShopifyWebhook,
  getGraphqlShopifyUserError,
} from "../ShopifyClientPort.js";

type GetDomainFn = (accessToken: string, shop: string) => Promise<string>;

export class WebhookOperations extends BaseRequestHandler {
  async subscribeWebhook(
    accessToken: string,
    shop: string,
    callbackUrl: string,
    topic: ShopifyWebhookTopic,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<ShopifyWebhook> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      mutation webhookSubscriptionCreate($topic: WebhookSubscriptionTopic!, $webhookSubscription: WebhookSubscriptionInput!) {
        webhookSubscriptionCreate(topic: $topic webhookSubscription: $webhookSubscription) {
          webhookSubscription {
            id topic
            endpoint { __typename ... on WebhookHttpEndpoint { callbackUrl } }
          }
          userErrors { field message }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: {
        topic: this.mapTopicToGraphqlTopic(topic),
        webhookSubscription: { callbackUrl },
      },
    });
    const ws = res.data.data.webhookSubscriptionCreate.webhookSubscription;
    const userErrors = res.data.data.webhookSubscriptionCreate.userErrors;
    if (userErrors.length > 0) {
      throw getGraphqlShopifyUserError(userErrors, { shop, topic, callbackUrl });
    }
    return {
      id: ws.id,
      topic: this.mapGraphqlTopicToTopic(ws.topic),
      callbackUrl: ws.endpoint.callbackUrl,
    };
  }

  async findWebhookByTopicAndCallbackUrl(
    accessToken: string,
    shop: string,
    callbackUrl: string,
    topic: ShopifyWebhookTopic,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<ShopifyWebhook | null> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      query webhookSubscriptions($topics: [WebhookSubscriptionTopic!], $callbackUrl: URL!) {
        webhookSubscriptions(first: 10 topics: $topics callbackUrl: $callbackUrl) {
          edges {
            node {
              id topic
              endpoint { __typename ... on WebhookHttpEndpoint { callbackUrl } }
            }
          }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { topics: [this.mapTopicToGraphqlTopic(topic)], callbackUrl },
    });
    const edges = res.data.data.webhookSubscriptions.edges;
    if (edges.length === 0) return null;
    const ws = edges[0].node;
    return {
      id: ws.id,
      topic: this.mapGraphqlTopicToTopic(ws.topic),
      callbackUrl: ws.endpoint.callbackUrl,
    };
  }

  async unsubscribeWebhook(
    accessToken: string,
    shop: string,
    webhookId: string,
    getMyShopifyDomainFn?: GetDomainFn
  ): Promise<void> {
    const myshopifyDomain = getMyShopifyDomainFn
      ? await getMyShopifyDomainFn(accessToken, shop)
      : shop;
    const graphqlQuery = gql`
      mutation webhookSubscriptionDelete($id: ID!) {
        webhookSubscriptionDelete(id: $id) {
          userErrors { field message }
          deletedWebhookSubscriptionId
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
      variables: { id: webhookId },
    });
    const userErrors = res.data.data.webhookSubscriptionDelete.userErrors;
    if (userErrors.length > 0) {
      throw getGraphqlShopifyUserError(userErrors, { shop, webhookId });
    }
  }

  private mapGraphqlTopicToTopic(topic: ShopifyWebhookTopicGraphql): ShopifyWebhookTopic {
    switch (topic) {
      case ShopifyWebhookTopicGraphql.ORDERS_UPDATED:
        return ShopifyWebhookTopic.ORDERS_UPDATED;
    }
  }

  private mapTopicToGraphqlTopic(topic: ShopifyWebhookTopic): ShopifyWebhookTopicGraphql {
    switch (topic) {
      case ShopifyWebhookTopic.ORDERS_UPDATED:
        return ShopifyWebhookTopicGraphql.ORDERS_UPDATED;
    }
  }
}
