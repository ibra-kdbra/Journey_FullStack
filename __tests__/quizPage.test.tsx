import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, waitFor, fireEvent } from "@testing-library/react";
import type { ReactNode } from "react";
import Quiz from "@/app/@quiz/page";
import { useQuizConfig } from "@/store/useQuizConfig";
import { fetchQuestions, RateLimitError, NoResultsError } from "@/lib/api";
import { playSound } from "@/lib/sounds";
import { saveScore } from "@/lib/scoreHistory";
import type { Question } from "@/types";

vi.mock("@/lib/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api")>()),
  fetchQuestions: vi.fn(),
}));
vi.mock("@/lib/sounds", () => ({ playSound: vi.fn() }));
vi.mock("@/lib/scoreHistory", () => ({
  saveScore: vi.fn(),
  getBestScore: vi.fn(() => null),
}));
vi.mock("@/components/Confetti", () => ({ Confetti: () => null }));
// Skip animations: render children immediately so tests do not depend on exit transitions.
vi.mock("framer-motion", async () => {
  const React = await import("react");
  const motion = new Proxy(
    {},
    {
      get: (_t, tag: string) =>
        function MotionStub({ children, ...props }: { children?: ReactNode } & Record<string, unknown>) {
          const domProps = Object.fromEntries(
            Object.entries(props).filter(([k]) => !["initial", "animate", "exit", "transition"].includes(k))
          );
          return React.createElement(tag, domProps, children);
        },
    }
  );
  return { motion, AnimatePresence: ({ children }: { children: ReactNode }) => children };
});

const mockFetch = vi.mocked(fetchQuestions);
const mockPlaySound = vi.mocked(playSound);

const makeQuestions = (n: number): { response_code: number; results: Question[] } => ({
  response_code: 0,
  results: Array.from({ length: n }, (_, i) => ({
    category: "Science",
    type: "multiple" as const,
    difficulty: "easy" as const,
    question: `Question ${i + 1}?`,
    correct_answer: `right-${i + 1}`,
    incorrect_answers: [`wrong-${i + 1}a`, `wrong-${i + 1}b`, `wrong-${i + 1}c`],
  })),
});

const configure = (patch: Partial<ReturnType<typeof useQuizConfig.getState>["config"]> = {}) =>
  useQuizConfig.setState((s) => ({ config: { ...s.config, ...patch } }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  useQuizConfig.getState().removeConfig();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Quiz page: scoring and flow", () => {
  it("shows a loading state, then the first question", async () => {
    mockFetch.mockResolvedValue(makeQuestions(2));
    render(<Quiz />);
    expect(screen.getByText("Loading questions...")).toBeInTheDocument();
    expect(await screen.findByText("Question 1?")).toBeInTheDocument();
    expect(screen.getByText(/of 10/)).toBeInTheDocument();
  });

  it("requests questions using the store config", async () => {
    configure({ numberOfQuestion: 5, category: { id: 17, name: "Science" }, level: "hard", type: "boolean" });
    mockFetch.mockResolvedValue(makeQuestions(1));
    render(<Quiz />);
    await screen.findByText("Question 1?");
    expect(mockFetch).toHaveBeenCalledWith({ amount: 5, category: 17, difficulty: "hard", type: "boolean" });
  });

  it("increments the score for a correct answer and plays the correct sound", async () => {
    configure({ numberOfQuestion: 2 });
    mockFetch.mockResolvedValue(makeQuestions(2));
    render(<Quiz />);
    fireEvent.click(await screen.findByRole("button", { name: "right-1" }));
    expect(useQuizConfig.getState().config.score).toBe(1);
    expect(mockPlaySound).toHaveBeenCalledWith("correct");
  });

  it("does not increment the score for a wrong answer, and locks the answers", async () => {
    configure({ numberOfQuestion: 2 });
    mockFetch.mockResolvedValue(makeQuestions(2));
    render(<Quiz />);
    fireEvent.click(await screen.findByRole("button", { name: "wrong-1a" }));
    expect(useQuizConfig.getState().config.score).toBe(0);
    expect(mockPlaySound).toHaveBeenCalledWith("wrong");
    expect(screen.getByRole("button", { name: "right-1" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Next/ })).toBeEnabled();
  });

  it("keeps Next disabled until an answer is chosen", async () => {
    mockFetch.mockResolvedValue(makeQuestions(2));
    render(<Quiz />);
    await screen.findByText("Question 1?");
    expect(screen.getByRole("button", { name: /Next/ })).toBeDisabled();
  });

  it("walks through all questions, tallies the score and saves it on the results screen", async () => {
    configure({ numberOfQuestion: 2, category: { id: 17, name: "Science" }, level: "easy" });
    mockFetch.mockResolvedValue(makeQuestions(2));
    render(<Quiz />);

    fireEvent.click(await screen.findByRole("button", { name: "right-1" }));
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));

    expect(await screen.findByText("Question 2?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /See Results/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "wrong-2a" }));
    fireEvent.click(screen.getByRole("button", { name: /See Results/ }));

    expect(await screen.findByText("Quiz Completed!")).toBeInTheDocument();
    expect(screen.getByText("50% correct")).toBeInTheDocument();
    expect(useQuizConfig.getState().config.score).toBe(1);
    await waitFor(() =>
      expect(saveScore).toHaveBeenCalledWith({
        score: 1,
        total: 2,
        percentage: 50,
        category: "Science",
        difficulty: "easy",
        timedMode: false,
      })
    );
    expect(saveScore).toHaveBeenCalledTimes(1);
  });

  it("does not mutate the question objects returned by the API", async () => {
    const data = makeQuestions(1);
    mockFetch.mockResolvedValue(data);
    render(<Quiz />);
    await screen.findByText("Question 1?");
    expect(data.results[0].answers).toBeUndefined();
    expect(data.results[0].incorrect_answers).toHaveLength(3);
  });
});

describe("Quiz page: timed mode", () => {
  it("counts down, then reveals the answer without scoring when time runs out", async () => {
    vi.useFakeTimers();
    configure({ numberOfQuestion: 2, timedMode: true, timePerQuestion: 3 });
    mockFetch.mockResolvedValue(makeQuestions(2));
    render(<Quiz />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.getByText("3s")).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(screen.getByText("2s")).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByText(/Time.s up!/)).toBeInTheDocument();
    expect(mockPlaySound).toHaveBeenCalledWith("timeout");
    expect(useQuizConfig.getState().config.score).toBe(0);
    expect(screen.getByRole("button", { name: "right-1" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Next/ })).toBeEnabled();
  });

  it("stops the timer once the question is answered", async () => {
    vi.useFakeTimers();
    configure({ numberOfQuestion: 2, timedMode: true, timePerQuestion: 5 });
    mockFetch.mockResolvedValue(makeQuestions(2));
    render(<Quiz />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    fireEvent.click(screen.getByRole("button", { name: "right-1" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20000);
    });
    expect(screen.queryByText(/Time.s up!/)).not.toBeInTheDocument();
    expect(mockPlaySound).not.toHaveBeenCalledWith("timeout");
    expect(useQuizConfig.getState().config.score).toBe(1);
  });

  it("does not show a timer when timed mode is off", async () => {
    mockFetch.mockResolvedValue(makeQuestions(1));
    render(<Quiz />);
    await screen.findByText("Question 1?");
    expect(screen.queryByText(/^\d+s$/)).not.toBeInTheDocument();
  });
});

describe("Quiz page: error states", () => {
  it.each([
    [new RateLimitError(), /Too many requests/],
    [new NoResultsError(), /No questions available for this category/],
    [new Error("network down"), /Failed to load questions/],
  ])("shows a message for %s", async (err, message) => {
    mockFetch.mockRejectedValue(err);
    render(<Quiz />);
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it("shows a message when the API returns no results", async () => {
    mockFetch.mockResolvedValue({ response_code: 0, results: [] });
    render(<Quiz />);
    expect(await screen.findByText("No questions available for this selection.")).toBeInTheDocument();
  });

  it("retries when Try Again is clicked", async () => {
    mockFetch.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce(makeQuestions(1));
    render(<Quiz />);
    fireEvent.click(await screen.findByRole("button", { name: /Try Again/ }));
    expect(await screen.findByText("Question 1?")).toBeInTheDocument();
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });
});
