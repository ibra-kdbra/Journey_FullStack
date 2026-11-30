export type Example = {
	id: number;
	inputText: string;
	outputText: string;
	explanation?: string;
	img?: string;
};

// local problem data
export type Problem = {
	id: string;
	title: string;
	problemStatement: string;
	examples: Example[];
	constraints: string;
	order: number;
	starterCode: string;
	handlerFunction: (fn: any) => boolean;
	starterFunctionName: string;
};

// Serialisable subset of Problem that is passed to pages/components as props.
// The handler function stays in the problems map (it is only used by the submission worker).
export type ProblemData = Omit<Problem, "handlerFunction">;

export type DBProblem = {
	id: string;
	title: string;
	category: string;
	difficulty: string;
	likes: number;
	dislikes: number;
	order: number;
	videoId?: string;
	link?: string;
};
