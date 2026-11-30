import { ImageHandler } from "@/lib/scrapers/universal/image-handler";

test("ImageHandler downloads and caches image from URL", async () => {
  const handler = new ImageHandler({ cacheDir: ".test-cache/images" });
  const result = await handler.downloadImage("https://example.com/test.jpg");
  expect(result).not.toBeNull();
  expect(result).toContain(".test-cache/images/");
});