import express from "express";
import { createAuthRoutes, createUserRoutes, MainRoutes } from "./routes";
import { errorHandler } from "./middlewares";
import { UserRepository, OrderRepository } from "./repositories";
import type { IUserRepository, IOrderRepository } from "./repositories";

import "reflect-metadata";

export interface AppDependencies {
    users: IUserRepository;
    orders: IOrderRepository;
}

/** Builds the app around the given repositories (in-memory ones in tests). */
export function createApp({ users, orders }: AppDependencies) {
    const app = express();
    app.use(express.json());
    // public/ only holds fonts; generated exports are never written here.
    app.use(express.static('public'));

    app.use("/auth", createAuthRoutes(users));
    app.use("/users", createUserRoutes(users, orders));
    app.use("/", MainRoutes);
    // Must stay last so it receives errors from everything above.
    app.use(errorHandler);

    return app;
}

export default createApp({ users: new UserRepository(), orders: new OrderRepository() });
