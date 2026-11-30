import "reflect-metadata";
import { randomUUID } from "node:crypto";

import { AppDataSource } from "../../../../../shared/infra/typeorm";
import { Category } from "../entities/Category";
import { CarsRepository } from "./CarsRepository";

/**
 * Integration test: findAvaliable builds its WHERE clause from the "c" alias,
 * so every filter must resolve against the cars table.
 */
describe("CarsRepository.findAvaliable (integration)", () => {
    const brand = `brand-${randomUUID()}`;
    let cars: CarsRepository;
    let categoryId: string;
    let carName: string;

    beforeAll(async () => {
        await AppDataSource.initialize();
        await AppDataSource.runMigrations();

        const categories = AppDataSource.getRepository(Category);
        const category = await categories.save(
            categories.create({ name: `cars-spec-${randomUUID()}`, description: "cars spec" }),
        );
        categoryId = category.id as string;

        cars = new CarsRepository();
        carName = `car-${randomUUID()}`;
        for (const name of [carName, `other-${randomUUID()}`]) {
            await cars.create({
                name,
                description: "d",
                daily_Rate: 100,
                license_plate: randomUUID().slice(0, 7),
                fine_amount: 10,
                brand,
                categoryId,
            });
        }
    });

    afterAll(async () => {
        await AppDataSource.query(`DELETE FROM cars WHERE brand = $1`, [brand]);
        await AppDataSource.query(`DELETE FROM categories WHERE id = $1`, [categoryId]);
        await AppDataSource.destroy();
    });

    it("filters by brand, category and name", async () => {
        expect(await cars.findAvaliable(brand)).toHaveLength(2);
        expect(await cars.findAvaliable(undefined, categoryId)).toHaveLength(2);
        const byName = await cars.findAvaliable(brand, categoryId, carName);
        expect(byName.map((c) => c.name)).toEqual([carName]);
    });

    it("leaves out cars that are not available", async () => {
        await AppDataSource.query(`UPDATE cars SET available = false WHERE name = $1`, [carName]);
        const found = await cars.findAvaliable(brand);
        expect(found.map((c) => c.name)).not.toContain(carName);
        expect(found).toHaveLength(1);
    });
});
