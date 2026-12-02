export {
  longVideoSettingsSchema,
  type LongVideoSettings,
} from "@/tools/schemas";

export const longVideoTool = {
  id: "long_video_script" as const,
  route: "/dashboard/tools/long-video-script",
  title: "Long Video Script",
};
