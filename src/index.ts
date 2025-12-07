/**
 * Cloudflare Worker for serving inline JS/CSS as hosted resources.
 *
 * Converts base64-encoded content in the URL path to proper HTTP responses
 * with correct MIME types, enabling AI assistants to inject custom code
 * into Home Assistant dashboards.
 *
 * URL format: https://ha-mcp-resources.workers.dev/{base64_content}?type=module|js|css
 */

export interface Env {
  ENVIRONMENT: string;
}

const CONTENT_TYPES: Record<string, string> = {
  module: "application/javascript; charset=utf-8",
  js: "application/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
};

const CACHE_MAX_AGE = 31536000; // 1 year - content is immutable (URL = content hash)

export default {
  async fetch(request: Request, _env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.slice(1); // Remove leading slash

    // Handle root/empty path
    if (!path) {
      return new Response(
        JSON.stringify({
          service: "ha-mcp-resources",
          usage: "/{base64_content}?type=module|js|css",
          docs: "https://github.com/homeassistant-ai/ha-mcp-worker",
        }),
        {
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Get resource type from query param
    const resourceType = url.searchParams.get("type") || "module";

    if (!CONTENT_TYPES[resourceType]) {
      return new Response(
        JSON.stringify({
          error: "Invalid type parameter",
          valid_types: Object.keys(CONTENT_TYPES),
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Decode base64 content
    let decoded: string;
    try {
      // Handle URL-safe base64 (replace - with + and _ with /)
      const standardBase64 = path.replace(/-/g, "+").replace(/_/g, "/");
      decoded = atob(standardBase64);
    } catch {
      return new Response(
        JSON.stringify({
          error: "Invalid base64 encoding",
          hint: "Content must be URL-safe base64 encoded",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    // Return the decoded content with appropriate headers
    return new Response(decoded, {
      headers: {
        "Content-Type": CONTENT_TYPES[resourceType],
        "Cache-Control": `public, max-age=${CACHE_MAX_AGE}, immutable`,
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
};
