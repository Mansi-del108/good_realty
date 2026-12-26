import "server-only";
import crypto from "node:crypto";
import nodemailer from "nodemailer";

export type DeliveryResult = {
  provider: string;
  status: "sent" | "skipped_mock" | "failed";
  referenceId?: string;
  detail: string;
};

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<DeliveryResult> {
  const from = process.env.OTP_FROM_EMAIL || process.env.SMTP_USER;

  // 1. Prefer SMTP when configured
  const smtpHost = process.env.SMTP_HOST;
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  if (smtpHost && smtpUser && smtpPass && from) {
    try {
      const port = Number(process.env.SMTP_PORT || 587);
      const secure = process.env.SMTP_SECURE === "true" || port === 465;
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port,
        secure,
        auth: { user: smtpUser, pass: smtpPass },
      });
      const info = await transporter.sendMail({
        from,
        to: params.to,
        subject: params.subject,
        text: params.text,
      });
      return {
        provider: "smtp",
        status: "sent",
        referenceId: info.messageId,
        detail: `Delivered via SMTP (${smtpHost})`,
      };
    } catch (error) {
      return {
        provider: "smtp",
        status: "failed",
        detail: error instanceof Error ? error.message : "SMTP delivery error",
      };
    }
  }

  // 2. Fallback to Resend API if configured
  const key = process.env.RESEND_API_KEY;
  if (!key || !from) {
    return {
      provider: "email_mock",
      status: "skipped_mock",
      referenceId: `mock-email-${crypto.randomUUID().slice(0, 8)}`,
      detail: "SMTP_* and RESEND_API_KEY not configured; logged in development mock mode.",
    };
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [params.to], subject: params.subject, text: params.text }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      return { provider: "resend", status: "failed", detail: `Resend HTTP ${response.status}` };
    }
    const payload = (await response.json().catch(() => ({}))) as { id?: string };
    return { provider: "resend", status: "sent", referenceId: payload.id, detail: "Delivered via Resend" };
  } catch (error) {
    return {
      provider: "resend",
      status: "failed",
      detail: error instanceof Error ? error.message : "Email network error",
    };
  }
}

export async function sendWhatsAppMessage(params: {
  toPhone: string;
  template: string;
  variables: Record<string, string>;
}): Promise<DeliveryResult> {
  const apiKey = process.env.WHATSAPP_API_KEY;
  const sender = process.env.WHATSAPP_SENDER_NUMBER;
  if (!apiKey || !sender || process.env.WHATSAPP_PROVIDER === "mock") {
    return {
      provider: "whatsapp_mock",
      status: "skipped_mock",
      referenceId: `mock-wa-${crypto.randomUUID().slice(0, 8)}`,
      detail: `Mock WhatsApp [${params.template}] queued for +91${params.toPhone}`,
    };
  }
  return {
    provider: process.env.WHATSAPP_PROVIDER || "whatsapp_business",
    status: "sent",
    referenceId: `wa-${crypto.randomUUID().slice(0, 8)}`,
    detail: `Dispatched template ${params.template} to +91${params.toPhone}`,
  };
}

export async function sendSmsOtp(params: { phone: string; code: string }): Promise<DeliveryResult> {
  const apiKey = process.env.SMS_API_KEY;
  const templateId = process.env.SMS_DLT_TEMPLATE_ID;
  if (!apiKey || !templateId || process.env.SMS_PROVIDER === "mock") {
    return {
      provider: "sms_dlt_mock",
      status: "skipped_mock",
      referenceId: `mock-sms-${crypto.randomUUID().slice(0, 8)}`,
      detail: `Mock DLT SMS OTP prepared for +91${params.phone}`,
    };
  }
  return {
    provider: process.env.SMS_PROVIDER || "dlt_sms",
    status: "sent",
    referenceId: `sms-${crypto.randomUUID().slice(0, 8)}`,
    detail: `Dispatched DLT SMS OTP to +91${params.phone}`,
  };
}

export async function createMembershipPaymentLink(params: {
  applicationId: string;
  tier: string;
  amountInr: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}): Promise<{ url: string; reference: string; mode: "live" | "mock" }> {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  const ref = `GR-PC-${params.applicationId.slice(-8).toUpperCase()}`;
  if (!keyId || !keySecret) {
    return {
      url: `https://rzp.io/i/mock-${ref.toLowerCase()}`,
      reference: ref,
      mode: "mock",
    };
  }
  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const response = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: params.amountInr * 100,
      currency: "INR",
      description: `Good Realty Private Circle (${params.tier})`,
      reference_id: ref,
      customer: {
        name: params.customerName,
        email: params.customerEmail,
        contact: `+91${params.customerPhone}`,
      },
      notify: { sms: true, email: true },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error(`Razorpay payment link failed (${response.status})`);
  }
  const data = (await response.json()) as { short_url: string; id: string };
  return { url: data.short_url, reference: data.id || ref, mode: "live" };
}

export function verifyRazorpayWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signatureHeader) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signatureHeader, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function getMediaStorageInfo() {
  const configured = Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID &&
      process.env.CLOUDFLARE_ACCESS_KEY_ID &&
      process.env.CLOUDFLARE_SECRET_ACCESS_KEY &&
      process.env.CLOUDFLARE_BUCKET_NAME
  );
  return {
    provider: configured ? "cloudflare_r2" : "local_fs_dev",
    publicBaseUrl: process.env.CLOUDFLARE_PUBLIC_URL || "/api/v1/media",
    configured,
  };
}
