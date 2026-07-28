import GotItBlock from "./components/GotItBlock";
import { initDomains } from "./libs/domains";
import { setupL10N, t } from "./libs/l10n";
import { initQuestions } from "./libs/questions";
import { isBlockEmpty } from "./libs/utils";
import zhCN from "./translations/zhCN";

let pluginName: string;

export async function load(_name: string) {
  pluginName = _name;

  setupL10N(orca.state.locale, { "zh-CN": zhCN });
  initDomains(pluginName);
  initQuestions(pluginName);

  // Register block renderer
  orca.renderers.registerBlock("gotit", false, GotItBlock);

  // Register plain converter
  orca.converters.registerBlock("plain", "gotit", (blockContent, repr) => {
    return `${blockContent.content?.[0]?.v ?? ""}; caption: ${repr.cap || repr.domain || ""}`;
  });

  // Register editor command to insert a gotit block
  orca.commands.registerEditorCommand(
    "gotit.insertQuiz",
    async ([panelId, rootBlockId, cursor]) => {
      if (!cursor) return null;
      const block = orca.state.blocks[cursor.anchor.blockId];
      if (!block) return null;

      if (isBlockEmpty(block)) {
        await orca.commands.invokeGroup(async () => {
          await orca.commands.invokeEditorCommand(
            "core.editor.setProperties",
            cursor,
            [block.id],
            [
              {
                name: "_repr",
                type: 0,
                value: { type: "gotit", phase: "setup" },
              },
            ],
          );
        });
      } else {
        await orca.commands.invokeEditorCommand(
          "core.editor.insertBlock",
          cursor,
          block,
          "after",
          null,
          { type: "gotit", phase: "setup" },
        );
      }

      return { ret: null, undoArgs: {} };
    },
    () => {},
    { label: t("Insert Quiz") },
  );

  // Register slash command
  orca.slashCommands.registerSlashCommand("gotit.insertQuiz", {
    icon: "ti ti-question-mark",
    group: t("GotIt!"),
    title: t("Insert Quiz"),
    command: "gotit.insertQuiz",
  });

  // Register plugin settings
  await orca.plugins.setSettingsSchema(pluginName, {
    questionCount: {
      label: t("Questions per quiz"),
      description: t(
        "Number of questions the AI should generate for each quiz",
      ),
      type: "number",
      defaultValue: 10,
    },
  });

  // Inject styles
  orca.themes.injectCSSResource(`${pluginName}/dist/styles.css`, pluginName);
  // Inject KaTeX CSS for math rendering
  orca.themes.injectCSSResource(
    "https://cdn.jsdelivr.net/npm/katex@0.18.1/dist/katex.min.css",
    `${pluginName}-katex`,
  );

  console.log(`${pluginName} loaded.`);
}

export async function unload() {
  orca.themes.removeCSSResources(pluginName);
  orca.themes.removeCSSResources(`${pluginName}-katex`);
  orca.renderers.unregisterBlock("gotit");
  orca.converters.unregisterBlock("plain", "gotit");
  orca.commands.unregisterEditorCommand("gotit.insertQuiz");
  orca.slashCommands.unregisterSlashCommand("gotit.insertQuiz");
}
