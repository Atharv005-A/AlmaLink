import { describe, it, expect } from "vitest";
import {
  escapeCsvCell,
  sanitizeSpreadsheetValue,
  serializeCsvRows,
  serializeExcelHtmlTable,
} from "../server/src/utils/report-export.js";
import { buildAlumniDirectoryWhere, matchesSkillQuery } from "../server/src/utils/alumni-query.js";

describe("Reports Export Serialization Helpers (Module 8)", () => {
  it("neutralizes leading spreadsheet formula triggers to prevent CSV formula injection", () => {
    expect(sanitizeSpreadsheetValue("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeSpreadsheetValue("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeSpreadsheetValue("-10+20")).toBe("'-10+20");
    expect(sanitizeSpreadsheetValue("@ADMIN")).toBe("'@ADMIN");
    expect(sanitizeSpreadsheetValue("Normal Text")).toBe("Normal Text");
  });

  it("escapes embedded double quotes and wraps CSV cells safely", () => {
    expect(escapeCsvCell('Senior "Tech" Lead, Pune')).toBe('"Senior ""Tech"" Lead, Pune"');
    expect(escapeCsvCell(null)).toBe('""');
  });

  it("serializes CSV documents with UTF-8 BOM and header + data lines", () => {
    const csv = serializeCsvRows(
      ["Alumni ID", "Name", "Points"],
      [
        [101, "Prithviraj Patil", 120],
        [102, "=MALICIOUS()", 45],
      ]
    );

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Alumni ID","Name","Points"');
    expect(csv).toContain('"101","Prithviraj Patil","120"');
    expect(csv).toContain('"102","\'=MALICIOUS()","45"');
  });

  it("escapes HTML tags and neutralizes formulas inside Excel HTML tables", () => {
    const xls = serializeExcelHtmlTable(
      "Directory <Export>",
      ["Name", "Notes"],
      [["Aarav", "<script>alert(1)</script> & =HYPERLINK()"]]
    );

    expect(xls.startsWith("\uFEFF<html>")).toBe(true);
    expect(xls).toContain("Directory &lt;Export&gt;");
    expect(xls).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; =HYPERLINK()");
    expect(xls).not.toContain("<script>");
  });
});

describe("Alumni Directory Query & Skill Filter Helpers (Module 2)", () => {
  it("builds Prisma filter conditions for program, status, batch, industry, format, and search", () => {
    const where = buildAlumniDirectoryWhere({
      program: "MCA",
      status: "VERIFIED",
      graduationYear: "2022",
      industry: "Information Technology",
      format: "Hybrid",
      search: "Persistent",
    } as Record<string, string>);

    expect(where.program).toBe("MCA");
    expect(where.verificationStatus).toBe("VERIFIED");
    expect(where.graduationYear).toBe(2022);
    expect(where.preferredFormat).toBe("Hybrid");
    expect(where.industry).toEqual({ contains: "Information Technology", mode: "insensitive" });
    expect(Array.isArray(where.OR)).toBe(true);
  });

  it("matches skills and expertise arrays case-insensitively", () => {
    expect(matchesSkillQuery(["React", "Node.js"], ["Cloud Architecture"], "react")).toBe(true);
    expect(matchesSkillQuery(["Python"], ["System Design"], "design")).toBe(true);
    expect(matchesSkillQuery(["Python"], ["Finance"], "kubernetes")).toBe(false);
    expect(matchesSkillQuery(["Python"], [], undefined)).toBe(true);
  });
});
