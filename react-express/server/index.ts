import { createServer as createHttpServer } from "node:http";
import path from "node:path";
import express from "express";
import { api } from "./api";

const app = express();
const server = createHttpServer(app);
const port = Number(process.env.PORT ?? 3000);

app.use("/api", api);

if (process.env.NODE_ENV === "production") {
  const dist = path.resolve("dist");
  app.use(express.static(dist));
  app.use((_req, res) => res.sendFile(path.join(dist, "index.html")));
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({ server: { middlewareMode: true, hmr: { server } }, appType: "spa" });
  app.use(vite.middlewares);
}

server.listen(port, () => console.log(`Leafcart is running at http://localhost:${port}`));
