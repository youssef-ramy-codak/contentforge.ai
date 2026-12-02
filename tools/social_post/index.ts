export {
  socialPostSettingsSchema,
  type SocialPostSettings,
} from "@/tools/schemas";

export const socialPostTool = {
  id: "social_post" as const,
  route: "/dashboard/tools/social-post",
  title: "Social Post",
};
