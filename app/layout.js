import "./globals.css";
import Navbar from "@/components/Navbar";
import { getUser } from "@/lib/auth";

export const metadata = { title: "Nagrik Setu · Grievance Redressal Portal", description: "Report public issues and track their resolution." };

export default async function RootLayout({ children }) {
  const user = await getUser().catch(() => null);
  return (
    <html lang="en">
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:block focus:p-2">Skip to content</a>
        <Navbar user={user} />
        <main id="main" className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
