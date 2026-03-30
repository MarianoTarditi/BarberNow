import { createConnection as createTcpConnection } from "node:net";
import { connect as createTlsConnection } from "node:tls";

import type { NotificationGateway, PasswordResetMailGateway } from "@/src/application/context";
import type { NotificationJob } from "@/src/domain/booking/entities";
import { buildNotificationEmailMessage } from "@/src/infrastructure/notifications/booking-email-renderer";
import { buildPasswordResetEmailMessage } from "@/src/infrastructure/notifications/password-reset-email-renderer";
import { env } from "@/src/lib/env";

type SmtpConnection = ReturnType<typeof createTcpConnection> | ReturnType<typeof createTlsConnection>;

type SmtpGatewayConfig = {
  from: string;
  host: string;
  port: number;
  username: string;
  password: string;
  secure: boolean;
  timeoutMs: number;
  timezone: string;
  supportUrl?: string;
};

export type FakeNotificationDelivery = {
  deliveredAt: string;
  job: NotificationJob;
};

export type FakePasswordResetDelivery = {
  deliveredAt: string;
  recipient: string;
  resetUrl: string;
  businessName: string;
};

const fakeNotificationDeliveries: FakeNotificationDelivery[] = [];
const fakePasswordResetDeliveries: FakePasswordResetDelivery[] = [];

function createFakeNotificationGateway(): NotificationGateway {
  return {
    async send(job) {
      fakeNotificationDeliveries.push({
        deliveredAt: new Date().toISOString(),
        job: structuredClone(job),
      });
    },
  };
}

function createFakePasswordResetMailGateway(): PasswordResetMailGateway {
  return {
    async send(input) {
      fakePasswordResetDeliveries.push({
        deliveredAt: new Date().toISOString(),
        recipient: input.recipient,
        resetUrl: input.resetUrl,
        businessName: input.businessName,
      });
    },
  };
}

export function getFakeNotificationDeliveries() {
  const deliveries = fakeNotificationDeliveries.map((delivery) => structuredClone(delivery));
  fakeNotificationDeliveries.length = 0;
  return deliveries;
}

export function getFakePasswordResetDeliveries() {
  const deliveries = fakePasswordResetDeliveries.map((delivery) => structuredClone(delivery));
  fakePasswordResetDeliveries.length = 0;
  return deliveries;
}

async function readSmtpReply(socket: SmtpConnection, timeoutMs: number) {
  return await new Promise<{ code: number; lines: string[] }>((resolve, reject) => {
    let buffer = "";
    const lines: string[] = [];

    const cleanup = () => {
      clearTimeout(timer);
      socket.off("data", onData);
      socket.off("error", onError);
      socket.off("close", onClose);
    };

    const finish = (code: number) => {
      cleanup();
      resolve({ code, lines: [...lines] });
    };

    const fail = (error: Error) => {
      cleanup();
      reject(error);
    };

    const timer = setTimeout(() => fail(new Error("SMTP_TIMEOUT")), timeoutMs);
    const onError = (error: Error) => fail(error);
    const onClose = () => fail(new Error("SMTP_CONNECTION_CLOSED"));
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString("utf8");

      while (true) {
        const newlineIndex = buffer.indexOf("\n");
        if (newlineIndex < 0) {
          return;
        }

        const rawLine = buffer.slice(0, newlineIndex).replace(/\r$/, "");
        buffer = buffer.slice(newlineIndex + 1);

        if (!rawLine) {
          continue;
        }

        lines.push(rawLine);
        const match = rawLine.match(/^(\d{3})([ -])(.*)$/);

        if (match && match[2] === " ") {
          finish(Number(match[1]));
          return;
        }
      }
    };

    socket.on("data", onData);
    socket.on("error", onError);
    socket.on("close", onClose);
  });
}

async function sendSmtpCommand(socket: SmtpConnection, command: string, timeoutMs: number) {
  socket.write(`${command}\r\n`);
  return await readSmtpReply(socket, timeoutMs);
}

async function openSmtpConnection(config: SmtpGatewayConfig): Promise<SmtpConnection> {
  const socket = config.secure
    ? createTlsConnection({ host: config.host, port: config.port })
    : createTcpConnection({ host: config.host, port: config.port });

  await new Promise<void>((resolve, reject) => {
    socket.once(config.secure ? "secureConnect" : "connect", resolve);
    socket.once("error", reject);
  });

  return socket;
}

async function sendEmailMessage(recipient: string, message: string, config: SmtpGatewayConfig) {
  const socket = await openSmtpConnection(config);

  try {
    const greeting = await readSmtpReply(socket, config.timeoutMs);
    if (greeting.code !== 220) {
      throw new Error(`SMTP_GREETING_${greeting.code}`);
    }

    const ehlo = await sendSmtpCommand(socket, `EHLO ${config.host}`, config.timeoutMs);
    if (ehlo.code !== 250) {
      throw new Error(`SMTP_EHLO_${ehlo.code}`);
    }

    if (config.username || config.password) {
      const auth = await sendSmtpCommand(socket, "AUTH LOGIN", config.timeoutMs);
      if (auth.code !== 334) {
        throw new Error(`SMTP_AUTH_${auth.code}`);
      }

      const authUser = await sendSmtpCommand(
        socket,
        Buffer.from(config.username, "utf8").toString("base64"),
        config.timeoutMs,
      );
      if (authUser.code !== 334) {
        throw new Error(`SMTP_AUTH_USER_${authUser.code}`);
      }

      const authPass = await sendSmtpCommand(
        socket,
        Buffer.from(config.password, "utf8").toString("base64"),
        config.timeoutMs,
      );
      if (authPass.code !== 235) {
        throw new Error(`SMTP_AUTH_PASS_${authPass.code}`);
      }
    }

    const mailFrom = await sendSmtpCommand(socket, `MAIL FROM:<${config.from}>`, config.timeoutMs);
    if (mailFrom.code !== 250) {
      throw new Error(`SMTP_MAIL_FROM_${mailFrom.code}`);
    }

    const rcptTo = await sendSmtpCommand(socket, `RCPT TO:<${recipient}>`, config.timeoutMs);
    if (rcptTo.code !== 250 && rcptTo.code !== 251) {
      throw new Error(`SMTP_RCPT_TO_${rcptTo.code}`);
    }

    const data = await sendSmtpCommand(socket, "DATA", config.timeoutMs);
    if (data.code !== 354) {
      throw new Error(`SMTP_DATA_${data.code}`);
    }

    const transferReply = await sendSmtpCommand(socket, `${message}\r\n.`, config.timeoutMs);
    if (transferReply.code !== 250) {
      throw new Error(`SMTP_BODY_${transferReply.code}`);
    }

    await sendSmtpCommand(socket, "QUIT", config.timeoutMs);
  } finally {
    socket.end();
  }
}

function createSmtpNotificationGateway(config: SmtpGatewayConfig): NotificationGateway {
  return {
    async send(job) {
      const message = buildNotificationEmailMessage(job, {
        from: config.from,
        timezone: config.timezone,
        supportUrl: config.supportUrl,
      });
      await sendEmailMessage(job.recipient, message, config);
    },
  };
}

function createSmtpPasswordResetMailGateway(config: SmtpGatewayConfig): PasswordResetMailGateway {
  return {
    async send(input) {
      const message = buildPasswordResetEmailMessage(input, {
        from: config.from,
        businessName: input.businessName,
      });
      await sendEmailMessage(input.recipient, message, config);
    },
  };
}

function getSmtpConfig(): SmtpGatewayConfig {
  return {
    from: env.smtpFrom,
    host: env.smtpHost,
    port: env.smtpPort,
    username: env.smtpUsername,
    password: env.smtpPassword,
    secure: env.smtpSecure,
    timeoutMs: 10000,
    timezone: env.timezone,
    supportUrl: env.supportUrl,
  };
}

export function createNotificationGateway(): NotificationGateway {
  if (env.smtpMode !== "smtp") {
    return createFakeNotificationGateway();
  }

  return createSmtpNotificationGateway(getSmtpConfig());
}

export function createPasswordResetMailGateway(): PasswordResetMailGateway {
  if (env.smtpMode !== "smtp") {
    return createFakePasswordResetMailGateway();
  }

  return createSmtpPasswordResetMailGateway(getSmtpConfig());
}
