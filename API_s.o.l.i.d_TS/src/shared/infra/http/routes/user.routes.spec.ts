import "reflect-metadata";
import { sign } from "jsonwebtoken";
import request from "supertest";
import { container } from "tsyringe";

import { UserRepositoryInMemory } from "../../../../modules/accounts/repositories/in-memory/UserRepositoryInMemory";
import { app } from "../app";

const SECRET = process.env.JWT_SECRET as string;

let users: UserRepositoryInMemory;

describe("PATCH /user/avatar authentication", () => {
    beforeEach(() => {
        users = new UserRepositoryInMemory();
        container.registerInstance("UserRepository", users);
    });

    it("returns 401 without a token", async () => {
        const res = await request(app).patch("/user/avatar");
        expect(res.status).toBe(401);
    });

    it("returns 401 for a valid token whose user was deleted", async () => {
        const token = sign({}, SECRET, { subject: "deleted-user-id" });
        const res = await request(app)
            .patch("/user/avatar")
            .set("Authorization", `Bearer ${token}`);
        expect(res.status).toBe(401);
    });

    it("lets a valid token through to the handler (400 for the missing file)", async () => {
        await users.create({
            name: "UserTest",
            password: "12345",
            email: "user@test.com",
            driver_license: "0123456",
        });
        const token = sign({}, SECRET, { subject: users.users[0].id });
        const res = await request(app)
            .patch("/user/avatar")
            .set("Authorization", `Bearer ${token}`);
        expect(res.status).toBe(400);
        expect(res.body.message).toBe("Avatar file is required");
    });
});
