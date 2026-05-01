#!/usr/bin/env node

import { config } from "dotenv";
import { z } from "zod";
import { createShopifyTools } from "./shopifyTools.js";

// Load .env from current working directory (silently ignored if not present)
config();

const SHOPIFY_ACCESS_TOKEN = process.env.SHOPIFY_ACCESS_TOKEN;
if (!SHOPIFY_ACCESS_TOKEN) {
  console.error("Error: SHOPIFY_ACCESS_TOKEN is required (env var or .env file)");
  process.exit(1);
}

const MYSHOPIFY_DOMAIN = process.env.MYSHOPIFY_DOMAIN;
if (!MYSHOPIFY_DOMAIN) {
  console.error("Error: MYSHOPIFY_DOMAIN is required (env var or .env file)");
  process.exit(1);
}

const tools = createShopifyTools(SHOPIFY_ACCESS_TOKEN, MYSHOPIFY_DOMAIN);
const toolMap = new Map(tools.map(t => [t.name, t]));

const [, , command, arg] = process.argv;

if (!command || command === "--help" || command === "-h") {
  printUsage();
  process.exit(0);
}

if (command === "list") {
  for (const tool of tools) {
    console.log(`${tool.name.padEnd(35)} ${tool.description}`);
  }
  process.exit(0);
}

if (command === "schema") {
  if (!arg) {
    console.error("Usage: shopify-cli schema <tool-name>");
    process.exit(1);
  }
  const tool = toolMap.get(arg);
  if (!tool) {
    console.error(`Unknown tool: "${arg}". Run \`shopify-cli list\` to see available tools.`);
    process.exit(1);
  }
  console.log(`Input schema for ${tool.name}:\n`);
  printSchema(tool.inputSchema);
  process.exit(0);
}

const tool = toolMap.get(command);
if (!tool) {
  console.error(`Unknown tool: "${command}". Run \`shopify-cli list\` to see available tools.`);
  process.exit(1);
}

let input: Record<string, unknown> = {};
if (arg) {
  try {
    input = JSON.parse(arg);
  } catch {
    console.error(`Invalid JSON input: ${arg}`);
    process.exit(1);
  }
}

const parsed = tool.inputSchema.safeParse(input);
if (!parsed.success) {
  console.error("Invalid input:");
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

tool.run(parsed.data)
  .then(result => { console.log(result); })
  .catch(err => {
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
  shopify-cli <tool-name> '<json-input>'   Run a tool with JSON input
  shopify-cli <tool-name> '{}'             Run a tool with no input

Config (.env file or environment variables):
  SHOPIFY_ACCESS_TOKEN   (required)
  MYSHOPIFY_DOMAIN       (required)

Examples:
  shopify-cli get-products '{}'
  shopify-cli get-products '{"searchTitle": "leather", "limit": 50}'
  shopify-cli get-orders '{"first": 10, "sortKey": "CREATED_AT", "reverse": true}'
  shopify-cli get-order '{"orderId": "gid://shopify/Order/123456"}'
  shopify-cli update-product '{"productId": "gid://shopify/Product/123", "status": "draft"}'
  shopify-cli fetch-sales-analytics '{"startDate": "2026-01-01", "endDate": "2026-03-01"}'
`.trim());
}
