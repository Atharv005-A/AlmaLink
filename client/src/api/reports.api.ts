import { apiClient } from "./client";

export interface ReportsFilterParams {
  startDate?: string;
  endDate?: string;
  cellId?: number;
  categoryId?: number;
}

export interface EngagementSummary {
  alumni: {
    total: number;
    verified: number;
    pending: number;
    engaged?: number;
    programBreakdown: Array<{ program: string; count: number }>;
  };
  activities: {
    total: number;
    completed: number;
    totalInvitations: number;
    acceptedInvitations: number;
    acceptanceRate: number;
  };
  engagement: {
    totalPointsAwarded: number;
    totalAttendedParticipations: number;
    cellBreakdown: Array<{
      cellId: number;
      name: string;
      code: string;
      activityCount: number;
      participationCount: number;
      pointsAwarded: number;
    }>;
    categoryBreakdown?: Array<{
      categoryId: number;
      name: string;
      activityCount: number;
      participationCount: number;
    }>;
  };
  filterOptions?: {
    cells: Array<{ cellId: number; name: string; code: string }>;
    categories: Array<{ categoryId: number; name: string }>;
  };
}

export const reportsApi = {
  getSummary: async (
    params?: ReportsFilterParams
  ): Promise<{ status: string; data: EngagementSummary }> => {
    const res = await apiClient.get<{ status: string; data: EngagementSummary }>(
      "/reports/summary",
      { params }
    );
    return res.data;
  },

  downloadExport: async (
    format: "csv" | "excel",
    params: Record<string, string | number | undefined>,
    fallbackFilename: string
  ): Promise<void> => {
    const endpoint = format === "excel" ? "/reports/export/excel" : "/reports/export/csv";
    const res = await apiClient.get<Blob>(endpoint, {
      params,
      responseType: "blob",
    });

    const blobUrl = URL.createObjectURL(res.data);
    try {
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = fallbackFilename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  },
};
