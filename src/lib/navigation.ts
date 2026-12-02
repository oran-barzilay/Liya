import type { IconName } from "../components/Icon";

export type AppNavItem = {
  to: string;
  icon: IconName;
  label: string;
};

export const NAV_ITEMS: readonly AppNavItem[] = [
  { to: "/", icon: "home", label: "היום" },
  { to: "/weekly", icon: "calendar", label: "שבועי" },
  { to: "/tasks", icon: "tasks", label: "משימות" },
  { to: "/inventory", icon: "inventory", label: "קניות" },
  { to: "/baby", icon: "babies", label: "תינוקות" },
  { to: "/finance", icon: "finance", label: "כספים" },
  { to: "/trips", icon: "plane", label: "טיולים" },
  { to: "/whatsapp", icon: "send", label: "וואטסאפ" },
  { to: "/assistant", icon: "chat", label: "צ'אט" },
] as const;

export const DEFAULT_MOBILE_NAV = ["/", "/tasks", "/inventory", "/baby"] as const;
export const MOBILE_NAV_MIN = 1;
export const MOBILE_NAV_MAX = 4;

const MOBILE_NAV_ALLOWED = new Set(NAV_ITEMS.map((item) => item.to));

export function sanitizeMobileNav(items: readonly string[] | null | undefined): string[] {
  const cleaned = Array.isArray(items)
    ? items
        .map((item) => String(item || "").trim())
        .filter((item): item is string => !!item && MOBILE_NAV_ALLOWED.has(item))
    : [];

  const unique = Array.from(new Set(cleaned));
  if (unique.length < MOBILE_NAV_MIN) {
    return [...DEFAULT_MOBILE_NAV];
  }
  return unique.slice(0, MOBILE_NAV_MAX);
}

