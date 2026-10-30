import { Reveal } from "./reveal";

/**
 * One scene in a lane: a picture (a photo if you've added one, otherwise a
 * drawing of the product) and a short caption.
 */
export function Scene({
  title,
  caption,
  photo,
  alt,
  from,
  children,
}: {
  title: string;
  caption: string;
  /** Path under /public, e.g. "/home/traveler-checklist.jpg"; null to show the drawing. */
  photo: string | null;
  alt: string;
  from: "left" | "right";
  children: React.ReactNode;
}) {
  return (
    <Reveal from={from} className="group">
      <figure>
        <div className="transition-transform duration-200 ease-out motion-safe:group-hover:-translate-y-0.5">
          {photo ? (
            <img src={photo} alt={alt} loading="lazy" className="aspect-[4/3] w-full rounded-2xl object-cover shadow-[0_24px_48px_-28px_rgb(15_23_42_/_0.4)]" />
          ) : (
            children
          )}
        </div>
        <figcaption className="mt-5">
          <h4 className="font-serif text-xl font-semibold tracking-tight">{title}</h4>
          <p className="mt-1.5 text-sm leading-6 text-[var(--color-muted-fg)]">{caption}</p>
        </figcaption>
      </figure>
    </Reveal>
  );
}
