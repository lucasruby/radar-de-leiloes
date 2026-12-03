/**
 * Universal Image Handler - Vercel Blob Version
 * Download, otimização e upload para Vercel Blob (persistente na Vercel)
 */

import { chromium, type Page } from "playwright";
import { put, del, head } from "@vercel/blob";
import type { ImageConfig, Logger } from "./types";

interface BlobImage {
  url: string;
  pathname: string;
  contentType: string;
  size: number;
  uploadedAt: number;
}

export class ImageHandler {
  private config: Required<ImageConfig>;
  private cache: Map<string, BlobImage> = new Map();
  private logger?: Logger;
  private blobToken: string;

  constructor(config: ImageConfig, logger?: Logger) {
    this.config = {
      cacheDir: config.cacheDir || ".cache/images",
      maxSizeBytes: config.maxSizeBytes || 10 * 1024 * 1024,
      allowedFormats: config.allowedFormats || ["jpg", "jpeg", "png", "webp"],
      parallelDownloads: config.parallelDownloads || 3,
      timeoutMs: config.timeoutMs || 15000,
      placeholderUrl: config.placeholderUrl || "",
      optimize: config.optimize || { maxWidth: 1920, maxHeight: 1080, quality: 80, format: "webp" },
    };
    this.logger = logger;
    this.blobToken = process.env.BLOB_READ_WRITE_TOKEN || "";

    // On Vercel, @vercel/blob uses OIDC automatically when Blob store is connected
    // So we don't strictly need the token in production
    const isVercel = process.env.VERCEL === "1";
    if (!this.blobToken && !isVercel) {
      this.logger?.warn("BLOB_READ_WRITE_TOKEN não configurado - imagens não serão persistidas na Vercel Blob");
    }
  }

  /** Gera hash da URL para nome de arquivo */
  private hashUrl(url: string): string {
    let hash = 0;
    for (let i = 0; i < url.length; i++) {
      hash = ((hash << 5) - hash) + url.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash).toString(36);
  }

  /** Extrai extensão da URL ou Content-Type */
  private getExtension(url: string, mimeType?: string): string {
    const urlExt = url.split("?")[0].split(".").pop()?.toLowerCase() || "";
    if (this.config.allowedFormats.includes(urlExt)) return urlExt;

    if (mimeType) {
      const mimeExt = mimeType.split("/")[1];
      if (this.config.allowedFormats.includes(mimeExt)) return mimeExt;
    }

    return "jpg";
  }

  /** Baixa uma única imagem */
  async downloadImage(url: string, page?: Page): Promise<Buffer | null> {
    try {
      let buffer: Buffer;
      let mimeType = "image/jpeg";

      if (page) {
        const response = await page.request.get(url, {
          timeout: this.config.timeoutMs,
        });

        if (!response.ok()) {
          throw new Error(`HTTP ${response.status()}`);
        }

        buffer = await response.body();
        mimeType = response.headers()["content-type"] || "image/jpeg";
      } else {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
          },
        });

        clearTimeout(timeout);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        buffer = Buffer.from(await response.arrayBuffer());
        mimeType = response.headers.get("content-type") || "image/jpeg";
      }

      if (buffer.length > this.config.maxSizeBytes) {
        throw new Error(`Imagem muito grande: ${buffer.length} bytes`);
      }

      const ext = this.getExtension(url, mimeType);
      if (!this.config.allowedFormats.includes(ext)) {
        throw new Error(`Formato não permitido: ${ext}`);
      }

      return buffer;
    } catch (error) {
      this.logger?.warn("Falha ao baixar imagem", { url, error: String(error) });
      return null;
    }
  }

  /** Upload para Vercel Blob */
  async uploadToBlob(buffer: Buffer, originalUrl: string, mimeType: string): Promise<string | null> {
    // Read credentials at call time to ensure dotenv has loaded
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN || "";
    const oidcToken = process.env.VERCEL_OIDC_TOKEN || "";
    const storeId = process.env.BLOB_STORE_ID || "";
    const isVercel = process.env.VERCEL === "1";

    const useOidc = !!(oidcToken && storeId);
    console.log(`[ImageHandler] uploadToBlob called: useOidc=${useOidc}, hasToken=${!!blobToken}, isVercel=${isVercel}, url=${originalUrl.substring(0, 50)}...`);

    // On Vercel, @vercel/blob uses OIDC automatically when Blob store is connected
    // For local dev, use OIDC token if available, otherwise fall back to read-write token
    if (!useOidc && !blobToken && !isVercel) {
      console.log(`[ImageHandler] No blob credentials, skipping upload`);
      this.logger?.debug("Credenciais Blob não configuradas, pulando upload", { url: originalUrl });
      return null;
    }

    try {
      const ext = this.getExtension(originalUrl, mimeType);
      const filename = `${this.hashUrl(originalUrl)}.${ext}`;
      const pathname = `lots/${filename}`;

      // Build options for head/put - use OIDC when available
      const baseOptions: any = {
        access: "public",
        contentType: mimeType,
        addRandomSuffix: false,
      };

      if (useOidc) {
        baseOptions.oidcToken = oidcToken;
        baseOptions.storeId = storeId;
      } else if (blobToken) {
        baseOptions.token = blobToken;
      }

      // Verifica se já existe no Blob
      try {
        const existing = await head(pathname, baseOptions);
        if (existing) {
          console.log(`[ImageHandler] Image already exists in Blob: ${existing.url}`);
          this.logger?.debug("Imagem já existe no Blob", { url: existing.url });
          return existing.url;
        }
      } catch (e) {
        console.log(`[ImageHandler] Image not in Blob, will upload: ${e}`);
        // Não existe, continua para upload
      }

      console.log(`[ImageHandler] Uploading to Blob: ${pathname}`);
      const blob = await put(pathname, buffer, baseOptions);
      console.log(`[ImageHandler] Upload successful: ${blob.url}`);

      // Cache em memória
      this.cache.set(originalUrl, {
        url: blob.url,
        pathname: blob.pathname,
        contentType: mimeType,
        size: buffer.length,
        uploadedAt: Date.now(),
      });

      this.logger?.debug("Imagem subida para Vercel Blob", { url: blob.url, size: buffer.length });
      return blob.url;
    } catch (error) {
      this.logger?.warn("Falha ao subir para Vercel Blob", { url: originalUrl, error: String(error) });
      return null;
    }
  }

  /** Processa imagem completa: download + upload para Blob */
  async processImage(url: string, page?: Page): Promise<string | null> {
    // Verifica cache em memória
    const cached = this.cache.get(url);
    if (cached) {
      return cached.url;
    }

    const buffer = await this.downloadImage(url, page);
    if (!buffer) return null;

    // Determina mime type
    let mimeType = "image/jpeg";
    try {
      const sharp = await import("sharp").catch(() => null);
      if (sharp) {
        const metadata = await sharp.default(buffer).metadata();
        mimeType = `image/${metadata.format || "jpeg"}`;
      }
    } catch {
      // ignora
    }

    // Otimiza se sharp disponível
    let finalBuffer = buffer;
    try {
      const sharp = await import("sharp").catch(() => null);
      if (sharp && this.config.optimize) {
        finalBuffer = await sharp.default(buffer)
          .resize(this.config.optimize.maxWidth, this.config.optimize.maxHeight, {
            fit: "inside",
            withoutEnlargement: true,
          })
          .toFormat(this.config.optimize.format || "webp", { quality: this.config.optimize.quality || 80 })
          .toBuffer();
      }
    } catch {
      // usa buffer original
    }

    // Upload para Blob
    const blobUrl = await this.uploadToBlob(finalBuffer, url, mimeType);
    return blobUrl;
  }

  /** Processa múltiplas imagens em paralelo */
  async processImages(urls: string[], page?: Page): Promise<Map<string, string | null>> {
    const results = new Map<string, string | null>();
    const queue = [...urls];
    const running = new Set<Promise<void>>();

    const worker = async () => {
      while (queue.length > 0) {
        const url = queue.shift()!;
        try {
          const blobUrl = await this.processImage(url, page);
          results.set(url, blobUrl);
        } catch (e) {
          results.set(url, null);
        }
      }
    };

    for (let i = 0; i < Math.min(this.config.parallelDownloads, urls.length); i++) {
      running.add(worker());
    }

    await Promise.all(running);
    return results;
  }

  /** Gera placeholder SVG se imagem falhar */
  generatePlaceholder(width = 400, height = 300, text = "Sem imagem"): string {
    return `data:image/svg+xml,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
        <rect width="100%" height="100%" fill="#e5e7eb"/>
        <text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="system-ui" font-size="16" fill="#9ca3af">${text}</text>
      </svg>
    `)}`;
  }

  /** Obtém URL final (Blob ou placeholder) */
  async getImageUrl(originalUrl: string, page?: Page): Promise<string> {
    const blobUrl = await this.processImage(originalUrl, page);
    if (blobUrl) return blobUrl;
    return this.generatePlaceholder();
  }

  /** Deleta imagem do Blob */
  async deleteImage(url: string): Promise<boolean> {
    const isVercel = process.env.VERCEL === "1";
    const blobToken = process.env.BLOB_READ_WRITE_TOKEN || "";
    const oidcToken = process.env.VERCEL_OIDC_TOKEN || "";
    const storeId = process.env.BLOB_STORE_ID || "";
    const useOidc = !!(oidcToken && storeId);

    if (!useOidc && !blobToken && !isVercel) return false;

    const cached = this.cache.get(url);
    if (!cached) return false;

    try {
      const delOptions: any = {};
      if (useOidc) {
        delOptions.oidcToken = oidcToken;
        delOptions.storeId = storeId;
      } else if (blobToken) {
        delOptions.token = blobToken;
      }
      await del(cached.pathname, delOptions);
      this.cache.delete(url);
      this.logger?.debug("Imagem deletada do Blob", { pathname: cached.pathname });
      return true;
    } catch (error) {
      this.logger?.warn("Falha ao deletar do Blob", { error: String(error) });
      return false;
    }
  }

  /** Estatísticas */
  getStats(): { count: number; totalSize: number } {
    let totalSize = 0;
    for (const entry of this.cache.values()) {
      totalSize += entry.size;
    }
    return { count: this.cache.size, totalSize };
  }
}

/** Instância singleton */
let defaultHandler: ImageHandler | null = null;

export function getDefaultImageHandler(config?: ImageConfig, logger?: Logger): ImageHandler {
  if (!defaultHandler && config) {
    defaultHandler = new ImageHandler(config, logger);
  }
  if (!defaultHandler) {
    defaultHandler = new ImageHandler({}, logger);
  }
  return defaultHandler;
}