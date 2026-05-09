import { gql } from "graphql-request";
import { BaseRequestHandler } from "../requests/BaseRequestHandler.js";
import { ShopifyInputError } from "../ShopifyClientPort.js";

export class BlogOperations extends BaseRequestHandler {
  async getBlogs(
    accessToken: string,
    shop: string,
    limit = 50,
    after?: string
  ): Promise<any> {
    const myshopifyDomain = shop;
    const query = gql`
      query blogs($first: Int!, $after: String) {
        blogs(first: $first, after: $after) {
          nodes { id title handle }
          pageInfo { hasNextPage endCursor }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query,
      variables: { first: limit, after },
    });
    return { blogs: res.data.data.blogs.nodes, pageInfo: res.data.data.blogs.pageInfo };
  }

  async getArticles(
    accessToken: string,
    shop: string,
    params: { blogId?: string; first?: number; after?: string; query?: string; sortKey?: string; reverse?: boolean }
  ): Promise<any> {
    const myshopifyDomain = shop;
    let queryFilter = params.query || "";
    if (params.blogId) {
      const blogGid = params.blogId.startsWith("gid://") ? params.blogId : `gid://shopify/Blog/${params.blogId}`;
      queryFilter = queryFilter ? `${queryFilter} AND blog_id:${blogGid}` : `blog_id:${blogGid}`;
    }
    const query = gql`
      query articles($first: Int!, $after: String, $query: String, $sortKey: ArticleSortKeys, $reverse: Boolean) {
        articles(first: $first, after: $after, query: $query, sortKey: $sortKey, reverse: $reverse) {
          nodes { id title handle publishedAt blog { id title } }
          pageInfo { hasNextPage endCursor }
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query,
      variables: { first: params.first || 50, after: params.after, query: queryFilter || undefined, sortKey: params.sortKey, reverse: params.reverse },
    });
    return { articles: res.data.data.articles.nodes, pageInfo: res.data.data.articles.pageInfo };
  }

  async getArticle(
    accessToken: string,
    shop: string,
    articleId: string
  ): Promise<any> {
    const myshopifyDomain = shop;
    const articleGid = articleId.startsWith("gid://") ? articleId : `gid://shopify/Article/${articleId}`;
    const query = gql`
      query article($id: ID!) {
        article(id: $id) {
          id title handle body summary tags isPublished publishedAt
          metafields(first: 10, namespace: "global") { nodes { key value } }
          author { name }
          blog { id title }
          image { url altText }
          createdAt updatedAt
        }
      }
    `;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query,
      variables: { id: articleGid },
    });
    const article = res.data.data.article;
    if (article?.metafields?.nodes) {
      const mf = article.metafields.nodes;
      article.seoTitle = mf.find((m: any) => m.key === "title_tag")?.value ?? null;
      article.seoDescription = mf.find((m: any) => m.key === "description_tag")?.value ?? null;
    }
    return { article };
  }

  async createArticle(
    accessToken: string,
    shop: string,
    input: { blogId: string; title: string; body?: string; authorName?: string; tags?: string[]; isPublished?: boolean; publishDate?: string; summary?: string; handle?: string; imageUrl?: string; imageAltText?: string; seoTitle?: string; seoDescription?: string }
  ): Promise<any> {
    const myshopifyDomain = shop;
    const mutation = gql`
      mutation articleCreate($article: ArticleCreateInput!) {
        articleCreate(article: $article) {
          article { id title handle publishedAt }
          userErrors { field message }
        }
      }
    `;
    const blogGid = input.blogId.startsWith("gid://") ? input.blogId : `gid://shopify/Blog/${input.blogId}`;
    const articleInput: Record<string, any> = { blogId: blogGid, title: input.title };
    if (input.body) articleInput.body = input.body;
    if (input.authorName) articleInput.author = { name: input.authorName };
    if (input.tags) articleInput.tags = input.tags;
    if (input.isPublished !== undefined) articleInput.isPublished = input.isPublished;
    if (input.publishDate) articleInput.publishDate = input.publishDate;
    if (input.summary) articleInput.summary = input.summary;
    if (input.handle) articleInput.handle = input.handle;
    if (input.imageUrl) articleInput.image = { url: input.imageUrl, ...(input.imageAltText && { altText: input.imageAltText }) };
    if (input.seoTitle !== undefined || input.seoDescription !== undefined) {
      const seoMetafields = [];
      if (input.seoTitle !== undefined) seoMetafields.push({ namespace: "global", key: "title_tag", value: input.seoTitle, type: "single_line_text_field" });
      if (input.seoDescription !== undefined) seoMetafields.push({ namespace: "global", key: "description_tag", value: input.seoDescription, type: "single_line_text_field" });
      articleInput.metafields = seoMetafields;
    }
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: mutation,
      variables: { article: articleInput },
    });
    const result = res.data.data.articleCreate;
    if (result.userErrors.length > 0) {
      throw new ShopifyInputError({ message: `Failed to create article: ${result.userErrors.map((e: any) => e.message).join(", ")}` });
    }
    return { article: result.article, userErrors: result.userErrors };
  }

  async updateArticle(
    accessToken: string,
    shop: string,
    input: { articleId: string; title?: string; body?: string; authorName?: string; tags?: string[]; isPublished?: boolean; summary?: string; handle?: string; imageUrl?: string; imageAltText?: string; seoTitle?: string; seoDescription?: string }
  ): Promise<any> {
    const myshopifyDomain = shop;
    const mutation = gql`
      mutation articleUpdate($id: ID!, $article: ArticleUpdateInput!) {
        articleUpdate(id: $id, article: $article) {
          article { id title handle }
          userErrors { field message }
        }
      }
    `;
    const articleGid = input.articleId.startsWith("gid://") ? input.articleId : `gid://shopify/Article/${input.articleId}`;
    const articleInput: Record<string, any> = {};
    if (input.title) articleInput.title = input.title;
    if (input.body) articleInput.body = input.body;
    if (input.authorName) articleInput.author = { name: input.authorName };
    if (input.tags) articleInput.tags = input.tags;
    if (input.isPublished !== undefined) articleInput.isPublished = input.isPublished;
    if (input.summary) articleInput.summary = input.summary;
    if (input.handle) articleInput.handle = input.handle;
    if (input.imageUrl) articleInput.image = { url: input.imageUrl, ...(input.imageAltText && { altText: input.imageAltText }) };
    if (input.seoTitle !== undefined || input.seoDescription !== undefined) {
      const seoMetafields = [];
      if (input.seoTitle !== undefined) seoMetafields.push({ namespace: "global", key: "title_tag", value: input.seoTitle, type: "single_line_text_field" });
      if (input.seoDescription !== undefined) seoMetafields.push({ namespace: "global", key: "description_tag", value: input.seoDescription, type: "single_line_text_field" });
      articleInput.metafields = seoMetafields;
    }
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: mutation,
      variables: { id: articleGid, article: articleInput },
    });
    const result = res.data.data.articleUpdate;
    if (result.userErrors.length > 0) {
      throw new ShopifyInputError({ message: `Failed to update article: ${result.userErrors.map((e: any) => e.message).join(", ")}` });
    }
    return { article: result.article, userErrors: result.userErrors };
  }

  async deleteArticle(
    accessToken: string,
    shop: string,
    articleId: string
  ): Promise<any> {
    const myshopifyDomain = shop;
    const mutation = gql`
      mutation articleDelete($id: ID!) {
        articleDelete(id: $id) {
          deletedArticleId
          userErrors { field message }
        }
      }
    `;
    const articleGid = articleId.startsWith("gid://") ? articleId : `gid://shopify/Article/${articleId}`;
    const res = await this.shopifyGraphqlRequest<any>({
      url: `https://${myshopifyDomain}/admin/api/${this.SHOPIFY_API_VERSION}/graphql.json`,
      accessToken,
      query: mutation,
      variables: { id: articleGid },
    });
    const result = res.data.data.articleDelete;
    if (result.userErrors.length > 0) {
      throw new ShopifyInputError({ message: `Failed to delete article: ${result.userErrors.map((e: any) => e.message).join(", ")}` });
    }
    return { deletedArticleId: result.deletedArticleId, userErrors: result.userErrors };
  }
}
