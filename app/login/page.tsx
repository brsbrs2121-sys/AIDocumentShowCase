import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";

export default function LoginPage(): React.ReactElement {
  return <main className="min-h-screen bg-[radial-gradient(circle_at_50%_10%,rgba(34,211,238,.12),transparent_30%),#07111f] px-6 py-10"><Link href="/" className="font-semibold">Archive AI</Link><div className="grid min-h-[calc(100vh-6rem)] place-items-center py-10"><AuthForm /></div></main>;
}
