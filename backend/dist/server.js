import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { getSupabasePublic } from "./config/supabase.js";
import { errorHandler } from "./middleware/error.middleware.js";
const app = express();
app.use(helmet());
app.use(cors({
    origin: env.corsOrigins,
    credentials: true,
}));
app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.get("/v1/health", async (_req, res) => {
    const supabaseConfigured = Boolean(getSupabasePublic());
    res.json({
        code: "OK",
        service: "good-realty-api",
        status: "healthy",
        supabaseConfigured,
        timestamp: new Date().toISOString(),
    });
});
app.use(errorHandler);
app.listen(env.port, () => {
    console.log(`Good Realty Express API listening on http://localhost:${env.port}`);
});
