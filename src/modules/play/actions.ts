"use server";
import { revalidatePath } from "next/cache";
import { currentIdentity } from "@/modules/auth/server";
import { getDb } from "@/db/client";
import { LIMITS, RATE_LIMITED_MESSAGE } from "@/modules/security/rate-limit";
import { within } from "@/modules/security/request";
import { cancelPlayOrder, placePlayOrder, playMessage } from "./store";

export async function placeOrderAction(input: unknown) {
  const identity = await currentIdentity();
  if (!identity) return { ok: false as const, error: "Sign in to continue." };
  if (!(await within(LIMITS.social, `user:${identity.id}`))) return { ok: false as const, error: RATE_LIMITED_MESSAGE };
  try {
    const result = await placePlayOrder(getDb(), identity.id, input);
    const marketId = (input as { marketId: string }).marketId;
    revalidatePath(`/markets/${marketId}`);
    revalidatePath("/portfolio");
    return { ok: true as const, filled: result.filled };
  } catch (error) {
    return { ok: false as const, error: playMessage(error) };
  }
}

export async function cancelOrderAction(orderId: string) {
  const identity = await currentIdentity();
  if (!identity) return { ok: false as const, error: "Sign in to continue." };
  if (!(await within(LIMITS.social, `user:${identity.id}`))) return { ok: false as const, error: RATE_LIMITED_MESSAGE };
  try {
    await cancelPlayOrder(getDb(), identity.id, orderId);
    revalidatePath("/portfolio");
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, error: playMessage(error) };
  }
}
