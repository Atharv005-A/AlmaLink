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
} from "@almalink/shared";

export const PARTICIPATIONS_QUERY_KEY = "participations";
export const SCORING_RUBRIC_QUERY_KEY = "scoring-rubric";

// Standard MES IMCC Scoring Rubric Defaults (used by ScoringRubricPage "Reset to IMCC Defaults")
export const INITIAL_SCORING_POLICIES: ScoringPolicyDTO[] = [
  {
    policyId: 1,
    activityType: "Guest Lecture / Keynote Speaker",
    defaultPoints: 20,
    description: "Conducting technical guest lecture or keynote address for IMCC students.",
  },
  {
    policyId: 2,
    activityType: "Hackathon / Competition Judge",
    defaultPoints: 15,
    description: "Evaluating hackathon projects, code competitions, or tech fest entries.",
  },
  {
    policyId: 3,
    activityType: "Mock Interview & Placement Training",
    defaultPoints: 15,
    description: "Conducting 1-on-1 mock technical/HR interviews for placement preparation.",
  },
  {
    policyId: 4,
    activityType: "Student Project Mentorship",
    defaultPoints: 10,
    description: "Ongoing industry mentorship on student major/capstone projects.",
  },
  {
    policyId: 5,
    activityType: "Panelist / Round-Table Discussion",
    defaultPoints: 10,
    description: "Participation in industry panel, tech symposium, or career guidance conclave.",
  },
  {
    policyId: 6,
    activityType: "Cultural / Sports Event Evaluation",
    defaultPoints: 10,
    description: "Judging annual IMCC cultural competitions or coordinating sports leagues.",
  },
];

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
