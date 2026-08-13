import { Database } from "@db/sqlite";

// 1. Define TypeScript Interfaces
interface User {
  id: number;
  name: string;
  role: string;
}

const db = new Database("users.db");
const PORT = 3001;

Deno.serve({ port: PORT }, async (req: Request) => {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");

  // Normalize pathname to handle both "/users" and "/users/"
  const pathname = url.pathname.replace(/\/$/, "") || "/";
  const headers = { "content-type": "application/json" };

  try {
    // 1. CREATE (POST /users)
    if (pathname === "/users" && req.method === "POST") {
      const { name, role } = await req.json().catch(() => ({}));
      if (
        !name ||
        !role ||
        typeof name !== "string" ||
        typeof role !== "string"
      ) {
        return new Response(
          JSON.stringify({ error: "Validation Failed: Missing fields" }),
          { status: 400, headers },
        );
      }

      // Use prepare().run() for inserts and updates
      db.prepare("INSERT INTO users (name, role) VALUES (?, ?)").run(
        name,
        role,
      );
      const lastId = db.lastInsertRowId;

      return new Response(JSON.stringify({ id: lastId, name, role }), {
        status: 201,
        headers,
      });
    }

    // 2. READ (GET /users or GET /users?id=X)
    if (pathname === "/users" && req.method === "GET") {
      if (id) {
        // Fetch a SINGLE user using .get()
        const user = db
          .prepare("SELECT id, name, role FROM users WHERE id = ?")
          .get(id) as User | undefined;

        if (!user) {
          return new Response(
            JSON.stringify({ error: "User record not found" }),
            { status: 404, headers },
          );
        }
        return new Response(JSON.stringify(user), { status: 200, headers });
      } else {
        // Fetch ALL users using .all()
        const users = db
          .prepare("SELECT id, name, role FROM users")
          .all() as User[];
        return new Response(JSON.stringify(users), { status: 200, headers });
      }
    }

    // 3. UPDATE (PUT /users?id=X)
    if (pathname === "/users" && req.method === "PUT") {
      if (!id) {
        return new Response(
          JSON.stringify({ error: "Missing user identifier" }),
          { status: 400, headers },
        );
      }
      const { name, role } = await req.json().catch(() => ({}));
      if (
        !name ||
        !role ||
        typeof name !== "string" ||
        typeof role !== "string"
      ) {
        return new Response(
          JSON.stringify({ error: "Validation Failed: Invalid fields" }),
          { status: 400, headers },
        );
      }

      db.prepare("UPDATE users SET name = ?, role = ? WHERE id = ?").run(
        name,
        role,
        id,
      );

      if (db.changes === 0) {
        return new Response(
          JSON.stringify({ error: "User record not found to update" }),
          { status: 404, headers },
        );
      }
      return new Response(JSON.stringify({ id: Number(id), name, role }), {
        status: 200,
        headers,
      });
    }

    // 4. DELETE (DELETE /users?id=X)
    if (pathname === "/users" && req.method === "DELETE") {
      if (!id) {
        return new Response(
          JSON.stringify({ error: "Missing user identifier" }),
          { status: 400, headers },
        );
      }

      db.prepare("DELETE FROM users WHERE id = ?").run(id);

      if (db.changes === 0) {
        return new Response(
          JSON.stringify({ error: "User record not found to delete" }),
          { status: 404, headers },
        );
      }
      return new Response(
        JSON.stringify({ success: true, message: `Deleted user ${id}` }),
        { status: 200, headers },
      );
    }

    return new Response(JSON.stringify({ error: "Endpoint not found" }), {
      status: 404,
      headers,
    });
  } catch (error: unknown) {
    // Check if the error is a standard Error object to safely read .message
    const errorMessage =
      error instanceof Error ? error.message : "An unknown error occurred";

    return new Response(
      JSON.stringify({ error: "Internal Error", details: errorMessage }),
      { status: 500, headers },
    );
  }
});
