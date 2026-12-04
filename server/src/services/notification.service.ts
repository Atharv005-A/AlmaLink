import { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

export type NotificationType = "INFO" | "SUCCESS" | "WARNING";

interface CreateNotificationInput {
  userId: number;
  title: string;
  message: string;
  type?: NotificationType;
  link?: string;
}

interface NotifyAdminsInput {
  title: string;
  message: string;
  type?: NotificationType;
  link?: string;
}

export class NotificationService {
  /**
   * Creates a single in-app notification for a specific user.
   */
  static async createNotification(
    { userId, title, message, type = "INFO", link }: CreateNotificationInput,
    db: DbClient = prisma
  ): Promise<void> {
    await db.notification.create({
      data: {
        userId,
        title,
        message,
        type,
        link: link ?? null,
      },
    });
  }

  /**
   * Broadcasts an in-app notification to all active College & Super Administrators.
   */
  static async notifyAdmins(
    { title, message, type = "INFO", link }: NotifyAdminsInput,
    db: DbClient = prisma
  ): Promise<void> {
    const admins = await db.user.findMany({
      where: {
        status: "ACTIVE",
        role: {
          name: { in: ["SUPER_ADMIN", "COLLEGE_ADMIN"] },
        },
      },
      select: { userId: true },
    });

    if (admins.length === 0) return;

    await db.notification.createMany({
      data: admins.map((admin) => ({
        userId: admin.userId,
        title,
        message,
        type,
        link: link ?? null,
      })),
    });
  }
}
