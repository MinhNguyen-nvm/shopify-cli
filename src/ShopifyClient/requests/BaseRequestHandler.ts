import {
  GeneralShopifyClientError,
  ShopifyAuthorizationError,
  ShopifyClientErrorBase,
  ShopifyInputError,
  ShopifyPaymentError,
  ShopifyRequestError,
  getHttpShopifyError,
  getGraphqlShopifyError,
} from "../ShopifyClientPort.js";
import { SHOPIFY_API_VERSION } from "../shared/constants.js";

export class BaseRequestHandler {
  protected logger = console;
  protected SHOPIFY_API_VERSION = SHOPIFY_API_VERSION;

  async shopifyHTTPRequest<T>({
    method,
    url,
    accessToken,
    params,
    data,
  }: {
    method: "GET" | "POST" | "DELETE" | "PUT";
    url: string;
    accessToken: string;
    params?: Record<string, any>;
    data?: Record<string, any>;
  }): Promise<{ data: T; headers: Headers }> {
    try {
      if (params) {
        const queryParams = new URLSearchParams();
        Object.entries(params).forEach(([key, value]) => {
          if (value !== undefined) {
            queryParams.append(key, String(value));
          }
        });
        url = `${url}${url.includes("?") ? "&" : "?"}${queryParams.toString()}`;
      }

      const response = await fetch(url, {
        method,
        headers: {
          "X-Shopify-Access-Token": accessToken,
          ...(data ? { "Content-Type": "application/json" } : {}),
        },
        ...(data ? { body: JSON.stringify(data) } : {}),
      });

      if (!response.ok) {
        const responseData = await response.json().catch(() => response.statusText);
        const responseError =
          (responseData as any).error ??
          (responseData as any).errors ??
          responseData ??
          response.status;
        throw getHttpShopifyError(responseError, response.status, { url, params, method, data: responseData });
      }

      const responseData = await response.json();
      return { data: responseData, headers: response.headers };
    } catch (error: any) {
      this.handleError(error, { url, params, method });
      throw error;
    }
  }

  async shopifyGraphqlRequest<T>({
    url,
    accessToken,
    query,
    variables,
  }: {
    url: string;
    accessToken: string;
    query: string;
    variables?: Record<string, any>;
  }): Promise<{ data: T; headers: Headers }> {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "X-Shopify-Access-Token": accessToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query, variables }),
      });

      const responseData = await response.json();

      if (!response.ok || (responseData as any)?.errors) {
        const error = new Error("Shopify GraphQL Error");
        throw Object.assign(error, {
          response: { data: responseData, status: response.status },
        });
      }

      return { data: responseData, headers: response.headers };
    } catch (error: any) {
      let shopifyError: ShopifyClientErrorBase;
      if (error.response) {
        const responseError =
          error.response.data.error ??
          error.response.data.errors ??
          error.response.data ??
          error.response.status;
        shopifyError = getGraphqlShopifyError(responseError, error.response.status, {
          url, query, variables, data: error.response.data,
        });
      } else {
        shopifyError = new GeneralShopifyClientError({
          innerError: error,
          contextData: { url, query, variables },
        });
      }
      this.handleError(shopifyError, { url, query, variables });
      throw shopifyError;
    }
  }

  protected handleError(error: any, context: Record<string, any>): void {
    let shopifyError: ShopifyClientErrorBase;
    if (error instanceof ShopifyClientErrorBase) {
      shopifyError = error;
    } else {
      shopifyError = new GeneralShopifyClientError({ innerError: error, contextData: context });
    }

    if (shopifyError instanceof ShopifyRequestError || shopifyError instanceof GeneralShopifyClientError) {
      this.logger.error(shopifyError);
    } else if (
      shopifyError instanceof ShopifyInputError ||
      shopifyError instanceof ShopifyAuthorizationError ||
      shopifyError instanceof ShopifyPaymentError
    ) {
      this.logger.debug(shopifyError);
    } else {
      this.logger.warn(shopifyError);
    }
  }
}
