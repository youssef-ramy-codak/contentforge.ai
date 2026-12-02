export {
  shortVideoSettingsSchema,
  type ShortVideoSettings,
} from "@/tools/schemas";

export const shortVideoTool = {
  id: "short_video_script" as const,
  route: "/dashboard/tools/short-video-script",
  title: "Short Video Script",
};
