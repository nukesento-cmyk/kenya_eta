/**
 * The site's logo: the image uploaded in Staff → Appearance, or (by default)
 * the brand name as a serif wordmark. Safe in server and client components.
 */
export function BrandMark({
  logoUrl,
  name,
  imageClassName = "h-8",
  textClassName = "font-serif text-lg font-semibold tracking-tight",
}: {
  logoUrl: string | null | undefined;
  name: string;
  imageClassName?: string;
  textClassName?: string;
}) {
  if (logoUrl) {
    return <img src={logoUrl} alt={name} className={`${imageClassName} w-auto max-w-[11rem] object-contain`} />;
  }
  return <span className={textClassName}>{name}</span>;
}
