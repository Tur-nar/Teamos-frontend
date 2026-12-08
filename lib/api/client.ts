import axios from "axios";

import { getPublicApiUrl } from "@/lib/env";

export const client = axios.create({
  baseURL: `${getPublicApiUrl()}/api/v1`,
  withCredentials: true,
  headers: {
    Accept: "application/json",
  },
});

client.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const message =
      error.response?.data?.message ??
      error.response?.data?.error?.message ??
      "An unexpected error occurred";

    return Promise.reject(new Error(message));
  },
);
