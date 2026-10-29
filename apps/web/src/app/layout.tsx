import type { Metadata } from "next";
import { getActiveBrand } from "@/lib/brand-resolver";
import { BrandProvider } from "@/components/brand-provider";
import { getThemeColors } from "@/features/settings/theme";
import { SharedAppFooter } from "@/components/shared-app-footer";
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