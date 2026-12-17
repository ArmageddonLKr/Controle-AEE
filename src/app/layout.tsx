import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileNav } from "@/components/layout/MobileNav";
import { Toaster } from "@/components/ui/toaster";
import { TemaProvider } from "@/lib/theme";
import { ClientInit } from "@/components/ClientInit";
import { PageTransition } from "@/components/layout/PageTransition";
import { AuthGate } from "@/components/auth/AuthGate";

export const metadata: Metadata = {
  title: "Controle AEE",
  description: "Sistema de gestão para psicóloga do Atendimento Educacional Especializado",
  // Dados sensíveis de crianças: o app é privado, não deve ser indexado nem vazar a origem
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
  manifest: "/Controle-AEE/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Controle AEE",
  },
  icons: {
    icon: "/Controle-AEE/icons/icon-192.png?v=2",
    // iOS não aceita transparência no ícone da tela inicial (fica preto),
    // então usa a versão com fundo full-bleed
    apple: "/Controle-AEE/icons/icon-maskable-192.png?v=2",
  },
};

export const viewport: Viewport = {
  themeColor: "#1E3A5F",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

// Política de segurança de conteúdo (CSP). O GitHub Pages não permite cabeçalhos
// HTTP próprios, então ela vai em <meta>. Em dev o Next precisa de 'unsafe-eval'.
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://pavkftsftmugmzpytebo.supabase.co",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CSP} />
      </head>
      <body>
        {/* Atalho para leitores de tela e teclado */}
        <a href="#conteudo" className="skip-link">
          Pular para o conteúdo
        </a>
        <TemaProvider>
          <AuthGate>
          <div
            className="flex min-h-screen"
            style={{ backgroundColor: "var(--bg-primary)" }}
          >
            {/* Sidebar — visível apenas em telas médias e maiores */}
            <Sidebar />

            {/* Conteúdo principal */}
            <main
              id="conteudo"
              tabIndex={-1}
              className="flex-1 min-h-screen
                         pb-[76px] md:pb-0
                         md:ml-[240px]
                         px-4 py-5
                         md:px-8 md:py-8"
              style={{ backgroundColor: "var(--bg-primary)" }}
            >
              <div className="max-w-7xl mx-auto w-full">
                <PageTransition>{children}</PageTransition>
              </div>
            </main>
          </div>

          {/* Bottom nav — visível apenas em mobile */}
          <MobileNav />
          </AuthGate>

          <Toaster />
          <ClientInit />
        </TemaProvider>
      </body>
    </html>
  );
}
