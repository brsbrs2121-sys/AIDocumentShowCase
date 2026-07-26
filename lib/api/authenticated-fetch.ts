import type { User } from "firebase/auth";
import type { ApiResponse } from "@/types/api";

export async function authenticatedFetch<T>(user: User, input: string, init: RequestInit = {}): Promise<T> {
  const token = await user.getIdToken();
  const response = await fetch(input, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  const result = await response.json() as ApiResponse<T>;
  if (!result.success) throw new Error(result.error.message);
  return result.data;
}
