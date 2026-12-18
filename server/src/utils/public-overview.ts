export interface PublicCellItem {
  cellId: number;
  code: string;
  name: string;
  description: string | null;
}

export interface PublicOverviewPayload {
  cells: PublicCellItem[];
  stats: {
    activeCellsCount: number;
    verifiedAlumniCount: number;
    publishedActivitiesCount: number;
  };
}

/**
 * Strips any unexpected fields and formats strictly non-PII institutional overview data
 * for the unauthenticated public homepage.
 */
export function buildPublicOverviewPayload(input: {
  cells: Array<{
    cellId: number;
    code: string;
    name: string;
    description: string | null;
  }>;
  verifiedAlumniCount: number;
  publishedActivitiesCount: number;
}): PublicOverviewPayload {
  const safeCells: PublicCellItem[] = input.cells.map((cell) => ({
    cellId: cell.cellId,
    code: cell.code,
    name: cell.name,
    description: cell.description ?? null,
  }));

  return {
    cells: safeCells,
    stats: {
      activeCellsCount: safeCells.length,
      verifiedAlumniCount: Math.max(0, input.verifiedAlumniCount),
      publishedActivitiesCount: Math.max(0, input.publishedActivitiesCount),
    },
  };
}
