import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "./globals.css";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Nosso Lar | Imóveis para alugar", template: "%s | Nosso Lar" },
  description:
    "Consulte casas, apartamentos e kitnets para alugar e fale diretamente com o proprietário.",
  applicationName: "Nosso Lar",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body>
        <a className="skip" href="#conteudo">
          Pular para o conteúdo
        </a>
        {children}
      </body>
    </html>
  );
}
