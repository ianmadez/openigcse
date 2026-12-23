import { ReportProblemForm } from "@/components/shell/ReportProblemForm";
import { PageHeading } from "@/components/ui/primitives";

export const metadata = { title: "Report a problem" };

/** The report form for someone who cannot get in: no sign-in and no PIN stands in front of it. */
export default async function ReportErrorPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const safeFrom = from?.startsWith("/") && !from.startsWith("//") ? from : undefined;

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <PageHeading title="Report a problem">Check the report below and press Send. We will look into it.</PageHeading>
      <ReportProblemForm variant={safeFrom?.startsWith("/pair") ? "student" : "parent"} from={safeFrom} />
    </main>
  );
}
