import { PROFILE_API_URL } from "../../../config";
import axios from "axios";

export async function updateUserProfile(data) {
  try {
    const response = await axios.post(
      `${PROFILE_API_URL}/user/update`,
      data
    );

    return response.data;
  } catch (err) {
    throw new Error(
      "Error occurred when trying to save your profile changes!",
      { cause: err }
    );
  }
}
