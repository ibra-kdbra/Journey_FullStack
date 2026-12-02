import { AUTH_API_URL } from "../../config";
import axios from "axios";
import { Form } from "./form";

export function ConnectedForm() {
  const handleSubmit = async (email: string, password: string) => {
    await axios.post(`${AUTH_API_URL}/login`, {
      email,
      password,
    });
  };
  return <Form onSubmit={handleSubmit} />;
}
