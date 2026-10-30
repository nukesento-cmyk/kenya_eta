import { CircleCheck, FileText, Headset, FileImage, MessageSquareText } from "lucide-react";
import { StatusLoop } from "./status-loop";
import { Typed } from "./typed";

// Product-UI drawings for the two lanes. Each sits in a photo slot: when a
// matching image is added to public/home/ (see the home page), the photo
// replaces the drawing.

const frame = "app-card overflow-hidden text-left";

/** A soft browser/app chrome around a mockup. */
function Chrome({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={frame}>
      <div className="flex items-center gap-1.5 border-b border-[var(--app-line)] px-4 py-2.5">
        <span className="size-2 rounded-full bg-[var(--app-line-strong)]" />
        <span className="size-2 rounded-full bg-[var(--app-line-strong)]" />
        <span className="size-2 rounded-full bg-[var(--app-line-strong)]" />
        <span className="ml-3 truncate text-[0.65rem] text-[var(--color-muted-fg)]">{label}</span>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}

export function ChecklistMock() {
  return (
    <Chrome label="Your case · Travel details">
      <p className="text-xs text-[var(--color-muted-fg)]">Purpose of visit</p>
      <div className="mt-1 rounded-lg border border-[var(--app-line-strong)] px-3 py-2 text-sm">
        <Typed text="Business" />
      </div>
      <p className="mt-4 text-xs font-medium text-[var(--color-primary)]">Because you chose business, we&apos;ll also ask for:</p>
      <ul className="mt-2 space-y-1.5 text-sm">
        {["Invitation letter from the company", "Company registration (optional)"].map((t, i) => (
          <li key={t} className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-[var(--color-accent)]" />
            <Typed text={t} delay={700 + i * 1400} speed={30} />
          </li>
        ))}
      </ul>
    </Chrome>
  );
}

export function DocumentMock() {
  return (
    <Chrome label="Your case · Supporting documents">
      <div className="flex items-center gap-3 rounded-xl border border-[var(--app-line)] p-3">
        <span className="flex size-10 items-center justify-center rounded-lg bg-[var(--app-navy-tint)]">
          <FileText className="size-5 text-[var(--color-primary)]" strokeWidth={1.5} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            <Typed text="passport-photo-page.pdf" speed={40} />
          </p>
          <p className="flex items-center gap-1 text-xs text-[var(--app-green-ink)]">
            <CircleCheck className="size-3.5" /> <Typed text="Real PDF · 1.2 MB · checked" delay={1200} speed={25} />
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
        <span className="flex size-10 items-center justify-center rounded-lg bg-white">
          <FileImage className="size-5 text-amber-700" strokeWidth={1.5} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">
            <Typed text="photo.heic" delay={2200} />
          </p>
          <p className="text-xs text-amber-800">
            <Typed text="Please upload a JPG or PNG instead." delay={2800} speed={25} />
          </p>
        </div>
      </div>
    </Chrome>
  );
}

export function ReviewMock() {
  return (
    <Chrome label="Your case · Messages">
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[var(--app-navy-tint)]">
          <Headset className="size-4 text-[var(--color-primary)]" strokeWidth={1.5} />
        </span>
        <div className="rounded-xl rounded-tl-sm bg-[var(--app-navy-tint)] px-3.5 py-2.5 text-sm leading-6">
          <p className="text-xs font-medium text-[var(--color-primary)]">Correction requested</p>
          <Typed
            block
            speed={22}
            delay={300}
            text="Your hotel booking ends on 26 November, but you leave on 28 November. Could you upload the full booking?"
          />
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-xs text-[var(--color-muted-fg)]">
        <MessageSquareText className="size-3.5" /> Reply or upload a new file from your case
      </div>
    </Chrome>
  );
}

export function CaseListMock() {
  const rows: [string, string, React.ReactNode, string][] = [
    ["Wanjiru Kamau", "Sales team", <StatusLoop key="a" />, "MK"],
    ["David Otieno", "Sales team", <span key="b" className="rounded-full bg-[var(--app-green-tint)] px-2 py-0.5 text-[0.65rem] font-medium text-[var(--app-green-ink)]">ready for portal</span>, "JO"],
    ["Amina Hassan", "Conference", <span key="c" className="rounded-full bg-[var(--app-navy-tint)] px-2 py-0.5 text-[0.65rem] font-medium text-[var(--color-primary)]">in progress</span>, "AW"],
    ["Li Wei", "Conference", <span key="d" className="rounded-full bg-[var(--app-navy-tint)] px-2 py-0.5 text-[0.65rem] font-medium text-[var(--color-primary)]">draft</span>, "MK"],
    ["Sofia Rossi", "Clients", <span key="e" className="rounded-full bg-[var(--app-green-tint)] px-2 py-0.5 text-[0.65rem] font-medium text-[var(--app-green-ink)]">completed</span>, "JO"],
  ];
  return (
    <Chrome label="Business dashboard · Travelers">
      <ul className="divide-y divide-[var(--app-line)] text-xs">
        {rows.map(([name, group, status, who], i) => (
          <li key={name} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-2">
            <span className="min-w-0">
              <span className="block truncate font-medium">
                <Typed text={name} delay={i * 700} speed={40} />
              </span>
              <span className="text-[var(--color-muted-fg)]">
                <Typed text={group} delay={i * 700 + 450} speed={30} />
              </span>
            </span>
            {status}
            <span className="flex size-5 items-center justify-center rounded-full bg-[var(--app-navy-tint)] text-[0.5rem] font-semibold text-[var(--color-primary)]">
              {who}
            </span>
          </li>
        ))}
      </ul>
    </Chrome>
  );
}

export function TeamMock() {
  const people: [string, string, string][] = [
    ["Mary K.", "Owner", "Everything, including billing"],
    ["John O.", "Coordinator", "Creates and tracks cases"],
    ["Aisha W.", "Viewer", "Sees status only"],
  ];
  return (
    <Chrome label="Business dashboard · Team">
      <ul className="space-y-3 text-xs">
        {people.map(([name, role, can], i) => (
          <li key={name} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-full bg-[var(--app-navy-tint)] text-[0.6rem] font-semibold text-[var(--color-primary)]">
                {name.slice(0, 1)}
              </span>
              <span>
                <span className="block font-medium">
                  <Typed text={name} delay={i * 1500} />
                </span>
                <span className="text-[var(--color-muted-fg)]">
                  <Typed text={can} delay={i * 1500 + 400} speed={25} />
                </span>
              </span>
            </span>
            <span className="rounded-full border border-[var(--app-line-strong)] px-2 py-0.5">{role}</span>
          </li>
        ))}
      </ul>
    </Chrome>
  );
}

export function VolumeMock() {
  return (
    <Chrome label="Business dashboard · Billing">
      <p className="text-xs text-[var(--color-muted-fg)]">This month</p>
      <div className="mt-2 grid grid-cols-3 gap-3 text-center">
        {[
          ["14", "cases"],
          ["11", "completed"],
          ["1", "invoice"],
        ].map(([n, l], i) => (
          <div key={l} className="rounded-xl bg-[var(--app-navy-tint)] py-3">
            <p className="font-serif text-xl font-semibold">
              <Typed text={n} delay={i * 500} speed={120} />
            </p>
            <p className="text-[0.65rem] text-[var(--color-muted-fg)]">{l}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs leading-5 text-[var(--color-muted-fg)]">One monthly invoice instead of a payment per traveler. Rates agreed with you.</p>
    </Chrome>
  );
}
