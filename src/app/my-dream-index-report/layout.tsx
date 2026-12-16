import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Dream Index Report",
  description: "Your LifePage Dream Index reports for the careers you explored.",
};

export default function DreamIndexReportLayout({ children }: { children: React.ReactNode }) {
  return children;
}
