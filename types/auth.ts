import { z } from "zod";

export const signInSchema = z.object({
  email: z.email({ error: "Enter a valid email address." }),
  password: z.string().min(1, { error: "Enter your password." }),
});

export type SignInValues = z.infer<typeof signInSchema>;

export const signUpSchema = z
  .object({
    name: z.string().trim().min(1, { error: "Enter your name." }),
    email: z.email({ error: "Enter a valid email address." }),
    password: z
      .string()
      .min(8, { error: "Use at least 8 characters." })
      .max(128, { error: "Use no more than 128 characters." }),
    confirmPassword: z.string().min(1, { error: "Confirm your password." }),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    error: "Passwords do not match.",
  });

export type SignUpFormValues = z.infer<typeof signUpSchema>;

export type SignUpValues = {
  name: string;
  email: string;
  password: string;
};
