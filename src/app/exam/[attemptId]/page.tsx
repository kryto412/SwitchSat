import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { BluebookExamPlayer } from "@/components/exam/BluebookExamPlayer";

export default async function ExamPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { attemptId } = await params;

  return <BluebookExamPlayer attemptId={attemptId} />;
}
