import "server-only";
import { readStore, writeStore, uid, type Store } from "@/lib/store";
import { sendTransactionalEmail, sendWhatsAppMessage } from "@/lib/integrations";

export async function dispatchNotification(
  params: {
    userId: string;
    eventType: string;
    title: string;
    body: string;
    link?: string;
    phone?: string;
    email?: string;
  },
  existingStore?: Store
) {
  const store = existingStore ?? await readStore();
  store.notifications ??= [];
  const prefs = store.notificationPreferences?.find((p) => p.userId === params.userId);
  const now = new Date().toISOString();

  store.notifications.push({
    id: uid("notif"),
    userId: params.userId,
    channel: "in_app",
    eventType: params.eventType,
    title: params.title,
    body: params.body,
    link: params.link,
    deliveryStatus: "sent",
    readAt: null,
    createdAt: now,
  });

  if (params.email && (prefs?.emailEnabled ?? true)) {
    const res = await sendTransactionalEmail({
      to: params.email,
      subject: `Good Realty · ${params.title}`,
      text: params.body,
    });
    store.notifications.push({
      id: uid("notif"),
      userId: params.userId,
      channel: "email",
      eventType: params.eventType,
      title: params.title,
      body: params.body,
      link: params.link,
      deliveryStatus: res.status,
      readAt: null,
      createdAt: now,
    });
  }

  if (params.phone && (prefs?.whatsappEnabled ?? true)) {
    const res = await sendWhatsAppMessage({
      toPhone: params.phone,
      template: params.eventType,
      variables: { title: params.title, body: params.body },
    });
    store.notifications.push({
      id: uid("notif"),
      userId: params.userId,
      channel: "whatsapp",
      eventType: params.eventType,
      title: params.title,
      body: params.body,
      link: params.link,
      deliveryStatus: res.status,
      readAt: null,
      createdAt: now,
    });
  }

  if (!existingStore) {
    await writeStore(store);
  }
}

export async function notifyAllAdmins(
  params: { eventType: string; title: string; body: string; link?: string },
  existingStore?: Store
) {
  const store = existingStore ?? await readStore();
  const admins = store.users.filter((u) => u.roles.includes("admin") && !u.suspended && !u.deletedAt);
  for (const admin of admins) {
    await dispatchNotification(
      {
        userId: admin.id,
        eventType: params.eventType,
        title: params.title,
        body: params.body,
        link: params.link,
        email: admin.email.includes("@") ? admin.email : undefined,
        phone: admin.phone,
      },
      store
    );
  }
  if (!existingStore) {
    await writeStore(store);
  }
}
