/**
 * Universal Image Handler
 * Download, cache, otimização e fallback de imagens
 */

import * as fs from "fs";
import * as path from "path";
import { chromium, type Page } from "playwright";
import type { ImageConfig, Logger } from "./types";

interface CachedImage {
  localPath: string;
  url: string;
  downloadedAt: number;
  size: number;
  mimeType: string;
}

export class ImageHandler {
  private config: Required<ImageConfig>;
  private cache: Map<string, CachedImage> = new Map();
  private logger?: Logger;
  private cacheIndexPath: string;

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
    this.cacheIndexPath = path.join(this.config.cacheDir, "index.json");
    this.loadCacheIndex();
  }

  /** Carrega índice de cache do disco */
  private loadCacheIndex(): void {
    try {
      if (fs.existsSync(this.cacheIndexPath)) {
        const data = JSON.parse(fs.readFileSync(this.cacheIndexPath, "utf-8"));
        for (const [url, entry] of Object.entries(data)) {
          this.cache.set(url, entry as CachedImage);
        }
        this.logger?.debug(`Cache de imagens carregado: ${this.cache.size} entradas`);
      }
    } catch (e) {
      this.logger?.warn("Falha ao carregar cache de imagens", { error: String(e) });
    }
  }

  /** Salva índice de cache no disco */
  private saveCacheIndex(): void {
    try {
      if (!fs.existsSync(this.config.cacheDir)) {
        fs.mkdirSync(this.config.cacheDir, { recursive: true });
      }
      const data = Object.fromEntries(this.cache);
      fs.writeFileSync(this.cacheIndexPath, JSON.stringify(data, null, 2));
    } catch (e) {
      this.logger?.warn("Falha ao salvar cache de imagens", { error: String(e) });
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
  async downloadImage(url: string, page?: Page): Promise<string | null> {
    // Verifica cache
    const cached = this.cache.get(url);
    if (cached && fs.existsSync(cached.localPath)) {
      this.logger?.debug("Imagem servida do cache", { url });
      return cached.localPath;
    }

    try {
      let buffer: Buffer;
      let mimeType = "image/jpeg";

      if (page) {
        // Usa o contexto do Playwright (mantém cookies/sessão)
        const response = await page.request.get(url, {
          timeout: this.config.timeoutMs,
        });

        if (!response.ok()) {
          throw new Error(`HTTP ${response.status()}`);
        }

        buffer = await response.body();
        mimeType = response.headers()["content-type"] || "image/jpeg";
      } else {
        // Fallback: fetch nativo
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

      // Valida tamanho
      if (buffer.length > this.config.maxSizeBytes) {
        throw new Error(`Imagem muito grande: ${buffer.length} bytes`);
      }

      // Valida formato
      const ext = this.getExtension(url, mimeType);
      if (!this.config.allowedFormats.includes(ext)) {
        throw new Error(`Formato não permitido: ${ext}`);
      }

      // Salva arquivo
      const filename = `${this.hashUrl(url)}.${ext}`;
      const localPath = path.join(this.config.cacheDir, filename);

      if (!fs.existsSync(this.config.cacheDir)) {
        fs.mkdirSync(this.config.cacheDir, { recursive: true });
      }

      fs.writeFileSync(localPath, buffer);

      // Atualiza cache
      const entry: CachedImage = {
        localPath,
        url,
        downloadedAt: Date.now(),
        size: buffer.length,
        mimeType,
      };
      this.cache.set(url, entry);
      this.saveCacheIndex();

      this.logger?.debug("Imagem baixada", { url, size: buffer.length, path: localPath });
      return localPath;
    } catch (error) {
      this.logger?.warn("Falha ao baixar imagem", { url, error: String(error) });
      return null;
    }
  }

  /** Baixa múltiplas imagens em paralelo com controle de concorrência */
  async downloadImages(urls: string[], page?: Page): Promise<Map<string, string | null>> {
    const results = new Map<string, string | null>();
    const queue = [...urls];
    const running = new Set<Promise<void>>();

    const worker = async () => {
      while (queue.length > 0) {
        const url = queue.shift()!;
        try {
          const localPath = await this.downloadImage(url, page);
          results.set(url, localPath);
        } catch (e) {
          results.set(url, null);
        }
      }
    };

    // Inicia workers
    for (let i = 0; i < Math.min(this.config.parallelDownloads, urls.length); i++) {
      running.add(worker());
    }

    await Promise.all(running);
    return results;
  }

  /** Otimiza imagem local (redimensiona, converte) - usa Sharp se disponível */
  async optimizeImage(localPath: string): Promise<string> {
    // Tenta usar Sharp se instalado
    try {
      const sharp = await import("sharp").catch(() => null);
      if (!sharp) return localPath;

      const format = this.config.optimize.format || "webp";
      const optimizedPath = localPath.replace(/\.[^.]+$/, `.optimized.${format}`);

      await sharp.default(localPath)
        .resize(this.config.optimize.maxWidth, this.config.optimize.maxHeight, {
          fit: "inside",
          withoutEnlargement: true,
        })
        .toFormat(format, { quality: this.config.optimize.quality || 80 })
        .toFile(optimizedPath);

      // Se otimizado for menor, substitui
      const originalSize = fs.statSync(localPath).size;
      const optimizedSize = fs.statSync(optimizedPath).size;

      if (optimizedSize < originalSize) {
        fs.unlinkSync(localPath);
        fs.renameSync(optimizedPath, localPath);
        this.logger?.debug("Imagem otimizada", { originalSize, optimizedSize, path: localPath });
      } else {
        fs.unlinkSync(optimizedPath);
      }

      return localPath;
    } catch (e) {
      this.logger?.debug("Sharp não disponível ou falha na otimização", { error: String(e) });
      return localPath;
    }
  }

  /** Processa imagem completa: download + otimização */
  async processImage(url: string, page?: Page): Promise<string | null> {
    const localPath = await this.downloadImage(url, page);
    if (!localPath) return null;

    if (this.config.optimize) {
      return this.optimizeImage(localPath);
    }
    return localPath;
  }

  /** Processa múltiplas imagens */
  async processImages(urls: string[], page?: Page): Promise<Map<string, string | null>> {
    const results = new Map<string, string | null>();
    const queue = [...urls];
    const running = new Set<Promise<void>>();

    const worker = async () => {
      while (queue.length > 0) {
        const url = queue.shift()!;
        try {
          const localPath = await this.processImage(url, page);
          results.set(url, localPath);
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

  /** Obtém URL final (local ou placeholder) */
  async getImageUrl(originalUrl: string, page?: Page): Promise<string> {
    const localPath = await this.processImage(originalUrl, page);
    if (localPath) {
      // Retorna path relativo para servir via API ou path absoluto
      return `file://${path.resolve(localPath)}`;
    }
    return this.generatePlaceholder();
  }

  /** Limpa cache antigo */
  cleanCache(maxAgeDays = 30): number {
    const maxAge = maxAgeDays * 24 * 60 * 60 * 1000;
    const now = Date.now();
    let removed = 0;

    for (const [url, entry] of this.cache.entries()) {
      if (now - entry.downloadedAt > maxAge) {
        try {
          if (fs.existsSync(entry.localPath)) {
            fs.unlinkSync(entry.localPath);
          }
          this.cache.delete(url);
          removed++;
        } catch (e) {
          this.logger?.warn("Falha ao remover cache antigo", { url, error: String(e) });
        }
      }
    }

    if (removed > 0) {
      this.saveCacheIndex();
      this.logger?.info(`Cache de imagens limpo: ${removed} entradas removidas`);
    }

    return removed;
  }

  /** Estatísticas do cache */
  getStats(): { count: number; totalSize: number; oldestEntry: number | null } {
    let totalSize = 0;
    let oldest: number | null = null;

    for (const entry of this.cache.values()) {
      totalSize += entry.size;
      if (oldest === null || entry.downloadedAt < oldest) {
        oldest = entry.downloadedAt;
      }
    }

    return { count: this.cache.size, totalSize, oldestEntry: oldest };
  }
}

/** Instância singleton para uso simples */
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