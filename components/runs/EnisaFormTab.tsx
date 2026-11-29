"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { useMemo, useState } from "react";

import {
  buildEnisaForm,
  enisaFormAsText,
  type EnisaForm,
  type EnisaFormField,
} from "@/lib/shared/enisa-form";
import type { ApiEventsPayload } from "@/lib/shared/ui-types";

type EnisaStage = "early_warning" | "notification";

export function EnisaFormTab({
  data,
  reportable,
}: {
  data: ApiEventsPayload;
  reportable: boolean;
}) {
  const [stage, setStage] = useState<EnisaStage>("early_warning");
  const [copiedAll, setCopiedAll] = useState(false);

  const form = useMemo(
    () => (reportable ? buildEnisaForm(data, stage) : null),
    [data, stage, reportable],
  );

  const copyAll = async (f: EnisaForm) => {
    try {
      await navigator.clipboard.writeText(enisaFormAsText(f));
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      setCopiedAll(false);
    }
  };

  if (!reportable) {
    return (
      <p className="p-6 text-cz-secondary">
        Not required — no actively exploited vulnerability in the portfolio.
      </p>
    );
  }

  if (!form) return null;

  return (
    <div className="flex flex-col gap-5 p-6">
      <p className="text-sm leading-relaxed text-cz-secondary">
        Paste these fields into ENISA&apos;s Single Reporting Platform (sign in
        with EU Login). ClockZero prepares the content; a person submits.
      </p>

      <div
        role="tablist"
        aria-label="ENISA reporting stage"
        className="flex flex-wrap gap-2"
      >
        <StageButton
          active={stage === "early_warning"}
          onClick={() => setStage("early_warning")}
        >
          Early warning (24 h)
        </StageButton>
        <StageButton
          active={stage === "notification"}
          onClick={() => setStage("notification")}
        >
          Notification (72 h)
        </StageButton>
        <button
          type="button"
          disabled
          className="inline-flex h-9 cursor-not-allowed items-center rounded-control border border-transparent px-3 text-sm text-cz-muted opacity-60"
          title="Available after a fix ships"
        >
          Final report (14 days) — after the fix ships
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="cz-ctl text-sm"
          onClick={() => void copyAll(form)}
        >
          {copiedAll ? "Copied" : "Copy all as text"}
        </button>
      </div>

      <div className="cz-glass divide-y divide-white/5 px-5 py-1">
        {form.fields.map((field) => (
          <EnisaFieldRow key={field.key} field={field} />
        ))}
      </div>
    </div>
  );
}

function StageButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={`inline-flex h-9 items-center rounded-control border px-3 text-sm font-medium ${
        active
          ? "border-cz-border bg-white/[0.06] text-cz-text"
          : "border-transparent text-cz-secondary hover:text-cz-text"
      }`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function EnisaFieldRow({ field }: { field: EnisaFormField }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(field.value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex flex-col gap-2 py-4 first:pt-3 last:pb-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="text-sm font-semibold text-cz-text">{field.label}</span>
        <span className="flex items-center gap-2">
          {field.required && (
            <span className="inline-flex h-5 items-center rounded-pill bg-cz-ember/15 px-2 text-[11px] font-semibold text-[#FFB291]">
              Needs input
            </span>
          )}
          <button type="button" className="cz-ctl text-xs" onClick={() => void copy()}>
            {copied ? (
              <span className="inline-flex items-center gap-1">
                <Check className="h-3 w-3" aria-hidden />
                Copied
              </span>
            ) : (
              "Copy"
            )}
          </button>
        </span>
      </div>
      <p className="select-text text-[15px] leading-relaxed text-cz-body text-cz-secondary">
        {field.value}
      </p>
      <p className="text-xs text-cz-muted">{field.source}</p>
    </div>
  );
}