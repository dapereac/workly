import pino from "pino";

export type Logger = pino.Logger;

export function createLogger(level: string): Logger {
  return pino({
    level,
    base: { service: "del-aula-al-mercado-api" },
    redact: {
      paths: [
        "req.headers.authorization",
        "req.body.password",
        "req.body.refreshToken",
        "res.headers['set-cookie']",
        "*.password",
        "*.passwordHash"
      ],
      censor: "[REDACTED]"
    }
  });
}
