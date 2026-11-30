"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Home, Building2, Search, Scale, Menu, X, ChevronDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";

const navigation = [
  { name: "Início", href: "/", icon: Home },
  { name: "Imóveis Caixa", href: "/caixa", icon: Building2 },
  { name: "Busca Avançada", href: "/?advanced=true", icon: Search },
  { name: "Instituições", href: "/instituicoes", icon: Scale },
];

export function Header() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <nav className="container mx-auto px-4" aria-label="Navegação principal">
        <div className="flex h-16 items-center justify-between">
          {/* Logo & Desktop Navigation */}
          <div className="flex items-center gap-8">
            <Link href="/" className="flex items-center gap-2 text-xl font-bold tracking-tight" aria-label="Radar de Leilões - Início">
              <Building2 className="h-7 w-7 text-primary" aria-hidden="true" />
              <span>Radar de <span className="text-primary">Leilões</span></span>
            </Link>

            <div className="hidden md:flex md:gap-1">
              {navigation.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={cn(
                      "flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent"
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <item.icon className="h-4 w-4" aria-hidden="true" />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Right side - User actions */}
          <div className="flex items-center gap-4">
            {/* Mobile menu button */}
            <button
              className="md:hidden p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div className="md:hidden py-4 border-t">
            <div className="flex flex-col gap-2">
              {navigation.map((item) => {
                const isActive = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-md text-base font-medium transition-colors",
                      isActive
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-accent"
                    )}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <item.icon className="h-5 w-5" aria-hidden="true" />
                    {item.name}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Breadcrumb for lot detail pages */}
        {pathname.startsWith("/lotes/") && (
          <div className="hidden md:block px-4 py-2 text-sm">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-muted-foreground">
              <Link href="/" className="hover:text-foreground transition-colors flex items-center gap-1.5">
                <Home className="h-3.5 w-3.5" aria-hidden="true" />
                Início
              </Link>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <Link href="/caixa" className="hover:text-foreground transition-colors flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                Imóveis Caixa
              </Link>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="text-foreground truncate max-w-[200px]" aria-current="page">Detalhes do lote</span>
            </nav>
          </div>
        )}
      </nav>
    </header>
  );
}