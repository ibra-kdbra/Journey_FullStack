import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import InputBox from "@/components/InputBox";
import { useQuizConfig } from "@/store/useQuizConfig";

describe("InputBox", () => {
  beforeEach(() => useQuizConfig.getState().removeConfig());

  it("updates the number of questions in the store", () => {
    render(<InputBox />);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "25" } });
    expect(useQuizConfig.getState().config.numberOfQuestion).toBe(25);
  });

  it("falls back to 10 for an empty value", () => {
    render(<InputBox />);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "25" } });
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "" } });
    expect(useQuizConfig.getState().config.numberOfQuestion).toBe(10);
  });
});
