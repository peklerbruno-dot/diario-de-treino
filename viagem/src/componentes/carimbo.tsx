/**
 * O carimbo. Verde quando está tudo quite; vermelho, caindo, logo depois de um
 * acerto. Quem desligou as animações no celular vê o carimbo parado.
 */
export function Carimbo({ verde, cair }: { verde?: boolean; cair?: boolean }) {
  return (
    <span className={`carimbo text-[17px] ${verde ? "carimbo-verde" : ""} ${cair ? "carimbo-cai" : ""}`} aria-hidden>
      PAGO
    </span>
  );
}
