"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { X, ChevronLeft, ChevronRight, Maximize2, Minimize2 } from "lucide-react";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";

interface ImageGalleryProps {
  /** Main image URL (will be proxied through /api/images/) */
  mainImage?: string | null;
  /** Array of additional image URLs */
  additionalImages?: string[];
  /** Alt text for images */
  alt?: string;
  /** CSS class for the container */
  className?: string;
  /** Aspect ratio class (default: aspect-video) */
  aspectRatio?: string;
  /** Whether to show thumbnails */
  showThumbnails?: boolean;
  /** Maximum number of thumbnails to show before "more" indicator */
  maxThumbnails?: number;
  /** Click handler for main image (e.g., open lightbox) */
  onMainImageClick?: () => void;
}

/**
 * Image Gallery Component
 *
 * Displays a main image with optional thumbnail strip.
 * Clicking the main image opens a full-screen lightbox with keyboard navigation.
 * Images are served through the secure /api/images/ proxy.
 */
export function ImageGallery({
  mainImage,
  additionalImages = [],
  alt = "Imagem do lote",
  className,
  aspectRatio = "aspect-video",
  showThumbnails = true,
  maxThumbnails = 5,
  onMainImageClick,
}: ImageGalleryProps) {
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const mainImageRef = useRef<HTMLDivElement>(null);

  // Build the complete image list (main + additional)
  const allImages = [mainImage, ...additionalImages].filter(Boolean) as string[];

  // Handle keyboard navigation in lightbox
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isLightboxOpen) return;

      switch (e.key) {
        case "ArrowLeft":
          setCurrentIndex((prev) => (prev === 0 ? allImages.length - 1 : prev - 1));
          break;
        case "ArrowRight":
          setCurrentIndex((prev) => (prev === allImages.length - 1 ? 0 : prev + 1));
          break;
        case "Escape":
          setIsLightboxOpen(false);
          setIsFullscreen(false);
          break;
        case "f":
        case "F":
          setIsFullscreen((prev) => !prev);
          break;
      }
    },
    [isLightboxOpen, allImages.length]
  );

  useEffect(() => {
    if (isLightboxOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isLightboxOpen, handleKeyDown]);

  // Convert image path to proxy URL
  const getProxyUrl = (imagePath: string): string => {
    // If it's already a full URL (external), return as-is
    if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
      return imagePath;
    }
    // Otherwise, use the image proxy
    return `/api/images/${imagePath.replace(/^\//, "")}`;
  };

  const currentImage = allImages[currentIndex];

  const handleMainImageClick = () => {
    if (onMainImageClick) {
      onMainImageClick();
    } else if (allImages.length > 0) {
      setCurrentIndex(0);
      setIsLightboxOpen(true);
    }
  };

  const handleThumbnailClick = (index: number) => {
    setCurrentIndex(index);
    if (!isLightboxOpen) {
      setIsLightboxOpen(true);
    }
  };

  if (allImages.length === 0) {
    return (
      <div
        ref={mainImageRef}
        className={cn(
          "relative bg-muted overflow-hidden",
          aspectRatio,
          className
        )}
        data-testid="image-gallery-empty"
      >
        <div className="flex h-full w-full items-center justify-center text-muted-foreground">
          <span className="text-sm">Sem imagens</span>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative", className)}>
      {/* Main Image */}
      <div
        ref={mainImageRef}
        className={cn(
          "relative overflow-hidden cursor-zoom-in transition-all duration-200 hover:shadow-lg",
          aspectRatio,
          "bg-muted"
        )}
        onClick={handleMainImageClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleMainImageClick();
          }
        }}
        data-testid="image-gallery-main"
      >
        <img
          src={getProxyUrl(currentImage)}
          alt={`${alt} (${currentIndex + 1}/${allImages.length})`}
          className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
          loading="lazy"
        />

        {/* Image counter overlay */}
        {allImages.length > 1 && (
          <div className="absolute bottom-2 left-2 right-2 flex justify-between items-center px-2">
            <span className="bg-black/50 text-white text-xs px-2 py-1 rounded">
              {currentIndex + 1} / {allImages.length}
            </span>
            <Maximize2 className="h-4 w-4 text-white drop-shadow-md opacity-70" aria-hidden="true" />
          </div>
        )}
      </div>

      {/* Thumbnail Strip */}
      {showThumbnails && allImages.length > 1 && (
        <div
          className="mt-2 flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide"
          role="tablist"
          aria-label="Miniaturas das imagens"
          data-testid="image-gallery-thumbnails"
        >
          {allImages.slice(0, maxThumbnails).map((image, index) => (
            <button
              key={image}
              className={cn(
                "relative h-16 w-16 flex-shrink-0 overflow-hidden rounded border-2 transition-all duration-200",
                index === currentIndex
                  ? "border-primary bg-primary/10"
                  : "border-transparent hover:border-primary/50"
              )}
              onClick={() => handleThumbnailClick(index)}
              role="tab"
              aria-selected={index === currentIndex}
              aria-label={`Imagem ${index + 1}`}
              data-testid={`thumbnail-${index}`}
            >
              <img
                src={getProxyUrl(image)}
                alt=""
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </button>
          ))}
          {allImages.length > maxThumbnails && (
            <div className="h-16 w-16 flex-shrink-0 flex items-center justify-center bg-muted/50 rounded border border-dashed text-xs text-muted-foreground">
              +{allImages.length - maxThumbnails}
            </div>
          )}
        </div>
      )}

      {/* Lightbox Dialog */}
      <Dialog open={isLightboxOpen} onOpenChange={setIsLightboxOpen}>
        <DialogContent
          className={cn(
            "max-w-none max-h-none p-0 bg-black/95",
            isFullscreen && "fixed inset-0 z-50"
          )}
          onClick={(e) => {
            // Close only on backdrop click, not on image
            if (e.target === e.currentTarget) {
              setIsLightboxOpen(false);
              setIsFullscreen(false);
            }
          }}
        >
          {/* Close Button */}
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-4 right-4 z-10 bg-black/50 hover:bg-black/70 text-white rounded-full"
            onClick={() => {
              setIsLightboxOpen(false);
              setIsFullscreen(false);
            }}
            aria-label="Fechar galeria"
            data-testid="lightbox-close"
          >
            <X className="h-5 w-5" />
          </Button>

          {/* Fullscreen Toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-4 right-14 z-10 bg-black/50 hover:bg-black/70 text-white rounded-full"
            onClick={() => setIsFullscreen((prev) => !prev)}
            aria-label={isFullscreen ? "Sair da tela cheia" : "Entrar em tela cheia"}
          >
            {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </Button>

          {/* Navigation - Previous */}
          {allImages.length > 1 && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-10 bg-black/50 hover:bg-black/70 text-white rounded-full"
                onClick={() =>
                  setCurrentIndex((prev) => (prev === 0 ? allImages.length - 1 : prev - 1))
                }
                aria-label="Imagem anterior"
                data-testid="lightbox-prev"
              >
                <ChevronLeft className="h-6 w-6" />
              </Button>

              {/* Navigation - Next */}
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-4 top-1/2 -translate-y-1/2 z-10 bg-black/50 hover:bg-black/70 text-white rounded-full"
                onClick={() =>
                  setCurrentIndex((prev) => (prev === allImages.length - 1 ? 0 : prev + 1))
                }
                aria-label="Próxima imagem"
                data-testid="lightbox-next"
              >
                <ChevronRight className="h-6 w-6" />
              </Button>
            </>
          )}

          {/* Main Lightbox Image */}
          <div
            className={cn(
              "relative h-full w-full flex items-center justify-center",
              isFullscreen ? "h-screen w-screen" : "max-h-[80vh] max-w-[90vw]"
            )}
          >
            <img
              src={getProxyUrl(currentImage)}
              alt={`${alt} (${currentIndex + 1}/${allImages.length})`}
              className="max-h-[80vh] max-w-[90vw] object-contain"
              data-testid="lightbox-image"
            />

            {/* Counter in lightbox */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/70 text-white px-4 py-2 rounded-full text-sm">
              {currentIndex + 1} / {allImages.length}
            </div>
          </div>

          {/* Thumbnail Strip in Lightbox */}
          {allImages.length > 1 && (
            <div
              className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 px-4 pb-2 max-w-[90vw] overflow-x-auto scrollbar-hide"
              role="tablist"
              aria-label="Miniaturas na galeria"
            >
              {allImages.map((image, index) => (
                <button
                  key={image}
                  className={cn(
                    "relative h-16 w-24 flex-shrink-0 overflow-hidden rounded border-2 transition-all",
                    index === currentIndex
                      ? "border-primary"
                      : "border-white/30 hover:border-white/50"
                  )}
                  onClick={() => setCurrentIndex(index)}
                  role="tab"
                  aria-selected={index === currentIndex}
                  aria-label={`Ir para imagem ${index + 1}`}
                >
                  <img
                    src={getProxyUrl(image)}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * Simple Image component that uses the proxy
 * For cases where you just need a single image without gallery features
 */
interface ProxiedImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src?: string | null;
}

export function ProxiedImage({
  src,
  alt = "",
  className,
  ...props
}: ProxiedImageProps) {
  if (!src) return null;

  const getProxyUrl = (imagePath: string): string => {
    if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
      return imagePath;
    }
    return `/api/images/${imagePath.replace(/^\//, "")}`;
  };

  return <img src={getProxyUrl(src)} alt={alt} className={className} {...props} />;
}