import { ReportProblemPage } from "@/components/shell/ReportProblemPage";

export const metadata = { title: "Report a problem" };
export const dynamic = "force-dynamic";

export default function ReportPage({ searchParams }: { searchParams: Promise<{ from?: string; tab?: string }> }) {
  return <ReportProblemPage variant="student" searchParams={searchParams} />;
}
