import { NextRequest, NextResponse } from "next/server";
import { readStore, writeStore, appendAuditLog } from "@/lib/store";
import { verifyRazorpayWebhookSignature } from "@/lib/integrations";
import { dispatchNotification } from "@/lib/services/notifications";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ code: "INVALID_SIGNATURE", message: "Webhook signature verification failed." }, { status: 401 });
  }
  let payload: {
    event?: string;
    payload?: {
      payment_link?: { entity?: { reference_id?: string; id?: string } };
      payment?: { entity?: { id?: string } };
    };
  };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ code: "INVALID_JSON", message: "Malformed webhook payload." }, { status: 400 });
  }

  if (payload.event === "payment_link.paid" || payload.event === "payment.captured") {
    const refId = payload.payload?.payment_link?.entity?.reference_id || payload.payload?.payment_link?.entity?.id;
    const paymentId = payload.payload?.payment?.entity?.id || refId || "razorpay-paid";
    const store = await readStore();
    const membership = store.memberships.find((m) => m.paymentReference === refId || m.id === refId);
    if (membership) {
      membership.status = "ACTIVE";
      membership.paymentReference = paymentId;
      membership.renewalDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      membership.updatedAt = new Date().toISOString();
      const user = store.users.find((u) => u.id === membership.userId);
      if (user && !user.roles.includes("member")) {
        user.roles.push("member");
      }
      if (user) {
        await dispatchNotification(
          {
            userId: user.id,
            eventType: "PAYMENT_CONFIRMED",
            title: "Private Circle membership active",
            body: `Your payment (${paymentId}) has been confirmed. Welcome to Good Realty Private Circle.`,
            email: user.email.includes("@") ? user.email : undefined,
            phone: user.phone,
            link: "/private-circle",
          },
          store
        );
      }
      appendAuditLog(store, {
        actorId: "system:razorpay",
        action: "MEMBERSHIP_PAYMENT_CONFIRMED",
        targetType: "membership",
        targetId: membership.id,
        details: `Payment reference ${paymentId}`,
      });
      await writeStore(store);
    }
  }
  return NextResponse.json({ code: "OK" });
}
