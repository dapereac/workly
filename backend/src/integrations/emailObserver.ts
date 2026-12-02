import nodemailer, { type Transporter } from "nodemailer";
import type { AppConfig } from "../config";
import type {
  NotificationObserver,
  NotificationRecord,
  NotificationRepository
} from "../repositories/notificationRepository";
import type { UserRepository } from "../repositories/userRepository";

const SUBJECTS: Record<string, string> = {
  APPLICATION_RECEIVED: "Recibiste una nueva postulación",
  APPLICATION_ACCEPTED: "¡Tu postulación fue aceptada!",
  APPLICATION_REJECTED: "Tu postulación no fue seleccionada",
  APPLICATION_WITHDRAWN: "Un estudiante retiró su postulación",
  MILESTONE_COMPLETED: "Un hito fue entregado y espera tu revisión",
  MILESTONE_REOPENED: "La organización pidió cambios en un hito",
  MILESTONE_APPROVED: "La organización aprobó tu hito",
  CERTIFICATE_ISSUED: "¡Tu certificado ya está disponible!",
  EXPERIENCE_RATED: "Un estudiante calificó la experiencia en tu reto",
  ACCOUNT_VERIFIED: "Tu cuenta fue revisada por el administrador"
};

// Patrón GoF Observer: observador concreto que envía la notificación por correo
export class EmailObserver implements NotificationObserver {
  private transporter: Transporter;

  constructor(
    private readonly config: AppConfig,
    private readonly users: UserRepository,
    private readonly notifications: NotificationRepository
  ) {
    this.transporter = nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_PORT === 465,
      auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASS } : undefined
    });
  }

  async notificar(notification: NotificationRecord): Promise<void> {
    const user = await this.users.findById(notification.userId);
    if (!user) return;
    const subject = SUBJECTS[notification.type] ?? "Tienes una nueva notificación";
    try {
      await this.transporter.sendMail({
        from: this.config.SMTP_FROM,
        to: user.email,
        subject: `Workly · ${subject}`,
        text: `Hola ${user.name},\n\n${subject}.\nIngresa a Workly para ver el detalle.\n\nEquipo Workly — Del Aula al Mercado`
      });
      await this.notifications.updateStatus(notification.id, "Enviado");
    } catch {
      await this.notifications.updateStatus(notification.id, "Fallido");
    }
  }
}
