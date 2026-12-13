/**
 * participations.api.ts
 * -------------------------------------------------
 * TanStack Query hooks & API layer for Module 6:
 * Attendance Recording & Contribution Points Engine.
 * -------------------------------------------------
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "./client";
import {
  ParticipationRecordDTO,
  AttendanceSubmissionPayload,
  ScoringPolicyDTO,
  UpdateScoringPolicyInput,
  DualSignOffConfigDTO,
} from "@almalink/shared";

export const PARTICIPATIONS_QUERY_KEY = "participations";
export const SCORING_RUBRIC_QUERY_KEY = "scoring-rubric";
export const DUAL_SIGN_OFF_THRESHOLD_KEY = "dual-sign-off-threshold";
export const PENDING_APPROVALS_QUERY_KEY = "pending-participation-approvals";

export function useActivityParticipations(activityId: number) {
  return useQuery<ParticipationRecordDTO[]>({
    queryKey: [PARTICIPATIONS_QUERY_KEY, "activity", activityId],
    queryFn: async () => {
      const res = await apiClient.get<{ data: ParticipationRecordDTO[] }>(
        `/participations/activity/${activityId}`
      );
      return res.data.data ?? [];
    },
    enabled: !isNaN(activityId) && activityId > 0,
  });
}

export function useAlumniPointsHistory(alumniId: number) {
  return useQuery<{
    totalPoints: number;
    totalActivitiesAttended: number;
    participations: ParticipationRecordDTO[];
  }>({
    queryKey: [PARTICIPATIONS_QUERY_KEY, "alumni", alumniId],
    queryFn: async () => {
      const res = await apiClient.get<{
        data: {
          totalPoints: number;
          totalActivitiesAttended: number;
          participations: ParticipationRecordDTO[];
        };
      }>(`/participations/alumni/${alumniId}`);
      return res.data.data;
    },
    enabled: !isNaN(alumniId) && alumniId > 0,
  });
}

export function useRecordAttendance() {
  const queryClient = useQueryClient();

  return useMutation<ParticipationRecordDTO, Error, AttendanceSubmissionPayload>({
    mutationFn: async (payload) => {
      const res = await apiClient.post<{ data: ParticipationRecordDTO }>(
        "/participations",
        payload
      );
      return res.data.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: [PARTICIPATIONS_QUERY_KEY, "activity", variables.activityId],
      });
      queryClient.invalidateQueries({
        queryKey: [PARTICIPATIONS_QUERY_KEY, "alumni", variables.alumniId],
      });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({ queryKey: [PENDING_APPROVALS_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
    },
  });
}

export function useScoringRubric() {
  return useQuery<ScoringPolicyDTO[]>({
    queryKey: [SCORING_RUBRIC_QUERY_KEY],
    queryFn: async () => {
      const res = await apiClient.get<{ data: ScoringPolicyDTO[] }>("/scoring-rubric/rubric");
      return res.data.data ?? [];
    },
  });
}

export function useUpdateScoringPolicy() {
  const queryClient = useQueryClient();

  return useMutation<ScoringPolicyDTO, Error, UpdateScoringPolicyInput>({
    mutationFn: async (payload) => {
      const res = await apiClient.put<{ data: ScoringPolicyDTO }>(
        "/scoring-rubric/rubric",
        payload
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SCORING_RUBRIC_QUERY_KEY] });
    },
  });
}

export function useDualSignOffThreshold() {
  return useQuery<DualSignOffConfigDTO>({
    queryKey: [DUAL_SIGN_OFF_THRESHOLD_KEY],
    queryFn: async () => {
      const res = await apiClient.get<{ data: DualSignOffConfigDTO }>(
        "/scoring-rubric/rubric/threshold"
      );
      return res.data.data;
    },
  });
}

export function useUpdateDualSignOffThreshold() {
  const queryClient = useQueryClient();

  return useMutation<DualSignOffConfigDTO, Error, number>({
    mutationFn: async (thresholdPoints) => {
      const res = await apiClient.put<{ data: DualSignOffConfigDTO }>(
        "/scoring-rubric/rubric/threshold",
        { thresholdPoints }
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [DUAL_SIGN_OFF_THRESHOLD_KEY] });
    },
  });
}

export function useResetScoringRubric() {
  const queryClient = useQueryClient();

  return useMutation<ScoringPolicyDTO[], Error, void>({
    mutationFn: async () => {
      const res = await apiClient.post<{ data: ScoringPolicyDTO[] }>(
        "/scoring-rubric/rubric/reset"
      );
      return res.data.data ?? [];
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SCORING_RUBRIC_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [DUAL_SIGN_OFF_THRESHOLD_KEY] });
    },
  });
}

export function usePendingParticipationApprovals(enabled = true) {
  return useQuery<ParticipationRecordDTO[]>({
    queryKey: [PENDING_APPROVALS_QUERY_KEY],
    queryFn: async () => {
      const res = await apiClient.get<{ data: ParticipationRecordDTO[] }>(
        "/participations/pending"
      );
      return res.data.data ?? [];
    },
    enabled,
  });
}

export function useReviewPendingParticipation() {
  const queryClient = useQueryClient();

  return useMutation<
    ParticipationRecordDTO,
    Error,
    { participationId: number; decision: "APPROVE" | "REJECT"; reason?: string }
  >({
    mutationFn: async ({ participationId, decision, reason }) => {
      const res = await apiClient.patch<{ data: ParticipationRecordDTO }>(
        `/participations/${participationId}/review`,
        { decision, reason }
      );
      return res.data.data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [PENDING_APPROVALS_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [PARTICIPATIONS_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      queryClient.invalidateQueries({ queryKey: ["activities"] });
      queryClient.invalidateQueries({
        queryKey: [PARTICIPATIONS_QUERY_KEY, "alumni", variables.participationId],
      });
    },
  });
}
