#!/usr/bin/env node

import { config } from "dotenv";
import { z } from "zod";
import { createShopifyTools } from "./shopifyTools.js";

config();

async function main(): Promise<void> {
  const accessToken = process.env.SHOPIFY_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error("SHOPIFY_ACCESS_TOKEN is required (env var or .env file)");
  }

  const domain = process.env.MYSHOPIFY_DOMAIN;
  if (!domain) {
    throw new Error("MYSHOPIFY_DOMAIN is required (env var or .env file)");
  }

  const tools = createShopifyTools(accessToken, domain);
  const toolMap = new Map(tools.map(t => [t.name, t]));

  const [, , command, arg] = process.argv;

  if (!command || command === "--help" || command === "-h") {
    printUsage();
    return;
  }

  if (command === "list") {
    for (const tool of tools) {
      console.log(`${tool.name.padEnd(35)} ${tool.description}`);
    }
    return;
  }

  if (command === "schema") {
    if (!arg) throw new Error("Usage: shopify-cli schema <tool-name>");
    const tool = toolMap.get(arg);
    if (!tool) throw new Error(`Unknown tool: "${arg}". Run \`shopify-cli list\` to see available tools.`);
    console.log(`Input schema for ${tool.name}:\n`);
    printSchema(tool.inputSchema);
    return;
  }

  const tool = toolMap.get(command);
  if (!tool) throw new Error(`Unknown tool: "${command}". Run \`shopify-cli list\` to see available tools.`);

  const input = await resolveInput(arg, command);

  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues.map(i => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid input:\n${issues}`);
  }

  const result = await tool.run(parsed.data);
  console.log(result);
}

/**
 * Resolve JSON input from either an inline arg or piped stdin.
 * Stdin is used for payloads containing HTML or other content that
 * would break shell quoting (e.g. `shopify-cli update-article < payload.json`).
 */
async function resolveInput(arg: string | undefined, command: string): Promise<Record<string, unknown>> {
  if (arg) {
    try {
      return JSON.parse(arg) as Record<string, unknown>;
    } catch {
      throw new Error(
        `Invalid JSON argument.\n` +
        `Tip: for payloads containing HTML or long strings, pipe via stdin:\n` +
        `  shopify-cli ${command} < payload.json`
      );
    }
  }

  if (!process.stdin.isTTY) {
    const raw = await readStdin();
    if (raw.trim()) {
      try {
        return JSON.parse(raw) as Record<string, unknown>;
      } catch {
        throw new Error("Invalid JSON received from stdin.");
      }
    }
  }

  return {};
}

function readStdin(): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    process.stdin.on("data", (chunk: Buffer) => chunks.push(chunk));
    process.stdin.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    process.stdin.on("error", reject);
  });
}

main().catch(err => {
  console.error("Error:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});

// ── helpers ────────────────────────────────────────────────────────────────

function printSchema(schema: z.ZodTypeAny): void {
  if (!(schema instanceof z.ZodObject)) {
    console.log("  (no input required)");
    return;
  }
  const shape = schema.shape as Record<string, z.ZodTypeAny>;
  const rows: string[] = [];
  for (const [key, field] of Object.entries(shape)) {
    const { typeName, optional, defaultVal, description, enumValues } = introspect(field);
    const typeStr = enumValues ? `enum(${enumValues.join("|")})` : typeName;
    const optStr = optional ? "?" : " ";
    const defStr = defaultVal !== undefined ? ` = ${JSON.stringify(defaultVal)}` : "";
    const descStr = description ? `  — ${description}` : "";
    rows.push(`  ${key.padEnd(25)} ${typeStr}${optStr}${defStr}${descStr}`);
  }
  console.log(rows.join("\n"));
}

function introspect(field: z.ZodTypeAny): {
  typeName: string;
  optional: boolean;
  defaultVal: unknown;
  description: string | undefined;
  enumValues: string[] | undefined;
} {
  let optional = false;
  let defaultVal: unknown = undefined;
  const description = field.description;

  if (field instanceof z.ZodOptional) {
    optional = true;
    field = field.unwrap();
  }
  if (field instanceof z.ZodDefault) {
    optional = true;
    defaultVal = field._def.defaultValue();
    field = field._def.innerType as z.ZodTypeAny;
  }
  if (field instanceof z.ZodOptional) {
    optional = true;
    field = field.unwrap();
  }

  let typeName = (field._def as { typeName: string }).typeName.replace("Zod", "").toLowerCase();
  let enumValues: string[] | undefined;

  if (field instanceof z.ZodEnum) {
    typeName = "enum";
    enumValues = field.options as string[];
  } else if (field instanceof z.ZodArray) {
    const inner = introspect(field.element);
    typeName = `${inner.typeName}[]`;
  }

  return { typeName, optional, defaultVal, description, enumValues };
}

function printUsage(): void {
  console.log(`
Shopify CLI — interact with your Shopify store from the command line.

Usage:
  shopify-cli list                         List all available tools
  shopify-cli schema <tool-name>           Show input fields for a tool
  shopify-cli <tool-name> '<json>'         Run a tool with inline JSON input
  shopify-cli <tool-name> < payload.json   Run a tool with JSON piped from a file
  shopify-cli <tool-name>                  Run a tool with no input

Config (.env file or environment variables):
  SHOPIFY_ACCESS_TOKEN   (required)
  MYSHOPIFY_DOMAIN       (required)

Examples:
  shopify-cli get-products '{"searchTitle": "leather", "limit": 50}'
  shopify-cli get-orders '{"first": 10, "sortKey": "CREATED_AT", "reverse": true}'
  shopify-cli update-product '{"productId": "gid://shopify/Product/123", "status": "draft"}'

  # For payloads containing HTML or long strings, use stdin to avoid shell escaping issues:
  shopify-cli update-article < payload.json
  echo '{"articleId": "gid://shopify/Article/123"}' | shopify-cli get-article
`.trim());
}
