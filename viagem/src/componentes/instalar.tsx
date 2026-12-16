"use client";

import { useEffect, useState } from "react";

/** Como pôr o Racha na tela de início — e, se já estiver instalado, dizer isso. */
export function FormularioDeAtalho() {
  const [instalado, setInstalado] = useState(false);
  const [ios, setIos] = useState(true);
  useEffect(() => {
    setInstalado(window.matchMedia("(display-mode: standalone)").matches || Boolean((navigator as { standalone?: boolean }).standalone));
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
  }, []);
  if (instalado) return <p className="text-[15px] text-verde">✓ Você já está usando o app instalado.</p>;
  return (
    <ol className="list-decimal space-y-1 pl-5 text-[15px] text-grafite">
      {ios ? (
        <>
          <li>Abra este endereço no <strong>Safari</strong>.</li>
          <li>Toque em <strong>Compartilhar</strong> (o quadrado com a seta).</li>
          <li>Escolha <strong>Adicionar à Tela de Início</strong>.</li>
        </>
      ) : (
        <>
          <li>Abra no <strong>Chrome</strong>.</li>
          <li>Menu <strong>⋮</strong> → <strong>Instalar app</strong>.</li>
        </>
      )}
      <li>Abra pelo ícone: o app abre em tela cheia, funciona sem internet e recebe avisos.</li>
    </ol>
  );
}
