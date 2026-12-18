import { ReportProblemForm } from "@/components/shell/ReportProblemForm";
import { PageHeading } from "@/components/ui/primitives";

export const metadata = { title: "Report a problem" };

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const safeFrom = from?.startsWith("/") && !from.startsWith("//") ? from : undefined;
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeading eyebrow="Help" title="Report a problem">
        Something broken, wrong or confusing? Tell us what happened and we will look into it.
      </PageHeading>
      <ReportProblemForm variant="student" from={safeFrom} />
    </div>
  );
}
