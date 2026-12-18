import { useQuery } from "@tanstack/react-query";
import { apiClient } from "./client";

export interface PublicCellItem {
  cellId: number;
  code: string;
  name: string;
  description: string | null;
}

export interface PublicOverviewData {
  cells: PublicCellItem[];
  stats: {
    activeCellsCount: number;
    verifiedAlumniCount: number;
    publishedActivitiesCount: number;
  };
}

export const FALLBACK_PUBLIC_CELLS: PublicCellItem[] = [
  {
    cellId: 1,
    code: "TECH",
    name: "Technical & Co-curricular Cell",
    description: "Organizes coding hackathons, technical symposiums, and software workshops.",
  },
  {
    cellId: 2,
    code: "PLACE",
    name: "Placement & Career Guidance Cell",
    description: "Coordinates campus placement drives, mock interviews, and career counseling.",
  },
  {
    cellId: 3,
    code: "CULT",
    name: "Cultural & Arts Cell",
    description: "Coordinates annual college festivals, theatrical, and musical showcases.",
  },
  {
    cellId: 4,
    code: "SPORTS",
    name: "Sports & Athletics Cell",
    description:
      "Organizes inter-collegiate tournaments, cricket leagues, and fitness initiatives.",
  },
  {
    cellId: 5,
    code: "ECELL",
    name: "Entrepreneurship & Innovation Cell",
    description: "Incubates student startup ventures and facilitates angel investor sessions.",
  },
];

export const publicApi = {
  getOverview: async (): Promise<PublicOverviewData> => {
    const res = await apiClient.get<{
      status: string;
      data: PublicOverviewData;
    }>("/public/overview");
    return res.data.data;
  },
};

export function usePublicOverview() {
  return useQuery({
    queryKey: ["public-overview"],
    queryFn: publicApi.getOverview,
    staleTime: 5 * 60_000,
    retry: 0,
  });
}
