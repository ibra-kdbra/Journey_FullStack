import "reflect-metadata";
import { Request, Response } from "express";
import { container } from "tsyringe";

import { UserRepositoryInMemory } from "../../../../modules/accounts/repositories/in-memory/UserRepositoryInMemory";
import { AppError } from "../../../errors/AppError";
import { ensureAdmin } from "./ensureAdmin";

let users: UserRepositoryInMemory;

function requestFor(id: string) {
    return { user: { id } } as unknown as Request;
}

// The middleware must resolve the repository from the tsyringe container, so
// the in-memory registration below is what it sees; a `new UserRepository()`
// would reach for the (uninitialised) TypeORM DataSource instead.
describe("ensureAdmin", () => {
    beforeEach(() => {
        users = new UserRepositoryInMemory();
        container.registerInstance("UserRepository", users);
    });

    async function addUser(isAdmin: boolean) {
        await users.create({
            name: "A",
            password: "x",
            email: "a@test.com",
            driver_license: "1",
        });
        const [user] = users.users;
        user.id = "u1";
        user.isAdmin = isAdmin;
    }

    it("rejects a non-admin with 403", async () => {
        await addUser(false);
        const next = jest.fn();
        await expect(ensureAdmin(requestFor("u1"), {} as Response, next)).rejects.toMatchObject({
            statusCode: 403,
        });
        await expect(ensureAdmin(requestFor("u1"), {} as Response, next)).rejects.toBeInstanceOf(
            AppError,
        );
        expect(next).not.toHaveBeenCalled();
    });

    it("rejects a token whose user no longer exists with 401", async () => {
        const next = jest.fn();
        await expect(ensureAdmin(requestFor("gone"), {} as Response, next)).rejects.toMatchObject({
            statusCode: 401,
        });
        expect(next).not.toHaveBeenCalled();
    });

    it("calls next for an admin", async () => {
        await addUser(true);
        const next = jest.fn();
        await ensureAdmin(requestFor("u1"), {} as Response, next);
        expect(next).toHaveBeenCalled();
    });
});
