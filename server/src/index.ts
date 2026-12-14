import "dotenv/config";
import { createApp } from "./app.js";
import { bootstrapAdmin } from "./lib/bootstrapAdmin.js";

const port = Number(process.env.PORT ?? 4000);
const app = createApp();

async function start() {
  await bootstrapAdmin();
  app.listen(port, () => {
    console.log(`server listening on :${port}`);
  });
}

start();
