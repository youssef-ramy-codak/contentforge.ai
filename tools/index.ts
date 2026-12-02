/**
 * Tool module contract.
 * Each tool lives under tools/<tool_type>/ and is self-contained.
 * Adding a fourth tool = new folder here + new prompts/ folder — never rewrite existing tools.
 */
export type ToolDefinition = {
  id: string;
  route: string;
  settingsSchemaPath: string;
};

export const toolsIndex = [
  {
    id: "short_video_script",
    route: "/dashboard/tools/short-video-script",
    settingsSchemaPath: "tools/short_video_script/schema",
  },
  {
    id: "long_video_script",
    route: "/dashboard/tools/long-video-script",
    settingsSchemaPath: "tools/long_video_script/schema",
  },
  {
    id: "social_post",
    route: "/dashboard/tools/social-post",
    settingsSchemaPath: "tools/social_post/schema",
  },
] as const satisfies readonly ToolDefinition[];
