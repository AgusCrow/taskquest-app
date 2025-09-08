import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/components/auth-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TaskQuest - Tu lista de tareas gamificada multiplayer",
  description: "Transforma tu lista de tareas en una experiencia gamificada donde puedes jugar con amigos, ganar experiencia y competir por el primer lugar.",
  keywords: ["TaskQuest", "gamificación", "tareas", "multijugador", "productividad", "juegos"],
  authors: [{ name: "TaskQuest Team" }],
  openGraph: {
    title: "TaskQuest - Gamificación de Tareas",
    description: "Tu lista de tareas gamificada multiplayer",
    url: "https://taskquest.com",
    siteName: "TaskQuest",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "TaskQuest - Gamificación de Tareas",
    description: "Tu lista de tareas gamificada multiplayer",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <AuthProvider>
          {children}
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
