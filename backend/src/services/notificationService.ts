import { NotificationRepository } from "../repositories/notificationRepository";
import { paginationMeta } from "../utils/http";
import type { AuthUser } from "../types";

export class NotificationService {
  constructor(private readonly notifications: NotificationRepository) {}

  async mine(actor: AuthUser, page: number, limit: number) {
    const { items, total } = await this.notifications.listByUser(actor.id, page, limit);
    const unread = await this.notifications.countUnread(actor.id);
    return { items, meta: { ...paginationMeta(page, limit, total), unread } };
  }

  async markAllRead(actor: AuthUser) {
    await this.notifications.markAllRead(actor.id);
  }
}
