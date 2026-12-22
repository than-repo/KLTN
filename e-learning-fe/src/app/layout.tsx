import type { Metadata } from "next";
import { themeInitializationScript } from "@/lib/theme";
import { AuthProvider } from "@/providers/auth-provider";
import { WishlistProvider } from "@/providers/wishlist-provider";
import "../styles/globals.css";
import "../styles/learning-theme.css";

export const metadata: Metadata = {
  title: "E-Learning System",
  description: "Learn, teach, and manage online courses in one platform.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitializationScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          <WishlistProvider>{children}</WishlistProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
