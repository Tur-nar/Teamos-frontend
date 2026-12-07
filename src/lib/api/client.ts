import axios from "axios";

import { getPublicApiUrl } from "@/lib/config/public-env";

export const client = axios.create({
  baseURL: `${getPublicApiUrl()}/api/v1`,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});
