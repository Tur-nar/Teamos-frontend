"use client";

import { toast } from "sonner";

type NotificationOptions = {
  description?: string;
  duration?: number;
  id?: string;
};

function show(
  type: "success" | "error" | "warning" | "info",
  message: string,
  options: NotificationOptions = {},
) {
  const id =
    options.id ??
    JSON.stringify([type, message, options.description ?? ""]);
  const toastOptions = {
    id,
    description: options.description,
    duration: options.duration ?? (type === "error" ? 7000 : 5000),
  };

  switch (type) {
    case "success":
      toast.success(message, toastOptions);
      break;
    case "error":
      toast.error(message, toastOptions);
      break;
    case "warning":
      toast.warning(message, toastOptions);
      break;
    case "info":
      toast.info(message, toastOptions);
      break;
  }
}

export const notifications = {
  success: (message: string, options?: NotificationOptions) =>
    show("success", message, options),
  error: (message: string, options?: NotificationOptions) =>
    show("error", message, options),
  warning: (message: string, options?: NotificationOptions) =>
    show("warning", message, options),
  info: (message: string, options?: NotificationOptions) =>
    show("info", message, options),
};
