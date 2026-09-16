import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mapRouter from "./routes/map.routes.js";

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);

app.use(express.json());

app.use("/map", mapRouter);

export default app;
