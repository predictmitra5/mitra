"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db/client";
import { createAuthClient, currentIdentity } from "@/modules/auth/server";
import { deleteAuthIdentity } from "@/modules/auth/admin";
import { safeReturnTo, type FormState } from "@/modules/auth/policy";
import { LIMITS, RATE_LIMITED_MESSAGE } from "@/modules/security/rate-limit";
import { within } from "@/modules/security/request";
import { cookies } from "next/headers";
import { AccountError, provisionAccount } from "./provision";
import { openPlayAccount } from "@/modules/play/store";
import { PLAY } from "@/modules/play/config";
import { saveTopics } from "./topics";
import { WithdrawalError, withdrawAccount } from "./withdrawal";
import { withdrawalStorage } from "./withdrawal-storage";

export async function completeProfile(_state: FormState, form: FormData): Promise<FormState> {
  try {
    const identity = await currentIdentity();
    if (!identity) return { error: "Sign in with your verified email to continue." };
    if (!(await within(LIMITS.onboarding, `user:${identity.id}`))) return { error: RATE_LIMITED_MESSAGE };
    const displayName = form.get("displayName");
    const handle = form.get("handle");
    if (typeof displayName !== "string" || typeof handle !== "string") return { error: "Enter a display name and username." };
    await provisionAccount(getDb(), identity.id, {
      displayName, handle, adultConfirmed: form.get("adultConfirmed") === "on",
    });
    // $10,000 of play money and any referral (DECISIONS.md 2026-12-01). Never blocks sign-up.
    try {
      const jar = await cookies();
      await openPlayAccount(getDb(), identity.id, jar.get(PLAY.referral.cookie)?.value);
      jar.delete(PLAY.referral.cookie);
    } catch {
      // The account opens on its first trade instead.
    }
  } catch (error) {
    if (error instanceof AccountError) return { error: error.message };
    return { error: "We couldn’t finish setting up your account. Please try again shortly." };
  }
  revalidatePath("/", "layout");
  // Onboarding continues with the photo (decided 2026-10-05).
  const next = safeReturnTo(form.get("next"));
  redirect(`/welcome?step=photo${next ? `&next=${encodeURIComponent(next)}` : ""}`);
}

/** Onboarding: the topics they want to follow. Choosing none is fine. */
export async function saveOnboardingTopics(_state: FormState, form: FormData): Promise<FormState> {
  try {
    const identity = await currentIdentity();
    if (!identity) return { error: "Sign in with your verified email to continue." };
    if (!(await within(LIMITS.onboarding, `user:${identity.id}`))) return { error: RATE_LIMITED_MESSAGE };
    await saveTopics(getDb(), identity.id, form.getAll("topic"));
  } catch {
    return { error: "We couldn’t save your topics. Please try again shortly." };
  }
  const next = safeReturnTo(form.get("next"));
  redirect(`/welcome?step=how${next ? `&next=${encodeURIComponent(next)}` : ""}`);
}

export async function deleteAccount(_state: FormState, form: FormData): Promise<FormState> {
  if (form.get("confirmation") !== "DELETE") return { error: "Type DELETE exactly to confirm." };
  const identity = await currentIdentity();
  if (!identity) return { error: "Sign in again before deleting your account." };
  if (!(await within(LIMITS.account, `user:${identity.id}`))) return { error: RATE_LIMITED_MESSAGE };
  try {
    await withdrawAccount(getDb(), identity.id, withdrawalStorage);
    await deleteAuthIdentity(identity.id);
  } catch (error) {
    if (error instanceof WithdrawalError) return { error: error.message };
    return { error: "Your account could not be deleted completely. Please try again." };
  }
  try {
    const client = await createAuthClient();
    await client.auth.signOut({ scope: "local" });
  } catch {
    // The identity is already gone; stale local cookies cannot authenticate.
  }
  revalidatePath("/", "layout");
  redirect("/sign-in?notice=account-deleted");
}
