import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Profile",
  description: "Your LifePage account details and career reports.",
};

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  return children;
}
