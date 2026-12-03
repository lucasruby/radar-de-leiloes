import { ImageHandler } from "@/lib/scrapers/universal/image-handler";
import { createServer } from "http";
import { join, sep } from "path";

// Create a simple test image (1x1 pixel PNG)
const testImageBuffer = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

test("ImageHandler downloads and caches image from URL", async () => {
  // Start a simple HTTP server to serve the test image
  const server = createServer((req, res) => {
    if (req.url === "/test.jpg") {
      res.writeHead(200, { "Content-Type": "image/jpeg" });
      res.end(testImageBuffer);
    } else {
      res.writeHead(404);
      res.end();
    }
  });

  await new Promise<void>((resolve) => {
    server.listen(0, () => resolve());
  });

  const port = (server.address() as any).port;
  const testUrl = `http://localhost:${port}/test.jpg`;

  try {
    const handler = new ImageHandler({ cacheDir: ".test-cache/images" });
    const result = await handler.downloadImage(testUrl);
    expect(result).not.toBeNull();
    // Cross-platform path check
    expect(result).toContain(`.test-cache${sep}images${sep}`);
  } finally {
    server.close();
  }
});