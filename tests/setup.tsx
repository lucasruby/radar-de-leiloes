/// <reference types="@testing-library/jest-dom" />
/// <reference types="vitest/globals" />

import "@testing-library/jest-dom";
import { vi } from "vitest";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

// Mock next/image
vi.mock("next/image", () => ({
  default: ({ src, alt, ...props }: any) => {
    const React = require("react");
    return React.createElement("img", { src, alt, ...props });
  },
}));

// Mock lucide-react icons
vi.mock("lucide-react", () => {
  const icons = [
    "Home",
    "Car",
    "MapPin",
    "Calendar",
    "Tag",
    "ExternalLink",
    "X",
    "ChevronLeft",
    "ChevronRight",
    "Maximize2",
    "Minimize2",
    "Search",
    "Filter",
    "ChevronDown",
    "ChevronUp",
    "Plus",
    "Minus",
    "Eye",
    "EyeOff",
    "Download",
    "Share2",
    "Heart",
    "Star",
    "AlertTriangle",
    "CheckCircle",
    "XCircle",
    "Info",
    "Loader2",
    "Image",
    "Gallery",
    "Expand",
    "Shrink",
  ];

  const mockComponents: Record<string, React.FC<any>> = {};
  for (const icon of icons) {
    mockComponents[icon] = ({ className, ...props }) => (
      <svg className={className} {...props} data-testid={icon.toLowerCase()} />
    );
  }

  return mockComponents;
});

// Mock @radix-ui/react-dialog
vi.mock("@radix-ui/react-dialog", () => ({
  Dialog: ({ children, open, onOpenChange }: any) =>
    open ? <div data-testid="dialog">{children}</div> : null,
  DialogTrigger: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <h2 {...props}>{children}</h2>,
  DialogDescription: ({ children, ...props }: any) => <p {...props}>{children}</p>,
  DialogClose: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

// Mock @radix-ui/react-dropdown-menu
vi.mock("@radix-ui/react-dropdown-menu", () => ({
  DropdownMenu: ({ children }: any) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: any) => <div>{children}</div>,
  DropdownMenuContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  DropdownMenuItem: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuLabel: ({ children, ...props }: any) => <span {...props}>{children}</span>,
}));

// Mock @radix-ui/react-tabs
vi.mock("@radix-ui/react-tabs", () => ({
  Tabs: ({ children, defaultValue, onValueChange, value }: any) => (
    <div data-testid="tabs">{children}</div>
  ),
  TabsList: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  TabsTrigger: ({ children, value, ...props }: any) => (
    <button {...props} data-value={value}>{children}</button>
  ),
  TabsContent: ({ children, value, ...props }: any) =>
    value ? <div {...props}>{children}</div> : null,
}));

// Mock @radix-ui/react-select
vi.mock("@radix-ui/react-select", () => ({
  Select: ({ children, value, onValueChange }: any) => <div>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => (
    <div {...props} data-value={value}>{children}</div>
  ),
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

// Mock @radix-ui/react-slider
vi.mock("@radix-ui/react-slider", () => ({
  Root: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  Thumb: ({ ...props }: any) => <div {...props} />,
  Track: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  Range: ({ ...props }: any) => <div {...props} />,
}));

// Mock sonner for toasts
vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    promise: vi.fn(),
  },
  Toaster: () => null,
}));

// Global test utilities
global.ResizeObserver = vi.fn().mockImplementation(() => ({
  observe: vi.fn(),
  unobserve: vi.fn(),
  disconnect: vi.fn(),
}));

// Suppress console.error in tests unless explicitly testing it
const originalError = console.error;
console.error = (...args) => {
  if (args[0]?.includes?.("Warning: ReactDOM.render is no longer supported")) return;
  if (args[0]?.includes?.("act(...)")) return;
  originalError.apply(console, args);
};