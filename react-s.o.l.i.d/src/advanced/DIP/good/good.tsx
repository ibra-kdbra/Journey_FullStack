import endpoints from "./endpoints";
import { FeedbackForm } from "./feedbackForm";
import { FeedbackService } from "./services/feedbackService";

// Created once at module scope, not on every render.
const feedbackService = new FeedbackService(endpoints.FEEDBACK.v2);

//GOOD ✅
export function FeedbackGOOD() {
  return <FeedbackForm feedbackService={feedbackService} />;
}
