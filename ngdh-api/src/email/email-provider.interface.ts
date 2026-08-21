export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
}

/** Every email provider (console/log default, real SMTP) implements this. */
export interface EmailProviderStrategy {
  send(message: EmailMessage): Promise<void>;
}
