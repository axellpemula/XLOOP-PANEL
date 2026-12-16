import type { Role } from "@/lib/utils/types";

export type CreatableRole = Extract<Role, "admin" | "reseller">;

export function usesPresetOnly(role: Role): boolean {
  return role !== "owner";
}

export function generationCreditCost(role: Role, presetCost: number): number {
  return role === "reseller" ? presetCost : 0;
}

export function roleForNewUser(actorRole: Role, requestedRole?: Role): CreatableRole | null {
  if (actorRole === "owner") {
    return requestedRole === "admin" || requestedRole === "reseller" ? requestedRole : null;
  }
  if (actorRole === "admin" && (requestedRole === undefined || requestedRole === "reseller")) return "reseller";
  return null;
}

export function canManageUser(
  actorRole: Role,
  actorId: string,
  targetRole: Role,
  targetCreatedBy: string | null | undefined
): boolean {
  if (actorRole === "owner") return targetRole === "admin" || targetRole === "reseller";
  return actorRole === "admin" && targetRole === "reseller" && targetCreatedBy === actorId;
}
