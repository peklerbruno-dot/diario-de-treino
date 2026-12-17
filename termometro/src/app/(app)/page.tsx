import { redirect } from "next/navigation";

// A aba Hoje saiu: o que ela respondia está no topo do Mês.
export default function Pagina() {
  redirect("/mes");
}
