import express from "express";
import { createAuthRoutes, createUserRoutes, createMainRoutes } from "./routes";
import { errorHandler } from "./middlewares";
import { UserRepository, OrderRepository } from "./repositories";
import type { HomeDependencies } from "./controllers/HomeController";
import type { IUserRepository, IOrderRepository } from "./repositories";

import "reflect-metadata";

export interface AppDependencies {
    users: IUserRepository;
    orders: IOrderRepository;
    /** Payment/notification/transfer implementations; real ones by default. */
    home?: HomeDependencies;
}

/** Builds the app around the given repositories (in-memory ones in tests). */
export function createApp({ users, orders, home }: AppDependencies) {
    const app = express();
    app.use(express.json());
    // public/ only holds fonts; generated exports are never written here.
    app.use(express.static('public'));

    app.use("/auth", createAuthRoutes(users));
    app.use("/users", createUserRoutes(users, orders));
    app.use("/", createMainRoutes(home));
    // Must stay last so it receives errors from everything above.
    app.use(errorHandler);

    return app;
}

export default createApp({ users: new UserRepository(), orders: new OrderRepository() });
