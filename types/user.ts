import { z } from "zod";

export const userMembershipSchema = z.object({
  id: z.string(),
  role: z.string(),
  organizationId: z.string(),
  organization: z.object({
    id: z.string(),
    name: z.string(),
    slug: z.string(),
    logo: z.string().nullable(),
  }),
});

export const allUserProfilesSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  image: z.string().nullable(),
  emailVerified: z.boolean(),
  members: z.array(userMembershipSchema),
});

export type UserMembership = z.infer<typeof userMembershipSchema>;
export type AllUserProfiles = z.infer<typeof allUserProfilesSchema>;
