import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser, homePathFor } from "@/lib/auth";

/** The front door: sends each person to the right home screen for their role. */
export default function IndexPage() {
  return (
    <Suspense fallback={null}>
      <RoleRedirect />
    </Suspense>
  );
}

async function RoleRedirect(): Promise<never> {
  const user = await getCurrentUser();
  redirect(homePathFor(user.role));
}
