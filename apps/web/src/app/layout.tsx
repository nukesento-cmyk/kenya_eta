import type { Metadata } from "next";
import { getActiveBrand } from "@/lib/brand-resolver";
import { BrandProvider } from "@/components/brand-provider";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getActiveBrand();
  return {
    title: brand.config.metaTitle,
    description: brand.config.metaDescription,
    icons: { icon: brand.config.faviconUrl },
    openGraph: {
      title: brand.config.metaTitle,
      description: brand.config.metaDescription,
      images: brand.config.ogImageUrl ? [brand.config.ogImageUrl] : [],
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const brand = await getActiveBrand();

  // Inject brand tokens as CSS variables — pages consume via Tailwind
  const style = `
    :root {
      --color-primary: ${brand.config.colors.primary};
      --color-primary-fg: ${brand.config.colors.primaryForeground};
      --color-accent: ${brand.config.colors.accent};
      --color-bg: ${brand.config.colors.background};
      --color-fg: ${brand.config.colors.foreground};
      --color-muted: ${brand.config.colors.muted};
      --font-family: ${brand.config.fontFamily}, system-ui, sans-serif;
    }
    body { font-family: var(--font-family); color: var(--color-fg); background: var(--color-bg); }
  `;

  return (
    <html lang="en">
      <head>
        <style dangerouslySetInnerHTML={{ __html: style }} />
      </head>
      <body>
        <BrandProvider config={brand.config}>{children}</BrandProvider>
      </body>
    </html>
  );
}