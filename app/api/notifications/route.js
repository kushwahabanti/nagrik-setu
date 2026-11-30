import { route } from "@/lib/api";
import { Notification } from "@/models/misc";

export const GET = route({}, async ({ user }) => ({
  notifications: await Notification.find({ userId: user.id }).sort({ createdAt: -1 }).limit(20).lean(),
  unread: await Notification.countDocuments({ userId: user.id, read: false }),
}));
export const PATCH = route({}, async ({ user }) => { await Notification.updateMany({ userId: user.id, read: false }, { read: true }); return { ok: true }; });
