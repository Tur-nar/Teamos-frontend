import { z } from "zod";

import { client } from "@/lib/api/client";
import {
  allUserProfilesSchema,
  type AllUserProfiles,
} from "@/types/user";

const allUserProfilesEnvelopeSchema = z.object({
  success: z.literal(true),
  data: allUserProfilesSchema,
});

export async function GetAllProfilesApi(
  signal?: AbortSignal,
): Promise<AllUserProfiles> {
  const raw = await client.get<unknown>("/users", { signal });
  const parsed = allUserProfilesEnvelopeSchema.safeParse(raw);

  if (!parsed.success) {
    throw new Error(
      "The user memberships response did not match the expected shape.",
    );
  }

  return parsed.data.data;
}
