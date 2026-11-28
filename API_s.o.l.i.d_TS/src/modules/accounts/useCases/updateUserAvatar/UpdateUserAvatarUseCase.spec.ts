import { AppError } from "../../../../shared/errors/AppError";
import { deleteFile } from "../../../../utils/file";
import { UserRepositoryInMemory } from "../../repositories/in-memory/UserRepositoryInMemory";
import { UpdateUserAvatarUseCase } from "./UpdateUserAvatarUseCase";

jest.mock("../../../../utils/file");

let users: UserRepositoryInMemory;
let updateUserAvatarUseCase: UpdateUserAvatarUseCase;

async function createUser() {
    await users.create({
        name: "UserTest",
        password: "12345",
        email: "user@test.com",
        driver_license: "0123456",
    });
    return users.users[0];
}

describe("Update user avatar", () => {
    beforeEach(() => {
        users = new UserRepositoryInMemory();
        updateUserAvatarUseCase = new UpdateUserAvatarUseCase(users);
    });

    it("Should set the avatar of a user that has none, without deleting any file", async () => {
        const user = await createUser();
        await updateUserAvatarUseCase.execute({ userID: user.id, avatarFile: "new.png" });
        expect((await users.findById(user.id))?.avatar).toBe("new.png");
        expect(deleteFile).not.toHaveBeenCalled();
    });

    it("Should delete the previous avatar file when replacing it", async () => {
        const user = await createUser();
        user.avatar = "old.png";
        await updateUserAvatarUseCase.execute({ userID: user.id, avatarFile: "new.png" });
        expect(deleteFile).toHaveBeenCalledWith("./tmp/avatar/old.png");
        expect((await users.findById(user.id))?.avatar).toBe("new.png");
    });

    it("Should reject an unknown user with 404", async () => {
        await expect(
            updateUserAvatarUseCase.execute({ userID: "nope", avatarFile: "new.png" }),
        ).rejects.toMatchObject({ statusCode: 404 });
        await expect(
            updateUserAvatarUseCase.execute({ userID: "nope", avatarFile: "new.png" }),
        ).rejects.toBeInstanceOf(AppError);
    });
});
