import { exigirMembro } from "@/lib/auth";

export default async function LayoutDoGrupo({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  await exigirMembro((await params).id);
  return children;
}
