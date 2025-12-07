import { describe, it, expect } from "vitest";
import { SELF } from "cloudflare:test";

describe("ha-mcp-resources worker", () => {
  describe("root endpoint", () => {
    it("returns service info", async () => {
      const response = await SELF.fetch("https://example.com/");
      expect(response.status).toBe(200);

      const data = await response.json();
      expect(data).toHaveProperty("service", "ha-mcp-resources");
      expect(data).toHaveProperty("usage");
    });
  });

  describe("JavaScript module serving", () => {
    it("decodes and serves JS module with correct content-type", async () => {
      // "console.log('hello');" in base64
      const content = "console.log('hello');";
      const encoded = btoa(content);

      const response = await SELF.fetch(`https://example.com/${encoded}?type=module`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("application/javascript; charset=utf-8");

      const body = await response.text();
      expect(body).toBe(content);
    });

    it("defaults to module type when no type specified", async () => {
      const content = "export default 42;";
      const encoded = btoa(content);

      const response = await SELF.fetch(`https://example.com/${encoded}`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("application/javascript; charset=utf-8");
    });

    it("serves plain JS with type=js", async () => {
      const content = "var x = 1;";
      const encoded = btoa(content);

      const response = await SELF.fetch(`https://example.com/${encoded}?type=js`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("application/javascript; charset=utf-8");
    });
  });

  describe("CSS serving", () => {
    it("decodes and serves CSS with correct content-type", async () => {
      const content = "body { background: red; }";
      const encoded = btoa(content);

      const response = await SELF.fetch(`https://example.com/${encoded}?type=css`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("text/css; charset=utf-8");

      const body = await response.text();
      expect(body).toBe(content);
    });
  });

  describe("URL-safe base64", () => {
    it("handles URL-safe base64 encoding (- and _)", async () => {
      // Content that produces + and / in standard base64
      const content = "test?query=value&other=123";
      const standardBase64 = btoa(content);
      const urlSafeBase64 = standardBase64.replace(/\+/g, "-").replace(/\//g, "_");

      const response = await SELF.fetch(`https://example.com/${urlSafeBase64}?type=js`);
      expect(response.status).toBe(200);

      const body = await response.text();
      expect(body).toBe(content);
    });
  });

  describe("CORS headers", () => {
    it("includes CORS headers for cross-origin access", async () => {
      const encoded = btoa("test");
      const response = await SELF.fetch(`https://example.com/${encoded}`);

      expect(response.headers.get("access-control-allow-origin")).toBe("*");
      expect(response.headers.get("access-control-allow-methods")).toBe("GET, OPTIONS");
    });
  });

  describe("caching", () => {
    it("sets long cache duration (immutable content)", async () => {
      const encoded = btoa("cached content");
      const response = await SELF.fetch(`https://example.com/${encoded}`);

      const cacheControl = response.headers.get("cache-control");
      expect(cacheControl).toContain("max-age=31536000");
      expect(cacheControl).toContain("immutable");
    });
  });

  describe("error handling", () => {
    it("returns 400 for invalid base64", async () => {
      const response = await SELF.fetch("https://example.com/not-valid-base64!!!");
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data).toHaveProperty("error", "Invalid base64 encoding");
    });

    it("returns 400 for invalid type parameter", async () => {
      const encoded = btoa("test");
      const response = await SELF.fetch(`https://example.com/${encoded}?type=invalid`);
      expect(response.status).toBe(400);

      const data = await response.json();
      expect(data).toHaveProperty("error", "Invalid type parameter");
      expect(data).toHaveProperty("valid_types");
    });
  });

  describe("security headers", () => {
    it("includes X-Content-Type-Options nosniff", async () => {
      const encoded = btoa("test");
      const response = await SELF.fetch(`https://example.com/${encoded}`);

      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    });
  });
});
