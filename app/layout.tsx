import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Archive AI — Document answers with evidence",
  description: "A secure RAG workspace for grounded answers from your PDFs with page-level citations.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>): React.ReactElement {
  return <html lang="en"><body>{children}</body></html>;
}
