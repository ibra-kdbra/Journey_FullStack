/** @notice library imports */
/// Local imports
import { eq } from "drizzle-orm";
import { todos } from "@/schemas";
import { database } from "@/config/database";

type ICreateParams = {
  description: string;
};

export class TodoServices {
  async create(params: ICreateParams) {
    const result = await database.insert(todos).values(params).returning({
      id: todos.id,
    });
    return result.at(0)!;
  }

  async findAll() {
    return database.select().from(todos).orderBy(todos.id);
  }

  async findById(id: number) {
    const result = await database.select().from(todos).where(eq(todos.id, id));
    return result.at(0) ?? null;
  }
}
