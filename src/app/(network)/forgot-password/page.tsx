import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/forms/AuthForms";

export const metadata: Metadata = { title: "Reset your password | Printopia", robots: { index: false } };
export default function ForgotPasswordPage() { return <ForgotPasswordForm />; }
