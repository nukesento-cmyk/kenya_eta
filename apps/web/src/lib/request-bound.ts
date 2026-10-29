// apps/web/src/lib/request-bound.ts
import { connection } from "next/server";

export async function requestBound<T>(fn: () => Promise<T>): Promise<T> {
  await connection();
  return fn();
}