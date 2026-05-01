import Anthropic from "@anthropic-ai/sdk";
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ShopifyTool } from "../shopifyTools.js";

export class AnthropicProvider {
  private client: Anthropic;

  constructor(apiKey: string) {
    this.client = new Anthropic({ apiKey });
  }

  async runQuery(prompt: string, tools: ShopifyTool[], systemPrompt: string): Promise<void> {
    const sdkTools = tools.map(t => betaZodTool({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
      run: t.run as any,
    }));

    const runner = (this.client.beta.messages as any).toolRunner({
      model: "claude-opus-4-6",
      max_tokens: 8096,
      thinking: { type: "adaptive" },
      system: systemPrompt,
      tools: sdkTools,
      messages: [{ role: "user", content: prompt }],
      stream: true,
    });

    for await (const messageStream of runner) {
      for await (const event of messageStream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          process.stdout.write(event.delta.text);
        }
      }
    }
    process.stdout.write("\n\n");
  }
}
