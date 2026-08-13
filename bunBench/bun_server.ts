import { Database } from "bun:sqlite";

interface User {
  id: number;
  name: string;
  role: string;
}

const PORT = 3002;
const db = new Database("users.db");

Bun.serve({
  port: PORT,
  async fetch(req: Request) {
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    // Normalize path so "/users" and "/users/" both work seamlessly
    const pathname = url.pathname.replace(/\/$/, "") || "/";

    try {
      // 1. CREATE (POST /users)
      if (pathname === "/users" && req.method === "POST") {
        // Assert the expected shape so TS knows 'name' and 'role' exist
        const body = (await req.json().catch(() => ({}))) as {
          name?: string;
          role?: string;
        };
        const { name, role } = body;

        if (
          !name ||
          !role ||
          typeof name !== "string" ||
          typeof role !== "string"
        ) {
          return Response.json({ error: "Validation Failed" }, { status: 400 });
        }

        // Use generics to type the expected return object and bind parameters
        const query = db.query<{ id: number }, [string, string]>(
          "INSERT INTO users (name, role) VALUES (?, ?) RETURNING id",
        );
        const result = query.get(name, role);

        if (!result) {
          return Response.json(
            { error: "Failed to create user" },
            { status: 500 },
          );
        }

        return Response.json({ id: result.id, name, role }, { status: 201 });
      }

      // 2. READ (GET /users or GET /users?id=X)
      if (pathname === "/users" && req.method === "GET") {
        if (id) {
          // Get single user
          const user = db
            .query<User, [string]>("SELECT * FROM users WHERE id = ?")
            .get(id);
          if (!user)
            return Response.json({ error: "User not found" }, { status: 404 });
          return Response.json(user);
        } else {
          // Get all users
          const users = db.query<User, []>("SELECT * FROM users").all();
          return Response.json(users);
        }
      }

      // 3. UPDATE (PUT /users?id=X)
      if (pathname === "/users" && req.method === "PUT") {
        if (!id)
          return Response.json(
            { error: "Missing identifier" },
            { status: 400 },
          );

        const body = (await req.json().catch(() => ({}))) as {
          name?: string;
          role?: string;
        };
        const { name, role } = body;

        if (
          !name ||
          !role ||
          typeof name !== "string" ||
          typeof role !== "string"
        ) {
          return Response.json({ error: "Validation Failed" }, { status: 400 });
        }

        const stmt = db.prepare(
          "UPDATE users SET name = ?, role = ? WHERE id = ?",
        );
        const info = stmt.run(name, role, id);

        if (info.changes === 0) {
          return Response.json({ error: "User not found" }, { status: 404 });
        }

        return Response.json({ id: Number(id), name, role });
      }

      // 4. DELETE (DELETE /users?id=X)
      if (pathname === "/users" && req.method === "DELETE") {
        if (!id)
          return Response.json(
            { error: "Missing identifier" },
            { status: 400 },
          );

        const stmt = db.prepare("DELETE FROM users WHERE id = ?");
        const info = stmt.run(id);

        if (info.changes === 0) {
          return Response.json({ error: "User not found" }, { status: 404 });
        }

        return Response.json({ success: true, message: `Deleted user ${id}` });
      }

      return Response.json({ error: "Endpoint not found" }, { status: 404 });
    } catch (error: unknown) {
      // Safely narrow the `unknown` error to extract the message
      const errorMessage =
        error instanceof Error ? error.message : "An unknown error occurred";
      return Response.json(
        { error: "Server Error", details: errorMessage },
        { status: 500 },
      );
    }
  },
});

console.log(`Bun API operational on port ${PORT}`);
