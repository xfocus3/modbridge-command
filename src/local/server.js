"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { handleRequest } = require("../server");

const projectRoot = path.resolve(__dirname, "../..");
const publicDir = path.join(projectRoot, "public");
const port = Number(process.env.PORT || 4173);

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
};

function serveStatic(requestPath, response) {
  const relativePath = requestPath === "/" ? "index.html" : requestPath.replace(/^\/+/, "");
  const filePath = path.normalize(path.join(publicDir, relativePath));
  if (!filePath.startsWith(publicDir)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    response.writeHead(404);
    response.end("Not found");
    return;
  }
  const extension = path.extname(filePath);
  response.writeHead(200, {
    "content-type": contentTypes[extension] || "application/octet-stream",
    "cache-control": "no-store",
  });
  fs.createReadStream(filePath).pipe(response);
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/internal/")) {
    const result = await handleRequest(url.pathname);
    response.writeHead(result.statusCode, result.headers);
    response.end(result.body);
    return;
  }
  serveStatic(url.pathname, response);
});

server.listen(port, () => {
  console.log(`ModBridge Command local demo: http://127.0.0.1:${port}`);
});
