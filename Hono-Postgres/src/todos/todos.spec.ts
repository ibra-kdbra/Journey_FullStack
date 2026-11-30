/** @notice library imports */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { execSync } from "child_process";
import { testClient } from "hono/testing";
import { StatusCodes } from "http-status-codes";
/// Local imports
import { todos } from "@/schemas";
import { todoRouter } from "./todoRouter";
import { ApplicationRoutes } from "@/constants/routes";
import { database, postgresClient } from "@/config/database";
import { assertTestDatabase } from "@/test/assertTestDatabase";

/// Route - /todos
const app = testClient(todoRouter);

describe(ApplicationRoutes.TODOS, () => {
  /// Database connection
  beforeAll(async () => {
    assertTestDatabase();
    execSync("NODE_ENV=test bun run db:migrate");
  });
  beforeEach(async () => {
    await database.delete(todos);
  });

  afterAll(async () => {
    await postgresClient.end();
  });

  /// Current test data
  const todoData = {
    description: "My first todo",
  };

  describe("[POST] /todos", () => {
    it("Should return status 201 after creation.", async () => {
      const response = await app.index.$post({
        json: todoData,
      });

      expect(response.status).toBe(StatusCodes.CREATED);
    });

    it("Should return json response.", async () => {
      const response = await app.index.$post({
        json: todoData,
      });

      expect(response.headers.get("content-type")).toStrictEqual(
        expect.stringContaining("json"),
      );
    });

    it("Should persist the user in the database.", async () => {
      await app.index.$post({
        json: todoData,
      });

      const todos = await database.query.todos.findMany();

      expect(todos).toHaveLength(1);
      expect(todos[0].isCompleted).toBeFalsy();
      expect(todos[0].description).toBe(todoData.description);
    });

    it("Should contain 'success' & 'data.id' in json response.", async () => {
      const response = await app.index.$post({
        json: todoData,
      });

      const json = await response.json();
      expect(json).toHaveProperty("success");
      expect(json.success).toBeTruthy();
      expect(json).toHaveProperty("data.id");
    });

    it("Should return 400 and ErrorResponse for missing or empty description.", async () => {
      for (const json of [
        {},
        { description: "" },
        { description: "   " },
        { description: 5 },
      ]) {
        const response = await app.index.$post({ json: json as never });
        expect(response.status).toBe(StatusCodes.BAD_REQUEST);
        const body = (await response.json()) as unknown as Record<
          "success" | "code",
          unknown
        >;
        expect(body.success).toBe(false);
        expect(body.code).toBe("VALIDATION_ERROR");
      }
      expect(await database.query.todos.findMany()).toHaveLength(0);
    });

    it("Should return 400 for invalid JSON.", async () => {
      const response = await todoRouter.request("/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{not json",
      });
      expect(response.status).toBe(StatusCodes.BAD_REQUEST);
      const body = (await response.json()) as Record<"success" | "code", unknown>;
      expect(body.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("[GET] /todos", () => {
    it("Should return an empty list when there are no todos.", async () => {
      const response = await app.index.$get();
      expect(response.status).toBe(StatusCodes.OK);
      expect(await response.json()).toEqual({ success: true, data: [] });
    });

    it("Should return stored todos as JSON.", async () => {
      await database.insert(todos).values([
        { description: "first" },
        { description: "second", isCompleted: true },
      ]);
      const response = await app.index.$get();
      expect(response.headers.get("content-type")).toContain("json");
      const body = (await response.json()) as unknown as {
        data: { description: string; isCompleted: boolean }[];
      };
      expect(body.data.map((t) => t.description)).toEqual(["first", "second"]);
      expect(body.data[1].isCompleted).toBe(true);
    });
  });

  describe("[GET] /todos/:id", () => {
    it("Should return the todo when it exists.", async () => {
      const [{ id }] = await database
        .insert(todos)
        .values({ description: "find me" })
        .returning({ id: todos.id });
      const response = await todoRouter.request(`/${id}`);
      expect(response.status).toBe(StatusCodes.OK);
      const body = (await response.json()) as {
        success: boolean;
        data: { id: number; description: string };
      };
      expect(body.success).toBe(true);
      expect(body.data).toMatchObject({ id, description: "find me" });
    });

    it("Should return 404 when the todo does not exist.", async () => {
      const response = await todoRouter.request("/999999");
      expect(response.status).toBe(StatusCodes.NOT_FOUND);
      expect(((await response.json()) as { code: string }).code).toBe(
        "NOT_FOUND",
      );
    });

    it("Should return 400 for a non-numeric or out-of-range id.", async () => {
      for (const id of ["abc", "-1", "1.5", "99999999999999999999"]) {
        const response = await todoRouter.request(`/${id}`);
        expect(response.status).toBe(StatusCodes.BAD_REQUEST);
      }
    });
  });

  describe("assertTestDatabase", () => {
    it("Should accept *_test and reject other databases.", () => {
      expect(() =>
        assertTestDatabase("postgresql://u:p@localhost:5432/hono_test"),
      ).not.toThrow();
      expect(() =>
        assertTestDatabase("postgresql://u:p@localhost:5432/postgres"),
      ).toThrow(/_test/);
      expect(() => assertTestDatabase("")).toThrow();
    });
  });

  describe("onErrorHandler", () => {
    it("Should not leak the raw error message in a 500 body.", async () => {
      const { Hono } = await import("hono");
      const { onErrorHandler } = await import("@/middlewares/onErrorHandler");
      const failing = new Hono().onError(onErrorHandler).get("/", () => {
        throw new Error("secret internal detail");
      });
      const response = await failing.request("/");
      expect(response.status).toBe(StatusCodes.INTERNAL_SERVER_ERROR);
      expect(await response.text()).not.toContain("secret internal detail");
    });
  });
});
