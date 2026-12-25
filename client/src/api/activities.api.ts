/**
 * activities.api.ts
 * -------------------------------------------------
 * TanStack Query hooks & API layer for Module 3: Activity & Event Management.
 * -------------------------------------------------
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "./client";
import {
  ActivityDTO,
  ActivityStatus,
  CreateActivityInput,
  UpdateActivityInput,
} from "@almalink/shared";

export const ACTIVITIES_QUERY_KEY = "activities";
export const CATEGORIES_QUERY_KEY = "activity-categories";

export interface ActivityListFilters {
  cellId?: number;
  status?: "DRAFT" | "PUBLISHED" | "ONGOING" | "COMPLETED";
}

export function useActivityCategories() {
  return useQuery<{ categoryId: number; name: string }[]>({
    queryKey: [CATEGORIES_QUERY_KEY],
    queryFn: async () => {
      const { data } = await apiClient.get("/activities/categories");
      return (Array.isArray(data?.data) ? data.data : []) as {
        categoryId: number;
        name: string;
      }[];
    },
    staleTime: 1000 * 60 * 10,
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

export function useUpdateActivity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      activityId,
      input,
    }: {
      activityId: number;
      input: UpdateActivityInput;
    }) => {
      const { data } = await apiClient.patch(`/activities/${activityId}`, input);
      return data.data as ActivityDTO;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [ACTIVITIES_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [ACTIVITIES_QUERY_KEY, variables.activityId] });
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
