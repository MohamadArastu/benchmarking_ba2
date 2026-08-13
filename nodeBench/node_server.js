import http from "node:http";
import Database from "better-sqlite3";

const db = new Database("users.db");
const PORT = 3000;

// Helper to extract JSON request body safely from a Node stream
const getRequestBody = (req) => {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => (body += chunk.toString()));
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(new Error("Malformed JSON payload"));
      }
    });
  });
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const id = url.searchParams.get("id");

  // Normalize the path by removing the trailing slash (if it exists)
  // so that "/users/" and "/users" both evaluate to "/users"
  const pathname = url.pathname.replace(/\/$/, "") || "/";

  // Use setHeader instead of writeHead. This stages the header but
  // doesn't send the response yet, allowing you to set the status code later.
  res.setHeader("Content-Type", "application/json");

  try {
    // 1. CREATE (POST /users)
    if (pathname === "/users" && req.method === "POST") {
      const { name, role } = await getRequestBody(req);
      if (
        !name ||
        !role ||
        typeof name !== "string" ||
        typeof role !== "string"
      ) {
        res.writeHead(400);
        return res.end(
          JSON.stringify({ error: "Validation Failed: Missing name or role" }),
        );
      }
      const info = db
        .prepare("INSERT INTO users (name, role) VALUES (?, ?)")
        .run(name, role);

      res.writeHead(201);
      return res.end(JSON.stringify({ id: info.lastInsertRowid, name, role }));
    }

    // 2. READ (GET /users?id=X)
    // 2. READ (GET /users or GET /users?id=X)
    if (pathname === "/users" && req.method === "GET") {
      if (id) {
        // Fetch a single user if 'id' is provided
        const user = db.prepare("SELECT * FROM users WHERE id = ?").get(id);
        if (!user) {
          res.writeHead(404);
          return res.end(JSON.stringify({ error: "User record not found" }));
        }
        res.writeHead(200);
        return res.end(JSON.stringify(user));
      } else {
        // Fetch all users if no 'id' is provided
        const users = db.prepare("SELECT * FROM users").all();
        res.writeHead(200);
        return res.end(JSON.stringify(users));
      }
    }

    // 3. UPDATE (PUT /users?id=X)
    if (pathname === "/users" && req.method === "PUT") {
      if (!id) {
        res.writeHead(400);
        return res.end(JSON.stringify({ error: "Missing user identifier" }));
      }
      const { name, role } = await getRequestBody(req);
      if (
        !name ||
        !role ||
        typeof name !== "string" ||
        typeof role !== "string"
      ) {
        res.writeHead(400);
        return res.end(
          JSON.stringify({ error: "Validation Failed: Invalid fields" }),
        );
      }
      const result = db
        .prepare("UPDATE users SET name = ?, role = ? WHERE id = ?")
        .run(name, role, id);
      if (result.changes === 0) {
        res.writeHead(404);
        return res.end(
          JSON.stringify({ error: "User record not found to update" }),
        );
      }

      res.writeHead(200);
      return res.end(JSON.stringify({ id: Number(id), name, role }));
    }

    // 4. DELETE (DELETE /users?id=X)
    if (pathname === "/users" && req.method === "DELETE") {
      if (!id) {
        res.writeHead(400);
        return res.end(JSON.stringify({ error: "Missing user identifier" }));
      }
      const result = db.prepare("DELETE FROM users WHERE id = ?").run(id);
      if (result.changes === 0) {
        res.writeHead(404);
        return res.end(
          JSON.stringify({ error: "User record not found to delete" }),
        );
      }

      res.writeHead(200);
      return res.end(
        JSON.stringify({ success: true, message: `Deleted user ${id}` }),
      );
    }

    // Route Catch-All
    res.writeHead(404);
    res.end(JSON.stringify({ error: "Endpoint not found" }));
  } catch (error) {
    // Note: If the error happens *after* res.writeHead is called inside a route,
    // this 500 block will also trigger the headers-sent error.
    if (!res.headersSent) {
      res.writeHead(500);
      res.end(
        JSON.stringify({
          error: "Internal Server Error",
          details: error.message,
        }),
      );
    }
  }
});

server.listen(PORT, () =>
  console.log(`Node.js API operational on port ${PORT}`),
);
