/* For testing on your own computer only:  npm run dev
   (Vercel does not use this file.) */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { POST as submit } from "./api/submit.js";
import { POST as responses } from "./api/responses.js";
import { POST as webhook } from "./api/razorpay-webhook.js";

const PORT = process.env.PORT || 3000;
const API = { "/api/submit": submit, "/api/responses": responses, "/api/razorpay-webhook": webhook };

// only these files are ever served, so .env stays private
const FILES = {
  "/":           ["index.html", "text/html"],
  "/index.html": ["index.html", "text/html"],
  "/styles.css": ["styles.css", "text/css"],
  "/script.js":  ["script.js", "text/javascript"],
  "/thank-you.html": ["thank-you.html", "text/html"],
  "/admin.html": ["admin.html", "text/html"],
  "/admin.css":  ["admin.css", "text/css"],
  "/admin.js":   ["admin.js", "text/javascript"]
};

createServer(async (req, res) => {
  const path = req.url.split("?")[0];

  if (Object.hasOwn(API, path)) {
    if (req.method !== "POST") return res.writeHead(405).end();
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 100000) return res.writeHead(413).end();
      chunks.push(chunk);
    }
    const headers = {
      cookie: req.headers.cookie || "",                       // keeps the admin signed in
      "x-razorpay-signature": req.headers["x-razorpay-signature"] || ""
    };
    const response = await API[path](new Request("http://localhost" + path, { method: "POST", headers, body: Buffer.concat(chunks) }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    return res.end(await response.text());
  }

  if (!Object.hasOwn(FILES, path)) return res.writeHead(404).end("Not found");
  const [file, type] = FILES[path];
  res.writeHead(200, { "Content-Type": type + "; charset=utf-8" });
  res.end(await readFile(new URL(file, import.meta.url)));
}).listen(PORT, "127.0.0.1", () => {
  console.log(`Form running at http://localhost:${PORT}`);
  console.log(`Admin page      http://localhost:${PORT}/admin.html`);
  if (!process.env.DATABASE_URL) console.warn("DATABASE_URL is missing. Add it to a .env file.");
});
