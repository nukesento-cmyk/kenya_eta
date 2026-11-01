import type { Metadata } from "next";
import { getActiveBrand } from "@/lib/brand-resolver";
import { SITE_URL } from "@/lib/site-url";
import { BrandProvider } from "@/components/brand-provider";
import { getThemeColors } from "@/features/settings/theme";
import { SharedAppFooter } from "@/components/shared-app-footer";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getActiveBrand();
  return {
    // Relative URLs in metadata (canonical, Open Graph) resolve against this.
    metadataBase: new URL(SITE_URL),
    title: { default: brand.config.metaTitle, template: `%s · ${brand.config.displayName}` },
    description: brand.config.metaDescription,
    applicationName: brand.config.displayName,
    // Icons come from app/icon.svg and app/apple-icon.tsx (the brand favicon file never existed).
    openGraph: {
      type: "website",
      siteName: brand.config.displayName,
      locale: "en_GB",
      title: brand.config.metaTitle,
      description: brand.config.metaDescription,
      // Defaults to app/opengraph-image.tsx unless the brand supplies its own.
      ...(brand.config.ogImageUrl ? { images: [brand.config.ogImageUrl] } : {}),
    },
    twitter: { card: "summary_large_image" },
    alternates: { types: { "text/plain": "/llms.txt" } },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const brand = await getActiveBrand();
  // Brand defaults plus any changes saved on /admin/appearance (validated
  // hex colours only, so they're safe to put in a style tag).
  const colors = await getThemeColors();

  // Inject brand tokens as CSS variables — pages consume via Tailwind.
  // --color-muted is for backgrounds/borders; text uses --color-muted-fg.
  const style = `
    :root {
      --color-primary: ${colors.primary};
      --color-primary-fg: ${colors.primaryForeground};
      --color-accent: ${colors.accent};
      --color-bg: ${colors.background};
      --color-fg: ${colors.foreground};
      --color-muted: ${colors.muted};
      --color-muted-fg: ${colors.mutedForeground};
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
        {/* The same footer on every screen. */}
        <SharedAppFooter />
      </body>
    </html>
  );
}