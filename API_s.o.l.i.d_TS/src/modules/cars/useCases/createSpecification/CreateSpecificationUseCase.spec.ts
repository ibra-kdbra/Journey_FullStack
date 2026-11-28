import { AppError } from "../../../../shared/errors/AppError";
import { SpecificationsRepositoryInMemory } from "../../repositories/in-memory/SpecificationRepositoryInMemory";
import { CreateSpecificationUseCase } from "./CreateSpecificationUseCase";

let specifications: SpecificationsRepositoryInMemory;
let createSpecificationUseCase: CreateSpecificationUseCase;

describe("Create Specification", () => {
    beforeEach(() => {
        specifications = new SpecificationsRepositoryInMemory();
        createSpecificationUseCase = new CreateSpecificationUseCase(specifications);
    });

    it("Should be able to create a new specification", async () => {
        await createSpecificationUseCase.execute({ name: "ABS", description: "Anti-lock brakes" });
        expect(await specifications.findByName("ABS")).toMatchObject({
            name: "ABS",
            description: "Anti-lock brakes",
        });
    });

    it("Should not be able to create two specifications with the same name", async () => {
        await createSpecificationUseCase.execute({ name: "ABS", description: "Anti-lock brakes" });
        await expect(
            createSpecificationUseCase.execute({ name: "ABS", description: "Other" }),
        ).rejects.toBeInstanceOf(AppError);
        expect(specifications.specifications).toHaveLength(1);
    });
});
