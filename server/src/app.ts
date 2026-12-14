import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { healthRouter } from "./routes/health.js";
import { adminRouter } from "./routes/admin.js";
import { eventsAdminRouter, eventsPublicRouter } from "./routes/events.js";
import { hallsAdminRouter, hallsPublicRouter } from "./routes/halls.js";
import { departmentsAdminRouter, departmentsPublicRouter } from "./routes/departments.js";
import { auditLogRouter } from "./routes/auditLog.js";
import { entriesForEventRouter, entriesRouter } from "./routes/entries.js";
import { adminDashboardRouter } from "./routes/adminDashboard.js";
import { adminEntriesRouter } from "./routes/adminEntries.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN?.split(",") ?? true,
      credentials: true,
    })
  );
  app.use(express.json());
  app.use(cookieParser());

  app.use("/api/health", healthRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/admin/events", eventsAdminRouter);
  app.use("/api/events", eventsPublicRouter);
  app.use("/api/admin/halls", hallsAdminRouter);
  app.use("/api/halls", hallsPublicRouter);
  app.use("/api/admin/departments", departmentsAdminRouter);
  app.use("/api/departments", departmentsPublicRouter);
  app.use("/api/admin/audit-log", auditLogRouter);
  app.use("/api/admin/dashboard", adminDashboardRouter);
  app.use("/api/admin/entries", adminEntriesRouter);
  app.use("/api/events/:eventId/entries", entriesForEventRouter);
  app.use("/api/entries", entriesRouter);

  app.use((_req, res) => {
    res.status(404).json({ error: { message: "Not found" } });
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: { message: "Internal server error" } });
  });

  return app;
}
