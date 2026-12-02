import { FEEDBACK_API_URL } from "../../../config";

export default {
  FEEDBACK: {
    v1: {
      SUBMIT: `${FEEDBACK_API_URL}/v1/submit`,
    },
    v2: {
      SUBMIT: `${FEEDBACK_API_URL}/v2/submit`,
    },
  },
};
