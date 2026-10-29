"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import {
  CheckoutError,
  createOrderAndCheckout,
} from "@/features/orders/service";

// The only input taken from the browser is the case id. Service, brand and
// price are all derived on the server from the case itself.
export async function startCheckoutAction(formData: FormData) {
  const user = await requireUser();
  const caseId = String(formData.get("caseId") ?? "");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

  let checkoutUrl: string;
  try {
    const result = await createOrderAndCheckout({
      ownerUserId: user.id,
      caseId,
      customerEmail: user.email ?? "",
      returnUrl: `${siteUrl}/cases/${caseId}/receipt`,
    });
    checkoutUrl = result.checkoutUrl;
  } catch (err) {
    if (err instanceof CheckoutError) {
      redirect(
        `/cases/${caseId}/checkout?error=${encodeURIComponent(err.message)}`,
      );
    }
    throw err;
  }

  // Outside the try: redirect() works by throwing.
  redirect(checkoutUrl);
}
