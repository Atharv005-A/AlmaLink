import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { EmailService } from "../server/src/services/email.service.js";

describe("Brevo Transactional Email Service", () => {
  beforeEach(() => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("simulates email dispatch without calling Brevo API when BREVO_API_KEY is unset or placeholder", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("BREVO_API_KEY", "");

    const simulated = await EmailService.sendEventInvitationEmail({
      toEmail: "alumnus@example.com",
      toName: "Alumni Member",
      activityTitle: "Cloud Architecture Talk",
      categoryName: "Guest Lecture",
      cellName: "Tech Cell",
      startAt: "2026-12-12T10:00:00.000Z",
      endAt: "2026-12-12T12:00:00.000Z",
      venue: "IMCC Auditorium",
      expectedRole: "Keynote Speaker",
      responseDeadline: "2026-12-10",
      pointsWeight: 20,
      customMessage: "Looking forward to hosting you.",
      portalLink: "http://localhost:5173/alumni/invitations",
    });

    expect(simulated).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();

    vi.stubEnv("BREVO_API_KEY", "your_brevo_api_key");
    const placeholderResult = await EmailService.sendAlumniApprovedEmail(
      "alumnus@example.com",
      "Alumni Member",
      "http://localhost:5173/login"
    );
    expect(placeholderResult).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("dispatches verification acceptance, review requested, invitation, and event announcement via Brevo when configured", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      text: async () => "",
    });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("BREVO_API_KEY", "xkeysib-live-test-key");
    vi.stubEnv("BREVO_SENDER_EMAIL", "alumni@imcc.mespune.in");
    vi.stubEnv("BREVO_SENDER_NAME", "MES IMCC AlmaLink");

    await EmailService.sendAlumniApprovedEmail(
      "approved@example.com",
      "Approved Alumnus",
      "http://localhost:5173/login"
    );
    await EmailService.sendAlumniChangesRequestedEmail(
      "review@example.com",
      "Review Alumnus",
      "Please clarify <script>batch</script> enrollment number",
      "http://localhost:5173/alumni/pending"
    );
    await EmailService.sendEventInvitationEmail({
      toEmail: "invited@example.com",
      toName: "Invited Speaker",
      activityTitle: "DevOps Bootcamp",
      startAt: "2026-12-15T10:00:00.000Z",
      endAt: "2026-12-15T13:00:00.000Z",
      venue: "Seminar Hall",
      expectedRole: "Guest Speaker",
      responseDeadline: "2026-12-14",
      pointsWeight: 15,
      portalLink: "http://localhost:5173/alumni/invitations",
    });
    await EmailService.sendEventPostedAnnouncementEmail({
      toEmail: "broadcast@example.com",
      toName: "All Alumni",
      activityTitle: "Annual Alumni Meet",
      description: "Join campus alumni networking evening.",
      startAt: "2026-12-20T11:00:00.000Z",
      endAt: "2026-12-20T15:00:00.000Z",
      venue: "Main Campus",
      pointsWeight: 10,
      portalLink: "http://localhost:5173/alumni/home",
    });

    expect(fetchMock).toHaveBeenCalledTimes(4);
    for (const call of fetchMock.mock.calls) {
      expect(call[0]).toBe("https://api.brevo.com/v3/smtp/email");
      expect(call[1]?.headers?.["api-key"]).toBe("xkeysib-live-test-key");
    }

    const reviewBody = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(reviewBody.subject).toContain("Review Requested");
    expect(reviewBody.htmlContent).toContain("&lt;script&gt;batch&lt;/script&gt;");
    expect(reviewBody.htmlContent).toContain("http://localhost:5173/alumni/pending");

    const inviteBody = JSON.parse(fetchMock.mock.calls[2][1].body as string);
    expect(inviteBody.subject).toContain("Invitation: DevOps Bootcamp");

    const postBody = JSON.parse(fetchMock.mock.calls[3][1].body as string);
    expect(postBody.subject).toContain("New IMCC Event Posted: Annual Alumni Meet");

    await EmailService.sendEventReminderEmail({
      toEmail: "pending@example.com",
      toName: "Pending Alumnus",
      activityTitle: "Mock Interview Drive",
      cellName: "Placement Cell",
      startAt: "2026-12-22T10:00:00.000Z",
      venue: "IMCC Seminar Hall",
      expectedRole: "Interview Panelist",
      responseDeadline: "2026-12-19",
      portalLink: "http://localhost:5173/alumni/invitations",
    });

    expect(fetchMock).toHaveBeenCalledTimes(5);
    const reminderBody = JSON.parse(fetchMock.mock.calls[4][1].body as string);
    expect(reminderBody.subject).toContain("RSVP Reminder: Mock Interview Drive");
  });
});
