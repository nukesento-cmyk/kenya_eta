import { etahelp } from "./etahelp";
import { kenyaeta } from "./kenyaeta";

export const seeds = { etahelp, kenyaeta };
export type SeedSlug = keyof typeof seeds;