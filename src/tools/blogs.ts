import { z } from "zod";
import { ShopifyClient } from "../ShopifyClient/ShopifyClient.js";
import { ShopifyTool } from "../shopifyTools.js";

export function createBlogTools(client: ShopifyClient): ShopifyTool[] {
  return [
    {
      name: "get-blogs",
      description: "Get all blogs in the store",
      inputSchema: z.object({
        limit: z.number().optional().default(10),
      }),
      run: async ({ limit }: { limit?: number }) => {
        const result = await client.getBlogs(limit);
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-articles",
      description: "Get articles from a blog",
      inputSchema: z.object({
        blogId: z.string().optional(),
        first: z.number().optional().default(10),
        after: z.string().optional(),
      }),
      run: async ({ blogId, first, after }: { blogId?: string; first?: number; after?: string }) => {
        const result = await client.getArticles({ blogId, first, after });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "get-article",
      description: "Get a specific article by ID",
      inputSchema: z.object({ articleId: z.string() }),
      run: async ({ articleId }: { articleId: string }) => {
        const result = await client.getArticle(articleId);
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "create-article",
      description: "Create a new blog article",
      inputSchema: z.object({
        blogId: z.string(),
        title: z.string(),
        body: z.string().optional(),
        authorName: z.string().optional(),
        tags: z.array(z.string()).optional(),
        isPublished: z.boolean().optional(),
        seoTitle: z.string().optional(),
        seoDescription: z.string().optional(),
      }),
      run: async ({ blogId, title, body, authorName, tags, isPublished, seoTitle, seoDescription }: {
        blogId: string; title: string; body?: string; authorName?: string; tags?: string[]; isPublished?: boolean; seoTitle?: string; seoDescription?: string;
      }) => {
        const result = await client.createArticle({ blogId, title, body, authorName, tags, isPublished, seoTitle, seoDescription });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "update-article",
      description: "Update an existing blog article",
      inputSchema: z.object({
        articleId: z.string(),
        title: z.string().optional(),
        body: z.string().optional(),
        authorName: z.string().optional(),
        tags: z.array(z.string()).optional(),
        isPublished: z.boolean().optional(),
        seoTitle: z.string().optional(),
        seoDescription: z.string().optional(),
      }),
      run: async ({ articleId, title, body, authorName, tags, isPublished, seoTitle, seoDescription }: {
        articleId: string; title?: string; body?: string; authorName?: string; tags?: string[]; isPublished?: boolean; seoTitle?: string; seoDescription?: string;
      }) => {
        const result = await client.updateArticle({ articleId, title, body, authorName, tags, isPublished, seoTitle, seoDescription });
        return JSON.stringify(result, null, 2);
      },
    },
    {
      name: "delete-article",
      description: "Delete a blog article",
      inputSchema: z.object({ articleId: z.string() }),
      run: async ({ articleId }: { articleId: string }) => {
        const result = await client.deleteArticle(articleId);
        return JSON.stringify(result, null, 2);
      },
    },
  ];
}
