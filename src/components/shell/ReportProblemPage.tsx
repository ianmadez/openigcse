import Link from "next/link";

import { ReportProblemForm } from "@/components/shell/ReportProblemForm";
import { ReportStatusButton } from "@/components/shell/ReportStatusButton";
import { ScrollList } from "@/components/ui/ScrollList";
import { Callout, EmptyState, PageHeading, Status } from "@/components/ui/primitives";
import { getProblemReports, type ProblemReport } from "@/lib/data/problem-reports";
import { getSetupState } from "@/lib/data/session";
import { safeTimeZone } from "@/lib/utils/timezone";

type Tab = "new" | "open" | "resolved";

/** Report a problem, for both sides: the form, what is still open, and what has been resolved. */
export async function ReportProblemPage({
  variant,
  searchParams,
}: {
  variant: "student" | "parent";
  searchParams: Promise<{ from?: string; tab?: string }>;
}) {
  const [{ from, tab }, state] = await Promise.all([searchParams, getSetupState()]);
  const safeFrom = from?.startsWith("/") && !from.startsWith("//") ? from : undefined;
  const active: Tab = tab === "open" || tab === "resolved" ? tab : "new";

  const configured = state.status === "configured";
  const { reports, error } = configured
    ? await getProblemReports(state.householdId)
    : { reports: [] as ProblemReport[], error: "Sign in to see earlier reports." };
  const open = reports.filter((report) => report.status === "open");
  const resolved = reports.filter((report) => report.status === "resolved");
  const shown = active === "resolved" ? resolved : open;

  const dateFormat = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: safeTimeZone(configured ? state.timezone : null),
  });
  const base = variant === "parent" ? "/parent/report" : "/report";
  const href = (target: Tab) => `${base}?${new URLSearchParams({ tab: target, ...(safeFrom ? { from: safeFrom } : {}) })}`;
  const tabs: Array<[Tab, string]> = [
    ["new", "New report"],
    ["open", error ? "Open issues" : `Open issues (${open.length})`],
    ["resolved", error ? "Resolved" : `Resolved (${resolved.length})`],
  ];

  return (
    <div className="max-w-2xl">
      <PageHeading eyebrow="Help" title="Report a problem">
        Something broken, wrong or confusing? Tell us what happened and we will look into it.
      </PageHeading>

      <div role="tablist" aria-label="Problem reports" className="mb-5 flex gap-1 rounded-lg bg-sunken p-1">
        {tabs.map(([key, label]) => (
          <Link key={key} role="tab" aria-selected={active === key} href={href(key)} className="tab-btn pressable">
            {label}
          </Link>
        ))}
      </div>

      {active === "new" ? (
        <ReportProblemForm variant={variant} from={safeFrom} />
      ) : error ? (
        <Callout tone="warning" title="The reports could not be loaded">
          {error}
        </Callout>
      ) : shown.length === 0 ? (
        <EmptyState title={active === "open" ? "No open issues" : "Nothing resolved yet"}>
          {active === "open" ? "Anything you report shows here until it is fixed." : "A report moves here once it is fixed."}
        </EmptyState>
      ) : (
        <ScrollList rows={5} label={active === "open" ? "Open issues, earliest first" : "Resolved issues, earliest first"} className="surface divide-y divide-subtle">
          {shown.map((report) => (
            <li key={report.id} className="p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="min-w-0 flex-1 break-words text-[0.875rem] font-medium text-primary">{report.summary}</p>
                <Status tone={report.status === "open" ? "warning" : "success"}>{report.status === "open" ? "Open" : "Resolved"}</Status>
              </div>
              <p className="mt-0.5 text-caption text-muted">
                {report.category} · {report.reporterName ? `${report.reporterName}, ` : ""}
                {dateFormat.format(new Date(report.createdAt))}
                {report.page ? ` · ${report.page}` : ""}
                {report.resolvedAt ? ` · resolved ${dateFormat.format(new Date(report.resolvedAt))}` : ""}
              </p>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-caption leading-relaxed text-secondary">{report.details}</p>
              {variant === "parent" && <ReportStatusButton id={report.id} status={report.status} />}
            </li>
          ))}
        </ScrollList>
      )}
    </div>
  );
}
