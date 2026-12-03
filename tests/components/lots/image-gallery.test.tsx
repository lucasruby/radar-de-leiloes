import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { ImageGallery, ProxiedImage } from "@/components/lots/image-gallery";
import { Dialog } from "@/components/ui/dialog";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/lotes/123",
}));

// Mock Dialog to avoid portal issues in tests
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ open, children, onOpenChange }: any) =>
    open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  DialogTrigger: ({ children }: any) => <div>{children}</div>,
}));

describe("ImageGallery", () => {
  const mockImages = [
    "cache/image1.webp",
    "cache/image2.webp",
    "cache/image3.webp",
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty state when no images provided", () => {
    render(<ImageGallery mainImage={null} additionalImages={[]} />);

    expect(screen.getByTestId("image-gallery-empty")).toBeInTheDocument();
    expect(screen.getByText("Sem imagens")).toBeInTheDocument();
  });

  it("renders main image when provided", () => {
    render(<ImageGallery mainImage="cache/test.webp" additionalImages={[]} alt="Test image" />);

    const img = screen.getByAltText("Test image (1/1)") as HTMLImageElement;
    expect(img).toBeInTheDocument();
    expect(img.src).toContain("/api/images/cache/test.webp");
  });

  it("shows thumbnails when multiple images provided", () => {
    render(
      <ImageGallery
        mainImage={mockImages[0]}
        additionalImages={mockImages.slice(1)}
        showThumbnails={true}
      />
    );

    expect(screen.getByTestId("image-gallery-thumbnails")).toBeInTheDocument();
    expect(screen.getByTestId("thumbnail-0")).toBeInTheDocument();
    expect(screen.getByTestId("thumbnail-1")).toBeInTheDocument();
  });

  it("opens lightbox on main image click", async () => {
    render(
      <ImageGallery
        mainImage={mockImages[0]}
        additionalImages={mockImages.slice(1)}
      />
    );

    fireEvent.click(screen.getByTestId("image-gallery-main"));

    await waitFor(() => {
      expect(screen.getByTestId("dialog")).toBeInTheDocument();
    });

    expect(screen.getByTestId("lightbox-image")).toBeInTheDocument();
  });

  it("navigates between images in lightbox with arrow keys", async () => {
    render(
      <ImageGallery
        mainImage={mockImages[0]}
        additionalImages={mockImages.slice(1)}
      />
    );

    fireEvent.click(screen.getByTestId("image-gallery-main"));

    await waitFor(() => {
      expect(screen.getByTestId("dialog")).toBeInTheDocument();
    });

    // Press right arrow
    fireEvent.keyDown(document, { key: "ArrowRight" });

    await waitFor(() => {
      const img = screen.getByTestId("lightbox-image") as HTMLImageElement;
      expect(img.src).toContain("image2.webp");
    });

    // Press left arrow
    fireEvent.keyDown(document, { key: "ArrowLeft" });

    await waitFor(() => {
      const img = screen.getByTestId("lightbox-image") as HTMLImageElement;
      expect(img.src).toContain("image1.webp");
    });
  });

  it("closes lightbox on Escape key", async () => {
    render(
      <ImageGallery
        mainImage={mockImages[0]}
        additionalImages={mockImages.slice(1)}
      />
    );

    fireEvent.click(screen.getByTestId("image-gallery-main"));

    await waitFor(() => {
      expect(screen.getByTestId("dialog")).toBeInTheDocument();
    });

    fireEvent.keyDown(document, { key: "Escape" });

    await waitFor(() => {
      expect(screen.queryByTestId("dialog")).not.toBeInTheDocument();
    });
  });

  it("shows image counter", () => {
    render(
      <ImageGallery
        mainImage={mockImages[0]}
        additionalImages={mockImages.slice(1)}
      />
    );

    expect(screen.getByText("1 / 3")).toBeInTheDocument();
  });

  it("uses proxy URL for local images", () => {
    render(<ImageGallery mainImage="cache/test.webp" additionalImages={[]} alt="Test image" />);

    const img = screen.getByAltText(/Test image/) as HTMLImageElement;
    expect(img.src).toContain("/api/images/cache/test.webp");
  });

  it("passes through external URLs unchanged", () => {
    render(<ImageGallery mainImage="https://example.com/image.jpg" additionalImages={[]} alt="Test image" />);

    const img = screen.getByAltText(/Test image/) as HTMLImageElement;
    expect(img.src).toBe("https://example.com/image.jpg");
  });

  it("limits thumbnails shown with maxThumbnails prop", () => {
    const manyImages = Array.from({ length: 10 }, (_, i) => `cache/image${i}.webp`);

    render(
      <ImageGallery
        mainImage={manyImages[0]}
        additionalImages={manyImages.slice(1)}
        maxThumbnails={3}
      />
    );

    // Should show 3 thumbnails + "more" indicator
    expect(screen.getByTestId("thumbnail-0")).toBeInTheDocument();
    expect(screen.getByTestId("thumbnail-1")).toBeInTheDocument();
    expect(screen.getByTestId("thumbnail-2")).toBeInTheDocument();
    expect(screen.queryByTestId("thumbnail-3")).not.toBeInTheDocument();
    expect(screen.getByText("+7")).toBeInTheDocument();
  });

  it("hides thumbnails when showThumbnails is false", () => {
    render(
      <ImageGallery
        mainImage={mockImages[0]}
        additionalImages={mockImages.slice(1)}
        showThumbnails={false}
      />
    );

    expect(screen.queryByTestId("image-gallery-thumbnails")).not.toBeInTheDocument();
  });

  it("calls onMainImageClick when provided", () => {
    const handleClick = vi.fn();
    render(
      <ImageGallery
        mainImage="cache/test.webp"
        additionalImages={[]}
        onMainImageClick={handleClick}
      />
    );

    fireEvent.click(screen.getByTestId("image-gallery-main"));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});

describe("ProxiedImage", () => {
  it("returns null for null src", () => {
    const { container } = render(<ProxiedImage src={null} alt="Test" />);
    expect(container.firstChild).toBeNull();
  });

  it("returns null for undefined src", () => {
    const { container } = render(<ProxiedImage src={undefined} alt="Test" />);
    expect(container.firstChild).toBeNull();
  });

  it("uses proxy for local paths", () => {
    render(<ProxiedImage src="cache/test.webp" alt="Test" />);
    const img = screen.getByAltText("Test") as HTMLImageElement;
    expect(img.src).toContain("/api/images/cache/test.webp");
  });

  it("passes through external URLs", () => {
    render(<ProxiedImage src="https://example.com/image.jpg" alt="Test" />);
    const img = screen.getByAltText("Test") as HTMLImageElement;
    expect(img.src).toBe("https://example.com/image.jpg");
  });

  it("passes through className and other props", () => {
    render(<ProxiedImage src="cache/test.webp" alt="Test" className="custom-class" id="test-img" />);
    const img = screen.getByAltText("Test") as HTMLImageElement;
    expect(img).toHaveClass("custom-class");
    expect(img).toHaveAttribute("id", "test-img");
  });
});