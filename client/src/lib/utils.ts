import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Extracts a human-readable error message from API errors or generic thrown values.
 */
export function getErrorMessage(
  error: unknown,
  fallback = "An unexpected error occurred."
): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { data?: { message?: unknown } } }).response;
    if (typeof response?.data?.message === "string" && response.data.message.trim()) {
      return response.data.message;
    }
  }
  return fallback;
}

export type NotificationDateGroup = "Today" | "Yesterday" | "Earlier";

/**
 * Groups an ISO timestamp into Today / Yesterday / Earlier relative to local midnight.
 */
export function getNotificationDateGroup(
  isoString: string,
  now: Date = new Date()
): NotificationDateGroup {
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return "Earlier";

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);

  if (date >= startOfToday) return "Today";
  if (date >= startOfYesterday) return "Yesterday";
  return "Earlier";
}

/**
 * Formats an ISO timestamp into readable relative time for notification feeds.
 */
export function formatRelativeTime(isoString: string, now: Date = new Date()): string {
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return isoString;

  const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  if (diffSeconds < 60) return "Just now";
  if (diffSeconds < 3600) return `${Math.floor(diffSeconds / 60)}m ago`;

  const group = getNotificationDateGroup(isoString, now);
  if (group === "Today") return `${Math.floor(diffSeconds / 3600)}h ago`;
  if (group === "Yesterday") return "Yesterday";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export { getCurrentAcademicYear, getRecentAcademicYears } from "@almalink/shared";
