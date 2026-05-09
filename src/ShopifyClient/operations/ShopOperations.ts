import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import { LoadStorefrontsResponse, ShopResponse } from "../ShopifyClientPort.js";

export class ShopOperations extends BaseRequestHandler {
  async loadShop(accessToken: string, shop: string): Promise<LoadStorefrontsResponse> {
    const res = await this.shopifyHTTPRequest<LoadStorefrontsResponse>({
      method: "GET",
      url: `https://${shop}/admin/api/${this.SHOPIFY_API_VERSION}/shop.json`,
      accessToken,
    });
    return res.data;
  }

  async loadShopDetail(
    accessToken: string,
    shop: string
  ): Promise<ShopResponse> {
    const myshopifyDomain = shop;
    const graphqlQuery = gql`{ shop { shipsToCountries } }`;
    const res = await this.shopifyGraphqlRequest<ShopResponse>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: graphqlQuery,
    });
    return res.data;
  }

  async loadMarkets(
    accessToken: string,
    shop: string
  ): Promise<any> {
    const myshopifyDomain = shop;
    const graphqlQuery = gql`
      {
        markets(first: 100) {
          nodes {
            name enabled
            regions {
              nodes {
                name
                ... on MarketRegionCountry { code __typename }
              }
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
    return res.data;
  }
}
