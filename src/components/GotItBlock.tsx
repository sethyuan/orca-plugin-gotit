import Prism from "prismjs";
import { clone, debounce } from "rambdax";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cls } from "reactutils";
import { useSnapshot } from "valtio";
import type { AnswerValue, ChatMessage, Question } from "../libs/ai";
import {
  buildEvaluationUserMessage,
  buildQuizConversation,
  buildQuizSystemPrompt,
  buildQuizUserMessage,
  buildReviewEvaluationConversation,
  buildToolResultMessage,
  extractQuestionsFromResponse,
  PRESENT_QUIZ_TOOL,
} from "../libs/ai";
import { t } from "../libs/l10n";
import { getRandomQuestions, saveQuestions } from "../libs/questions";

// ---- Common language components for syntax highlighting ----
// Dependencies (required by other languages)
import "prismjs/components/prism-c";
import "prismjs/components/prism-java";
import "prismjs/components/prism-markup-templating";

// Languages with no external deps (or deps already in core)
import "prismjs/components/prism-bash";
import "prismjs/components/prism-json";
import "prismjs/components/prism-python";
import "prismjs/components/prism-rust";
import "prismjs/components/prism-sql";
import "prismjs/components/prism-swift";
import "prismjs/components/prism-yaml";

// Languages that depend on the above
import "prismjs/components/prism-cpp";
import "prismjs/components/prism-dart";
import "prismjs/components/prism-go";
import "prismjs/components/prism-javascript";
import "prismjs/components/prism-jsx";
import "prismjs/components/prism-kotlin";
import "prismjs/components/prism-php";
import "prismjs/components/prism-ruby";
import "prismjs/components/prism-scala";
import "prismjs/components/prism-tsx";
import "prismjs/components/prism-typescript";

import EvaluationView from "./EvaluationView";
import LoadingOverlay from "./LoadingOverlay";
import QuizSetup from "./QuizSetup";
import QuizView from "./QuizView";

const { BlockShell, BlockChildren, Button, BlockCaption } = orca.components;
const { ZContext, BlockEditorContext } = orca.contexts;

type GotItRepr = {
  type: "gotit";
  cap?: string;
  domain?: string;
  scope?: "random" | "review";
  phase?: "setup" | "quiz" | "evaluation";
  questions?: Question[];
  answers?: Record<string, AnswerValue>;
  evaluation?: string;
  /** Serialized conversation prefix up to the tool result message.
   *  This is reused verbatim when appending the evaluation request,
   *  guaranteeing 100% cache hit on the prefix. */
  conversation?: ChatMessage[];
};

type Props = {
  panelId: string;
  blockId: number;
  rndId: string;
  blockLevel: number;
  indentLevel: number;
  mirrorId?: number;
  initiallyCollapsed?: boolean;
  renderingMode?: "normal" | "simple" | "simple-children";
} & GotItRepr;

const ZINDEX = 50;
const MAX_RETRIES = 5;

export default function GotItBlock({
  panelId,
  blockId,
  rndId,
  blockLevel,
  indentLevel,
  mirrorId,
  initiallyCollapsed,
  renderingMode,
  cap,
  domain: initialDomain,
  scope: initialScope,
  phase: initialPhase,
  questions: initialQuestions,
  answers: initialAnswers,
  evaluation: initialEvaluation,
  conversation: initialConversation,
}: Props) {
  const { editor } = useContext(BlockEditorContext);
  const { blocks } = useSnapshot(orca.state);
  const block = blocks[mirrorId ?? blockId];
  const [domain, setDomain] = useState(initialDomain || "");
  const [scope, setScope] = useState<"random" | "review">(
    initialScope || "random",
  );
  const [phase, setPhase] = useState<"setup" | "quiz" | "evaluation">(
    initialPhase || "setup",
  );
  const [questions, setQuestions] = useState<Question[]>(() =>
    initialQuestions ? clone(initialQuestions) : [],
  );
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(() =>
    initialAnswers ? clone(initialAnswers) : {},
  );
  const [evaluation, setEvaluation] = useState(initialEvaluation || "");
  const [conversation, setConversation] = useState<ChatMessage[]>(() =>
    initialConversation ? clone(initialConversation) : [],
  );
  const [loading, setLoading] = useState(false);
  const [maximized, setMaximized] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Scroll to container when evaluation phase starts (after submit)
  useEffect(() => {
    if (phase === "evaluation" && containerRef.current) {
      containerRef.current.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [phase]);

  // Apply Prism syntax highlighting to all code blocks under .gotit-container
  useEffect(() => {
    if (containerRef.current) {
      Prism.highlightAllUnder(containerRef.current);
    }
  }, [evaluation, phase, questions, maximized]);

  async function saveRepr(partial: Partial<GotItRepr>) {
    const repr = block?.properties.find((p) => p.name === "_repr")?.value;
    if (repr == null) return;

    try {
      const currentRepr: GotItRepr = {
        ...clone(repr),
        ...partial,
      };
      await orca.commands.invokeEditorCommand(
        "core.editor.setProperties",
        null,
        [blockId],
        [{ name: "_repr", type: 0, value: currentRepr }],
      );
    } catch (e) {
      // silently fail
    }
  }

  const saveReprRef = useRef(saveRepr);
  saveReprRef.current = saveRepr;

  const debouncedSaveAnswers = useMemo(
    () =>
      debounce((newAnswers: Record<string, AnswerValue>) => {
        saveReprRef.current({ answers: newAnswers });
      }, 500),
    [],
  );

  async function handleStart() {
    if (!domain) {
      orca.notify("warn", t("Learning domain is not specified."));
      return;
    }

    setLoading(true);
    try {
      const questionCount =
        orca.state.plugins["gotit"]?.settings?.questionCount ?? 10;

      if (scope === "review") {
        // ---- REVIEW MODE: sample from stored questions ----
        const sampled = await getRandomQuestions(domain, questionCount);
        if (sampled.length === 0) {
          orca.notify("error", t("No past questions found for review"));
          setLoading(false);
          return;
        }
        setQuestions(sampled);
        setAnswers({});
        setPhase("quiz");
        saveRepr({
          domain,
          scope,
          phase: "quiz",
          questions: sampled,
        });
        setLoading(false);
        return;
      }

      // ---- RANDOM MODE: AI generation ----
      const systemPrompt = buildQuizSystemPrompt(domain, orca.state.locale);
      const userMessage = buildQuizUserMessage(questionCount);

      // Build the exact conversation prefix that will be reused for evaluation
      const conversationPrefix = buildQuizConversation(
        systemPrompt,
        userMessage,
      );

      const response = await orca.ai.sendMessage(conversationPrefix as any, {
        extraTools: [PRESENT_QUIZ_TOOL],
      });

      const extracted = extractQuestionsFromResponse(response);
      if (!extracted) {
        orca.notify("error", t("Question generation failed, please try again"));
        setLoading(false);
        return;
      }

      if (extracted.error) {
        // Invalid tool arguments — retry in a loop, sending error back each time
        // Start with conversation prefix + the assistant's tool_call message
        let currentMessages: any[] = [
          ...(conversationPrefix as any),
          response.choices[0].message,
        ];
        let success = false;
        let lastAssistantMsg: any;
        let lastQuestions: Question[] = [];
        let lastToolCallId = extracted.toolCallId;
        let lastError = extracted.error;

        for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
          const errorMsg = buildToolResultMessage(lastToolCallId, lastError);
          currentMessages = [...currentMessages, errorMsg];

          // eslint-disable-next-line no-await-in-loop
          const retryResponse = await orca.ai.sendMessage(currentMessages, {
            extraTools: [PRESENT_QUIZ_TOOL],
          });

          const retryExtracted = extractQuestionsFromResponse(retryResponse);
          if (
            retryExtracted &&
            !retryExtracted.error &&
            retryExtracted.questions.length > 0
          ) {
            success = true;
            lastAssistantMsg = retryResponse.choices[0].message;
            lastQuestions = retryExtracted.questions;
            lastToolCallId = retryExtracted.toolCallId;
            break;
          }

          if (!retryExtracted) {
            // AI didn't call present_quiz at all — stop
            break;
          }

          // Add the assistant's message so the tool_call is part of history
          currentMessages = [
            ...currentMessages,
            retryResponse.choices[0].message,
          ];
          lastToolCallId = retryExtracted.toolCallId;
          lastError = retryExtracted.error || "Invalid question format";
        }

        if (!success) {
          orca.notify(
            "error",
            t("Question generation failed, please try again"),
          );
          setLoading(false);
          return;
        }

        const toolResult = buildToolResultMessage(lastToolCallId);
        const fullConversation: ChatMessage[] = [
          ...(conversationPrefix as any),
          lastAssistantMsg,
          toolResult,
        ];
        setConversation(fullConversation);
        setQuestions(lastQuestions);
        setAnswers({});
        setPhase("quiz");
        saveRepr({
          domain,
          scope,
          phase: "quiz",
          questions: lastQuestions,
          conversation: fullConversation,
        });

        if (scope === "random") {
          saveQuestions(domain, lastQuestions).catch(() => {});
        }
        setLoading(false);
        return;
      }

      // Successful extraction
      const assistantMsg = response.choices[0].message;
      const toolResult = buildToolResultMessage(extracted.toolCallId);
      const fullConversation: ChatMessage[] = [
        ...(conversationPrefix as any),
        assistantMsg,
        toolResult,
      ];

      setConversation(fullConversation);
      setQuestions(extracted.questions);
      setAnswers({});
      setPhase("quiz");
      saveRepr({
        domain,
        scope,
        phase: "quiz",
        questions: extracted.questions,
        conversation: fullConversation,
      });

      if (scope === "random") {
        saveQuestions(domain, extracted.questions).catch(() => {});
      }
    } catch (e: any) {
      orca.notify("error", e.message || t("Generation error"));
    } finally {
      setLoading(false);
    }
  }

  async function streamEvaluation(
    evalMessages: ChatMessage[],
  ): Promise<string> {
    setPhase("evaluation");

    const controller = new AbortController();
    const stream = orca.ai.sendStreamMessage(evalMessages as any, controller);

    let fullEvaluation = "";
    for await (const delta of stream) {
      if (delta.content) {
        fullEvaluation += delta.content;
        setEvaluation(fullEvaluation);
      }
    }

    try {
      await orca.commands.invokeEditorCommand(
        "core.editor.setBlocksContent",
        null,
        [{ id: blockId, content: [{ t: "t", v: fullEvaluation }] }],
        false,
      );
    } catch {
      /* non-critical */
    }

    return fullEvaluation;
  }

  async function handleSubmit() {
    setLoading(true);
    try {
      if (scope === "review") {
        // ---- REVIEW MODE: reconstruct evaluation conversation ----
        const systemPrompt = buildQuizSystemPrompt(domain, orca.state.locale);
        const evalMessages = buildReviewEvaluationConversation(
          systemPrompt,
          questions,
          answers,
          orca.state.locale,
        );

        const fullEvaluation = await streamEvaluation(evalMessages);
        saveRepr({
          domain,
          scope,
          phase: "evaluation",
          questions,
          answers,
          evaluation: fullEvaluation,
        });
        return;
      }

      // ---- RANDOM MODE: reuse cached conversation ----
      const evalUserContent = buildEvaluationUserMessage(
        answers,
        orca.state.locale,
      );
      const evalMessages: ChatMessage[] = [
        ...conversation,
        { role: "user", content: evalUserContent },
      ];

      const fullEvaluation = await streamEvaluation(evalMessages);
      saveRepr({
        domain,
        scope,
        phase: "evaluation",
        questions,
        answers,
        evaluation: fullEvaluation,
      });
    } catch (e: any) {
      orca.notify("error", e.message || t("Evaluation error"));
      // Fall back to quiz phase so the user can resubmit
      setPhase("quiz");
      setEvaluation("");
      saveRepr({
        domain,
        scope,
        phase: "quiz",
        questions,
        answers,
        evaluation: "",
      });
    } finally {
      setLoading(false);
    }
  }

  function handleReEvaluate() {
    setPhase("quiz");
    setEvaluation("");
    saveRepr({
      domain,
      scope,
      phase: "quiz",
      questions,
      answers,
      evaluation: "",
    });
  }

  // -- Maximize logic --

  function maximize() {
    setMaximized(true);
  }

  function unmaximize() {
    setMaximized(false);
  }

  function onCopy(e: React.ClipboardEvent) {
    e.stopPropagation();
  }

  const loadingMessage =
    phase === "setup"
      ? t("Generating questions...")
      : t("Evaluating your answers...");

  const mainContent = (
    <div
      ref={containerRef}
      className={cls("gotit-container", maximized && "gotit-maximized")}
      contentEditable={false}
      onCopy={onCopy}
    >
      {maximized && (
        <div className="gotit-maximized-header">
          <div className="gotit-maximized-title">{t("GotIt!")}</div>
          <div className="gotit-maximized-actions">
            <Button variant="plain" onClick={unmaximize}>
              <i className="ti ti-maximize-off" />
            </Button>
          </div>
        </div>
      )}

      {phase === "setup" && (
        <QuizSetup
          domain={domain}
          scope={scope}
          onDomainChange={(name) => {
            setDomain(name);
            saveRepr({ domain: name });
          }}
          onScopeChange={(val) => {
            setScope(val);
            saveRepr({ scope: val });
          }}
          onStart={handleStart}
          loading={loading}
        />
      )}

      {phase === "quiz" && (
        <QuizView
          rndId={`${blockId}_${rndId}`}
          questions={questions}
          answers={answers}
          domain={domain}
          scope={scope}
          onAnswerChange={(index, value) => {
            const qid = questions[index]?.id ?? `q${index}`;
            const newAnswers = { ...answers, [qid]: value };
            setAnswers(newAnswers);

            const questionType = questions[index]?.type;
            if (questionType === "text") {
              debouncedSaveAnswers(newAnswers);
            } else {
              saveRepr({ answers: newAnswers });
            }
          }}
          onSubmit={handleSubmit}
          submitting={loading}
        />
      )}

      {phase === "evaluation" && (
        <EvaluationView
          evaluation={evaluation}
          domain={domain}
          scope={scope}
          onReEvaluate={handleReEvaluate}
        />
      )}

      {loading && (
        <LoadingOverlay
          variant={phase === "setup" ? "overlay" : "inline"}
          message={loadingMessage}
        />
      )}

      <BlockCaption panelId={panelId} blockId={blockId} cap={cap} />
    </div>
  );

  const childrenBlocks = useMemo(
    () => (
      <BlockChildren
        blockId={blockId}
        panelId={panelId}
        blockLevel={blockLevel}
        indentLevel={indentLevel}
        renderingMode={renderingMode}
      />
    ),
    [
      orca.utils.hashArray(block?.children as any),
      panelId,
      blockLevel,
      indentLevel,
      renderingMode,
    ],
  );

  if (maximized && editor.current) {
    return createPortal(
      <ZContext.Provider value={ZINDEX}>{mainContent}</ZContext.Provider>,
      editor.current.parentElement!,
    );
  }

  return (
    <BlockShell
      panelId={panelId}
      blockId={blockId}
      rndId={rndId}
      mirrorId={mirrorId}
      blockLevel={blockLevel}
      indentLevel={indentLevel}
      initiallyCollapsed={initiallyCollapsed}
      renderingMode={renderingMode}
      reprClassName="gotit-repr"
      contentClassName="gotit-repr-content"
      editable={false}
      selfFoldable
      contentJsx={
        <>
          {mainContent}
          <Button
            variant="plain"
            className="gotit-maximize-btn orca-no-editable-btn"
            contentEditable={false}
            onClick={maximized ? unmaximize : maximize}
          >
            <i
              className={cls(
                "ti",
                maximized ? "ti-maximize-off" : "ti-maximize",
              )}
            />
          </Button>
        </>
      }
      childrenJsx={childrenBlocks}
    />
  );
}
