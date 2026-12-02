import { describe, expect, it, vi } from "vitest";
import { problems } from "..";

// The handlers log and rethrow on failure; keep the test output clean.
vi.spyOn(console, "log").mockImplementation(() => {});
vi.spyOn(console, "error").mockImplementation(() => {});

/** Compile user code the same way src/workers/runSubmission.worker.ts does. */
const compile = (code: string) => new Function(`return ${code}`)();

type Case = {
	id: string;
	correct: string;
	wrong: string;
};

const cases: Case[] = [
	{
		id: "two-sum",
		correct: `function twoSum(nums, target) {
			const seen = new Map();
			for (let i = 0; i < nums.length; i++) {
				const j = seen.get(target - nums[i]);
				if (j !== undefined) return [j, i];
				seen.set(nums[i], i);
			}
			return [];
		}`,
		wrong: `function twoSum(nums, target) { return [0, 0]; }`,
	},
	{
		id: "reverse-linked-list",
		correct: `function reverseLinkedList(head) {
			let prev = null;
			let cur = head;
			while (cur) {
				const next = cur.next;
				cur.next = prev;
				prev = cur;
				cur = next;
			}
			return prev;
		}`,
		wrong: `function reverseLinkedList(head) { return head; }`,
	},
	{
		id: "jump-game",
		correct: `function canJump(nums) {
			let reach = 0;
			for (let i = 0; i < nums.length; i++) {
				if (i > reach) return false;
				reach = Math.max(reach, i + nums[i]);
			}
			return true;
		}`,
		wrong: `function canJump(nums) { return true; }`,
	},
	{
		id: "search-a-2d-matrix",
		correct: `function searchMatrix(matrix, target) {
			return matrix.some((row) => row.includes(target));
		}`,
		wrong: `function searchMatrix(matrix, target) { return true; }`,
	},
	{
		id: "valid-parentheses",
		correct: `function validParentheses(s) {
			const pairs = { ")": "(", "]": "[", "}": "{" };
			const stack = [];
			for (const ch of s) {
				if (ch in pairs) {
					if (stack.pop() !== pairs[ch]) return false;
				} else stack.push(ch);
			}
			return stack.length === 0;
		}`,
		wrong: `function validParentheses(s) { return s.length % 2 === 0; }`,
	},
];

describe("problems registry", () => {
	it("has a test case for every registered problem", () => {
		expect(Object.keys(problems).sort()).toEqual(cases.map((c) => c.id).sort());
	});

	it("keys match problem ids and every problem has a handler and matching starter code", () => {
		for (const [key, problem] of Object.entries(problems)) {
			expect(problem.id).toBe(key);
			expect(typeof problem.handlerFunction).toBe("function");
			expect(problem.starterCode).toContain(problem.starterFunctionName);
		}
	});
});

describe.each(cases)("$id handler", ({ id, correct, wrong }) => {
	const { handlerFunction } = problems[id];

	it("accepts a reference solution", () => {
		expect(handlerFunction(compile(correct))).toBe(true);
	});

	it("rejects an incorrect solution", () => {
		expect(() => handlerFunction(compile(wrong))).toThrow();
	});

	it("rejects the unmodified starter code", () => {
		expect(() => handlerFunction(compile(problems[id].starterCode))).toThrow();
	});

	it("propagates errors thrown by user code", () => {
		expect(() =>
			handlerFunction(() => {
				throw new Error("boom");
			})
		).toThrow(/boom/);
	});
});
