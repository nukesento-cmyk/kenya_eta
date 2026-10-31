"use client";

import Link from "next/link";
import { ArrowLeft, ChevronDown } from "lucide-react";
import type { SectionState, WorkflowState } from "@/lib/workflow/state";
import { OVERVIEW_ID } from "@/lib/workflow/config";
import { SectionStatus, SectionStatusText } from "./section-status";
import { SideNavFooter, sideNavItemClass } from "../side-nav";

interface Props {
  caseTitle: string;
  subtitle: string;
  statusBadge: React.ReactNode;
  workflow: WorkflowState;
  current: string;
  onSelect: (id: string) => void;
  /** Hide the per-section marks when answers can't change any more. */
  locked: boolean;
  /** Where "back" goes; an organisation's case goes back to its case list. */
  back?: { href: string; label: string };
}

/** The case's own navigation: overview, each section (nested), review. */
export function CaseSidebar({ caseTitle, subtitle, statusBadge, workflow, current, onSelect, locked, back }: Props) {
  const pct = workflow.totalSteps
    ? Math.round((workflow.completedSteps / workflow.totalSteps) * 100)
    : 0;

  return (
    <div className="flex h-full flex-col gap-6">
      <Link
        href={back?.href ?? "/cases"}
        className="inline-flex items-center gap-1.5 text-sm text-[var(--color-muted-fg)] transition-colors hover:text-[var(--color-fg)]"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> {back?.label ?? "Back to My Cases"}
      </Link>

      <div className="space-y-2">
        <p className="font-serif text-xl font-semibold tracking-tight">{caseTitle}</p>
        <p className="text-sm text-[var(--color-muted-fg)]">{subtitle}</p>
        {statusBadge}
        {!locked && (
          <div className="pt-2" aria-label={`${workflow.completedSteps} of ${workflow.totalSteps} sections complete`}>
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--app-line)]">
              <div
                className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-500 ease-out"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-1.5 text-xs text-[var(--color-muted-fg)]">
              {workflow.completedSteps} of {workflow.totalSteps} sections complete
            </p>
          </div>
        )}
      </div>

      <nav aria-label="Case sections" className="flex-1">
        <ul className="space-y-0.5">
          <Item id={OVERVIEW_ID} title="Overview" current={current} onSelect={onSelect} />
          {workflow.sections.map((s) => (
            <SectionItem key={s.id} section={s} current={current} onSelect={onSelect} locked={locked} />
          ))}
          <Item
            id={workflow.review.id}
            title={workflow.review.title}
            status={locked ? undefined : workflow.review.status}
            current={current}
            onSelect={onSelect}
          />
        </ul>
      </nav>

      <SideNavFooter />
    </div>
  );
}

function SectionItem({
  section,
  current,
  onSelect,
  locked,
}: {
  section: SectionState;
  current: string;
  onSelect: (id: string) => void;
  locked: boolean;
}) {
  if (!section.children.length) {
    return (
      <Item id={section.id} title={section.title} status={locked ? undefined : section.status}
        current={current} onSelect={onSelect} />
    );
  }
  const open = section.children.some((c) => c.id === current);
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect((section.children.find((c) => c.status !== "complete") ?? section.children[0]).id)}
        aria-expanded={open}
        className={`${sideNavItemClass(false)} ${open ? "font-medium" : ""} ${
          !open && section.status !== "error" && !locked ? "!text-[var(--color-muted-fg)] hover:!text-[var(--color-fg)]" : ""
        }`}
      >
        {!locked && <SectionStatus status={section.status} active={open} />}
        <span className="flex-1">
          {section.title}
          {!locked && <SectionStatusText status={section.status} />}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`size-4 text-[var(--color-muted-fg)] transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {/* Subsections slide open when the traveler is inside this section. */}
      <div
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <ul className="overflow-hidden border-l border-[var(--app-line)] ml-5 pl-2">
          {section.children.map((c) => (
            <Item key={c.id} id={c.id} title={c.title} status={locked ? undefined : c.status}
              current={current} onSelect={onSelect} nested hidden={!open} />
          ))}
        </ul>
      </div>
    </li>
  );
}

function Item({
  id,
  title,
  status,
  current,
  onSelect,
  nested = false,
  hidden = false,
}: {
  id: string;
  title: string;
  status?: SectionState["status"];
  current: string;
  onSelect: (id: string) => void;
  nested?: boolean;
  hidden?: boolean;
}) {
  const active = id === current;
  return (
    <li>
      <button
        type="button"
        tabIndex={hidden ? -1 : undefined}
        onClick={() => onSelect(id)}
        aria-current={active ? "step" : undefined}
        className={`${sideNavItemClass(active)} ${nested ? "!py-2" : ""} ${
          !active && status && status !== "error" ? "!text-[var(--color-muted-fg)] hover:!text-[var(--color-fg)]" : ""
        }`}
      >
        {status && <SectionStatus status={status} active={active} />}
        <span className="flex-1">
          {title}
          {status && <SectionStatusText status={status} />}
        </span>
        {active && nested && (
          <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--color-muted-fg)]">
            Editing
          </span>
        )}
      </button>
    </li>
  );
}
