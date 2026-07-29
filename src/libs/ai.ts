import { encode } from "@toon-format/toon";

type ChatCompletionFunctionTool = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, any>;
  };
};

export type Question = {
  id: string;
  type: "single" | "multi" | "text";
  text: string;
  options?: string[];
};

export type AnswerValue = string | string[] | number | number[];

/** A standard chat message as used by Orca AI. */
export type ChatMessage = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: any[];
  tool_call_id?: string;
};

const BASE_SYSTEM_PROMPT = `You are a helpful quiz generator and evaluator. Your role is to:
1. Generate quiz questions based on a learning domain
2. Evaluate the user's answers based on domain knowledge

When generating questions, use the present_quiz tool to present them in a structured format. Use Markdown in both the question text and option labels to enhance readability. Do NOT include the answer options in the question text. The options should ONLY be specified in the \`options\` array of the tool call. Do NOT include any numbering or ordinal prefixes (like "1.", "2.", "A.", "B.", "a)", "b)") in the option labels.
When evaluating, provide a thorough assessment of each answer, explaining what was correct and what could be improved. Use Katex syntax for math expressions.`;

export function buildQuizSystemPrompt(
  domainDescription: string,
  locale?: string,
): string {
  const langInstruction = locale
    ? `\nAlways respond in the language corresponding to locale "${locale}".`
    : "";
  return `${BASE_SYSTEM_PROMPT}${langInstruction}

Learning Domain:
${domainDescription}`;
}

export function buildQuizUserMessage(questionCount: number = 10): string {
  return `Generate a quiz with ${questionCount} questions for the above learning domain. Assign each question a unique short id.`;
}

/**
 * Build the initial conversation prefix (system + user) for quiz generation.
 * These exact messages will be reused when appending the evaluation request,
 * guaranteeing 100% cache hit on the prefix.
 */
export function buildQuizConversation(
  systemPrompt: string,
  userMessage: string,
): ChatMessage[] {
  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: userMessage },
  ];
}

/**
 * Build the tool result message after a present_quiz call.
 * Returns a simple "OK" on success, or an error description on failure.
 */
export function buildToolResultMessage(
  toolCallId: string,
  error?: string,
): ChatMessage {
  return {
    role: "tool",
    tool_call_id: toolCallId,
    content: error ? `Error: ${error}` : "OK",
  };
}

/**
 * Build the evaluation user message — only the answers (keyed by question id),
 * without repeating the questions. The AI already knows them from the conversation context.
 */
export function buildReviewEvaluationConversation(
  systemPrompt: string,
  questions: Question[],
  answers: Record<string, AnswerValue>,
  locale?: string,
): ChatMessage[] {
  const yourAnswerMarker = locale === "zh-CN" ? "← 你的回答" : "← Your answer";

  const evaluationPrompt = `Here are the quiz questions and my answers for evaluation:

${encode(
  questions.map((q) => ({
    id: q.id,
    type: q.type,
    text: q.text,
    options: q.options,
    ...(answers[q.id] !== undefined ? { userAnswer: answers[q.id] } : {}),
  })),
)}

Note: For single-choice and multiple-choice questions, the answer value is the 0-based index of the selected option (or an array of indices for multi-select) within the options array. For text questions, the answer is the user's free-text input.

Please evaluate each answer. For each question, present the evaluation in the following format:

"""
{Question text}
{Options}

{Explanation}

{Learning Tip}
"""

## Options
- Prefix each incorrect option with ❌ and each correct option with ✅.
- Append \` ${yourAnswerMarker}\` to the user's selected option(s).
- If the user selected a correct option, it should have both ✅ and the marker.
- If the user selected an incorrect option, it should have both ❌ and the marker.

## Explanation
Provide a detailed explanation of the correct answer with reference to the domain knowledge.

## Learning Tip
Give a practical tip or additional context to help the user remember the concept.

Format the entire evaluation as Markdown with clear sections for each question.

After evaluating all questions, provide a **Total Score** (e.g., "You got X out of Y correct") along with a short encouraging message to motivate the user.`;

  return [
    { role: "system", content: systemPrompt },
    { role: "user", content: evaluationPrompt },
  ];
}

export function buildEvaluationUserMessage(
  answers: Record<string, AnswerValue>,
  locale?: string,
): string {
  const yourAnswerMarker = locale === "zh-CN" ? "← 你的回答" : "← Your answer";

  return `Here are my answers to the quiz (keyed by question id):

${encode(answers)}

Note: For single-choice and multiple-choice questions, the answer value is the 0-based index of the selected option (or an array of indices for multi-select) within the options array. For text questions, the answer is the user's free-text input.

Please evaluate each answer. For each question, present the evaluation in the following format:

"""
{Question text}
{Options}

{Explanation}

{Learning Tip}
"""

## Options
- Prefix each incorrect option with ❌ and each correct option with ✅.
- Append \` ${yourAnswerMarker}\` to the user's selected option(s).
- If the user selected a correct option, it should have both ✅ and the marker.
- If the user selected an incorrect option, it should have both ❌ and the marker.
- Use the exact original text of each option — do not paraphrase or reword.

## Explanation
Provide a detailed explanation of the correct answer with reference to the domain knowledge.

## Learning Tip
Give a practical tip or additional context to help the user remember the concept.

Format the entire evaluation as Markdown with clear sections for each question.

After evaluating all questions, provide a **Total Score** (e.g., "You got X out of Y correct") along with a short encouraging message to motivate the user.`;
}

export const PRESENT_QUIZ_TOOL: ChatCompletionFunctionTool = {
  type: "function",
  function: {
    name: "present_quiz",
    description: "Present quiz questions with answer options to the user. For 'single' and 'multi' type questions, you MUST provide the 'options' array. For 'text' type questions, options are not needed.",
    parameters: {
      type: "object",
      properties: {
        questions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: {
                type: "string",
                description: "Unique question identifier",
              },
              type: {
                type: "string",
                enum: ["single", "multi", "text"],
              },
              text: {
                type: "string",
                description: "Question text in Markdown",
              },
              options: {
                type: "array",
                description: "Option labels in Markdown. Required when type is 'single' or 'multi'; omit for type 'text'.",
                items: {
                  type: "string",
                  description: "Option label in Markdown",
                },
              },
            },
            required: ["id", "type", "text"],
          },
        },
      },
      required: ["questions"],
    },
  },
};

/**
 * Extract questions from AI response and assign IDs if missing.
 */
export function extractQuestionsFromResponse(
  response: any,
): { questions: Question[]; toolCallId: string; error?: string } | null {
  const choice = response.choices?.[0];
  if (!choice?.message?.tool_calls?.length) {
    return null;
  }
  const toolCall = choice.message.tool_calls[0];
  if (toolCall.function.name !== "present_quiz") {
    return null;
  }
  try {
    const args = JSON.parse(toolCall.function.arguments);
    if (!args.questions || !Array.isArray(args.questions)) {
      return null;
    }
    const rawQuestions = args.questions as any[];
    // Validate each question has required fields
    for (let i = 0; i < rawQuestions.length; i++) {
      const q = rawQuestions[i];
      if (!q.type || !q.text) {
        return {
          questions: [],
          toolCallId: toolCall.id,
          error: `Question ${i} is missing required fields (type, text).`,
        };
      }
      if (q.type !== "text" && !Array.isArray(q.options)) {
        return {
          questions: [],
          toolCallId: toolCall.id,
          error: `Question ${i} is missing options.`,
        };
      }
    }
    const questions: Question[] = rawQuestions.map((q: any, i: number) => ({
      id: q.id ?? `q${i}`,
      type: q.type,
      text: q.text,
      ...(Array.isArray(q.options) ? { options: q.options } : {}),
    }));
    return { questions, toolCallId: toolCall.id };
  } catch (e: any) {
    return {
      questions: [],
      toolCallId: toolCall.id,
      error: `Failed to parse present_quiz arguments: ${e.message}`,
    };
  }
}
