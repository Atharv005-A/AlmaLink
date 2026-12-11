/**
 * awards.api.ts
 * -------------------------------------------------
 * TanStack Query hooks & API layer for Module 7:
 * Private Leaderboard, Seasonal Award Nominations & Staff Voting.
 * -------------------------------------------------
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import apiClient from "./client";
import { getCurrentAcademicYear } from "@/lib/utils";
import {
  LeaderboardEntryDTO,
  AwardNominationDTO,
  CreateAwardNominationInput,
  CastAwardVoteInput,
} from "@almalink/shared";

export const LEADERBOARD_QUERY_KEY = "leaderboard";
export const NOMINATIONS_QUERY_KEY = "award_nominations";
export const SHORTLIST_QUERY_KEY = "award_shortlist";
export const VOTING_STATUS_QUERY_KEY = "award_voting_status";
export const WINNER_QUERY_KEY = "award_winner";

export type { LeaderboardEntryDTO, AwardNominationDTO };

export function useLeaderboard(filters: {
  academicYear?: string;
  cellId?: number;
  batch?: number;
}) {
  return useQuery<LeaderboardEntryDTO[]>({
    queryKey: [LEADERBOARD_QUERY_KEY, filters],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: LeaderboardEntryDTO[];
      }>("/leaderboard", { params: filters });
      return Array.isArray(data?.data) ? data.data : [];
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useAwardNominations(filters: { academicYear?: string; cellId?: number }) {
  return useQuery<AwardNominationDTO[]>({
    queryKey: [NOMINATIONS_QUERY_KEY, filters],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AwardNominationDTO[];
      }>("/awards/nominations", { params: filters });
      return Array.isArray(data?.data) ? data.data : [];
    },
    staleTime: 1000 * 60 * 2,
  });
}

export function useCreateNomination() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateAwardNominationInput) => {
      const { data } = await apiClient.post<{
        status: string;
        message: string;
        data: AwardNominationDTO;
      }>("/awards/nominations", payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [NOMINATIONS_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [SHORTLIST_QUERY_KEY] });
    },
  });
}

export function useAwardShortlist(academicYear = getCurrentAcademicYear()) {
  return useQuery<AwardNominationDTO[]>({
    queryKey: [SHORTLIST_QUERY_KEY, academicYear],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AwardNominationDTO[];
      }>("/awards/shortlist", { params: { academicYear } });
      return Array.isArray(data?.data) ? data.data : [];
    },
    staleTime: 1000 * 60 * 2,
  });
}

export function useUpdateShortlist() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      academicYear,
      nominationIds,
    }: {
      academicYear: string;
      nominationIds: number[];
    }) => {
      const { data } = await apiClient.post<{
        status: string;
        message: string;
        data: AwardNominationDTO[];
      }>("/awards/shortlist", { academicYear, nominationIds });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [SHORTLIST_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [NOMINATIONS_QUERY_KEY] });
    },
  });
}

export function useVotingStatus(academicYear = getCurrentAcademicYear()) {
  return useQuery<{
    hasVoted: boolean;
    votedNominationId?: number;
    shortlist: AwardNominationDTO[];
  }>({
    queryKey: [VOTING_STATUS_QUERY_KEY, academicYear],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: {
          hasVoted: boolean;
          votedNominationId?: number;
          shortlist: AwardNominationDTO[];
        };
      }>("/awards/voting-status", { params: { academicYear } });
      return data.data;
    },
    staleTime: 1000 * 60,
  });
}

export function useCastAwardVote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CastAwardVoteInput) => {
      const { data } = await apiClient.post<{
        status: string;
        message: string;
        data: { voteId: number };
      }>("/awards/vote", payload);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [VOTING_STATUS_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [SHORTLIST_QUERY_KEY] });
    },
  });
}

export function useConfirmAwardWinner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ nominationId }: { nominationId: number }) => {
      const { data } = await apiClient.post<{
        status: string;
        message: string;
        data: AwardNominationDTO;
      }>("/awards/winner", { nominationId });
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [WINNER_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [NOMINATIONS_QUERY_KEY] });
      queryClient.invalidateQueries({ queryKey: [SHORTLIST_QUERY_KEY] });
    },
  });
}

export function useAwardWinner(academicYear = getCurrentAcademicYear()) {
  return useQuery<AwardNominationDTO | null>({
    queryKey: [WINNER_QUERY_KEY, academicYear],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: AwardNominationDTO | null;
      }>("/awards/winner", { params: { academicYear } });
      return data?.data ?? null;
    },
    staleTime: 1000 * 60 * 5,
  });
}
