/**
 * invitations.api.ts
 * -------------------------------------------------
 * TanStack Query hooks & API layer for Module 4:
 * Matchmaking, Invitation Dispatch, and Tracking.
 * -------------------------------------------------
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "./client";
import {
  ActivityMatchScore,
  InvitationDTO,
  BulkInvitationDispatchPayload,
  InvitationRsvpPayload,
} from "@almalink/shared";

export const INVITATIONS_QUERY_KEY = "invitations";
export const MATCHMAKING_QUERY_KEY = "matchmaking";

export function useMatchmaking(activityId: number) {
  return useQuery({
    queryKey: [MATCHMAKING_QUERY_KEY, activityId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/invitations/match/${activityId}`);
      return (data?.data ?? []) as ActivityMatchScore[];
    },
    enabled: !!activityId && activityId > 0,
  });
}

export function useDispatchInvitations() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: BulkInvitationDispatchPayload) => {
      const { data } = await apiClient.post("/invitations/dispatch", payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [INVITATIONS_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [MATCHMAKING_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
    },
  });
}

export function useSendInvitationReminder() {
  const queryClient = useQueryClient();

  return useMutation<
    { invitationId: number; alumniName: string; remindedAt: string },
    Error,
    number
  >({
    mutationFn: async (invitationId: number) => {
      const { data } = await apiClient.post(`/invitations/${invitationId}/remind`);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [INVITATIONS_QUERY_KEY] });
    },
  });
}

export function useActivityInvitations(activityId: number) {
  return useQuery({
    queryKey: [INVITATIONS_QUERY_KEY, "activity", activityId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/invitations/activity/${activityId}`);
      return (data?.data ?? []) as InvitationDTO[];
    },
    enabled: !!activityId && activityId > 0,
  });
}

export function useAlumniInvitations(alumniId: number = 0) {
  return useQuery({
    queryKey: [INVITATIONS_QUERY_KEY, "alumni", alumniId],
    queryFn: async () => {
      const { data } = await apiClient.get("/invitations/my");
      return (data?.data ?? []) as InvitationDTO[];
    },
  });
}

export function useRsvpInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      invitationId,
      payload,
    }: {
      invitationId: number;
      payload: InvitationRsvpPayload;
    }) => {
      const { data } = await apiClient.patch(`/invitations/${invitationId}/rsvp`, payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [INVITATIONS_QUERY_KEY] });
    },
  });
}
