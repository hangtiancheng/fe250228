import { app } from "electron";
import pino from "pino";

export const logger = app.isPackaged
  ? pino({ name: app.name }, process.stderr)
  : pino({
      name: app.name,
      level: "debug",
      transport: {
        target: "pino-pretty",
        options: {
          destination: 2,
          colorize: process.stderr.isTTY ?? false,
          translateTime: "SYS:standard",
          ignore: "pid,hostname",
        },
      },
    });
