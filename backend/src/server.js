import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env, getSetupStatus } from "./config/env.js";
import { logger } from "./utils/logger.js";
import { apiLimiter } from "./middleware/rateLimiter.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import apiRoutes from "./routes/index.js";
import { startBackgroundWorker } from "./workers/jobWorker.js";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: process.env.FRONTEND_URL,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(morgan("tiny"));
  app.use("/api/v1", apiLimiter, apiRoutes);
  app.get("/health", (req, res) => {
    res.status(200).json({
      status: "ok",
      service: "question-sorter-api",
      timestamp: new Date().toISOString(),
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const isMainModule =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isMainModule) {
  const app = createApp();
  const setup = getSetupStatus();

  app.listen(env.port, () => {
    logger.info(
      "application",
      `Question Sorter API listening on http://localhost:${env.port}`,
      {
        env: env.nodeEnv,
        setupConfigured: setup.configured,
        missingCredentials: setup.missing,
      },
    );

    if (!setup.configured) {
      logger.warn(
        "application",
        "Running in SETUP_REQUIRED mode. Add Supabase & AI keys in backend/.env to enable full processing.",
        { missing: setup.missing },
      );
    } else if (process.env.RUN_WORKER_IN_PROCESS !== "false") {
      startBackgroundWorker();
    }
  });
}
