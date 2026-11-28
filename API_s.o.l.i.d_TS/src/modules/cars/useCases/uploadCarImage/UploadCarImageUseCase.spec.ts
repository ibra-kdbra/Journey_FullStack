import { CarImage } from "../../infra/typeorm/entities/CarImage";
import { ICarsImageRepository } from "../../repositories/ICarsImageRepository";
import { UploadCarImageUseCase } from "./UploadCarImageUseCase";

class CarsImageRepositoryInMemory implements ICarsImageRepository {
    images: { carId: string; imageName: string }[] = [];

    async create(carId: string, imageName: string): Promise<CarImage> {
        this.images.push({ carId, imageName });
        return Object.assign(new CarImage(), { car_id: carId, image_name: imageName });
    }
}

describe("Upload car image", () => {
    it("Should store one image row per uploaded file", async () => {
        const repository = new CarsImageRepositoryInMemory();
        const useCase = new UploadCarImageUseCase(repository);

        await useCase.execute({ cardId: "car-1", imagesName: ["a.png", "b.png"] });

        expect(repository.images).toEqual([
            { carId: "car-1", imageName: "a.png" },
            { carId: "car-1", imageName: "b.png" },
        ]);
    });

    it("Should store nothing when no file was uploaded", async () => {
        const repository = new CarsImageRepositoryInMemory();
        await new UploadCarImageUseCase(repository).execute({ cardId: "car-1", imagesName: [] });
        expect(repository.images).toHaveLength(0);
    });

    it("Should propagate repository errors", async () => {
        const repository = new CarsImageRepositoryInMemory();
        jest.spyOn(repository, "create").mockRejectedValueOnce(new Error("db down"));
        await expect(
            new UploadCarImageUseCase(repository).execute({
                cardId: "car-1",
                imagesName: ["a.png"],
            }),
        ).rejects.toThrow("db down");
    });
});
