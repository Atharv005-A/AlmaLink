/**
 * activities.api.ts
 * -------------------------------------------------
 * TanStack Query hooks & API layer for Module 3: Activity & Event Management.
 * -------------------------------------------------
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "./client";
import { ActivityDTO, ActivityStatus, CreateActivityInput } from "@almalink/shared";

export const ACTIVITIES_QUERY_KEY = "activities";
export const CATEGORIES_QUERY_KEY = "activity-categories";

export const IMCC_ACTIVITY_CATEGORIES: { categoryId: number; name: string }[] = [
  { categoryId: 1, name: "Guest Lecture" },
  { categoryId: 2, name: "Expert Workshop" },
  { categoryId: 3, name: "Hackathon / Coding Competition" },
  { categoryId: 4, name: "Mock Interview / Placement Training" },
  { categoryId: 5, name: "Project Competition" },
  { categoryId: 6, name: "Panel Discussion / HR Meet" },
  { categoryId: 7, name: "Alumni Interaction Session" },
  { categoryId: 8, name: "Research Conference / Seminar" },
  { categoryId: 9, name: "Cultural / Fest Event" },
  { categoryId: 10, name: "Sports Event" },
];

export interface ActivityListFilters {
  cellId?: number;
  status?: "DRAFT" | "PUBLISHED" | "ONGOING" | "COMPLETED";
}

export function useActivityCategories() {
  return useQuery({
    queryKey: [CATEGORIES_QUERY_KEY],
    queryFn: async () => {
      try {
        const { data } = await apiClient.get("/activities/categories");
        if (data?.data && Array.isArray(data.data) && data.data.length > 0) {
          return data.data as { categoryId: number; name: string }[];
        }
      } catch {
        // Fallback to standard IMCC category taxonomy if categories table is unseeded
      }
      return IMCC_ACTIVITY_CATEGORIES;
    },
    initialData: IMCC_ACTIVITY_CATEGORIES,
    staleTime: Infinity,
  });
}

export function useActivities(filters: ActivityListFilters = {}) {
  return useQuery({
    queryKey: [ACTIVITIES_QUERY_KEY, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.cellId) params.append("cellId", String(filters.cellId));
      if (filters.status) params.append("status", filters.status);

      const { data } = await apiClient.get(`/activities?${params.toString()}`);
      return (data?.data ?? []) as ActivityDTO[];
    },
  });
}

export function useActivity(id: number | undefined) {
  return useQuery({
    queryKey: [ACTIVITIES_QUERY_KEY, id],
    queryFn: async () => {
      const { data } = await apiClient.get(`/activities/${id}`);
      if (!data?.data) throw new Error("Activity not found.");
      return data.data as ActivityDTO;
    },
    enabled: !!id,
  });
}

export function useCreateActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateActivityInput) => {
      const { data } = await apiClient.post("/activities", input);
      return data.data as ActivityDTO;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ACTIVITIES_QUERY_KEY] });
    },
  });
}

export function useUpdateActivityStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      activityId,
      status,
    }: {
      activityId: number;
      status: ActivityStatus | string;
    }) => {
      const { data } = await apiClient.patch(`/activities/${activityId}/status`, { status });
      return data.data as ActivityDTO;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ACTIVITIES_QUERY_KEY] });
    },
  });
}

export function useDeleteActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (activityId: number) => {
      await apiClient.delete(`/activities/${activityId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [ACTIVITIES_QUERY_KEY] });
    },
  });
}
