/**
 * Brevo (Sendinblue) Transactional Email Service
 * Handles transactional emails for password recovery and staff onboarding.
 * Falls back to structured development console logging when BREVO_API_KEY is not configured.
 */

interface SendEmailParams {
  toEmail: string;
  toName: string;
  subject: string;
  htmlContent: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatIstDateTime(isoOrDate: string | Date): string {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function formatIstDate(isoOrDate: string | Date): string {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export interface EventInvitationEmailParams {
  toEmail: string;
  toName: string;
  activityTitle: string;
  categoryName?: string;
  cellName?: string;
  startAt: string | Date;
  endAt: string | Date;
  venue: string;
  meetingLink?: string | null;
  expectedRole: string;
  responseDeadline: string | Date;
  pointsWeight: number;
  customMessage?: string | null;
  portalLink: string;
}

export interface EventAnnouncementEmailParams {
  toEmail: string;
  toName: string;
  activityTitle: string;
  description: string;
  categoryName?: string;
  cellName?: string;
  startAt: string | Date;
  endAt: string | Date;
  venue: string;
  meetingLink?: string | null;
  pointsWeight: number;
  portalLink: string;
}

export interface EventReminderEmailParams {
  toEmail: string;
  toName: string;
  activityTitle: string;
  cellName?: string;
  startAt: string | Date;
  venue: string;
  expectedRole: string;
  responseDeadline: string | Date;
  portalLink: string;
}

export type AwardCycleEmailEventType =
  | "NOMINATION_OPENED"
  | "NOMINATION_EXTENDED"
  | "NOMINATION_CLOSED"
  | "VOTING_OPENED"
  | "VOTING_EXTENDED"
  | "VOTING_CLOSED"
  | "WINNER_ANNOUNCED";

export interface AwardCycleEmailParams {
  toEmail: string;
  toName: string;
  cellName?: string | null;
  academicYear: string;
  eventType: AwardCycleEmailEventType;
  windowStartAt?: string | Date | null;
  windowEndAt?: string | Date | null;
  hodName: string;
  customMessage?: string | null;
  winnerName?: string | null;
  winnerCellName?: string | null;
  portalLink: string;
}

export class EmailService {
  private static getConfig() {
    const apiKey = (process.env.BREVO_API_KEY || "").trim();
    const senderEmail = (process.env.BREVO_SENDER_EMAIL || "alumni@imcc.mespune.in").trim();
    const senderName = (process.env.BREVO_SENDER_NAME || "MES IMCC AlmaLink").trim();
    return { apiKey, senderEmail, senderName };
  }

  /**
   * Dispatches a transactional email via Brevo REST API
   */
  static async sendEmail({
    toEmail,
    toName,
    subject,
    htmlContent,
  }: SendEmailParams): Promise<boolean> {
    const { apiKey, senderEmail, senderName } = this.getConfig();
    const isConfigured =
      Boolean(apiKey) && apiKey !== "placeholder_brevo_key" && apiKey !== "your_brevo_api_key";

    if (!isConfigured) {
      console.log(`\n📧 [EMAIL SIMULATION - Brevo API Key not provided]`);
      console.log(`   To: ${toName} <${toEmail}>`);
      console.log(`   Subject: ${subject}`);
      console.log(`   Sender: ${senderName} <${senderEmail}>`);
      console.log(`----------------------------------------------------------------`);
      return true;
    }

    try {
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": apiKey,
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: toEmail, name: toName }],
          subject,
          htmlContent,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[BREVO ERROR] Failed to send email to ${toEmail}:`, errorText);
        return false;
      }

      console.log(`✅ [BREVO] Email dispatched successfully to ${toEmail}`);
      return true;
    } catch (err) {
      console.error(`[BREVO ERROR] Network error while sending email:`, err);
      return false;
    }
  }

  /**
   * Dispatches a secure Password Reset email with branded HTML template
   */
  static async sendPasswordResetEmail(
    toEmail: string,
    toName: string,
    resetLink: string
  ): Promise<boolean> {
    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #161D2C; margin: 0; font-size: 24px;">MES IMCC AlmaLink</h2>
          <p style="color: #64748B; font-size: 13px; margin-top: 4px;">Alumni Management & Engagement Platform</p>
        </div>
        
        <h3 style="color: #1E293B; font-size: 18px;">Password Recovery Request</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">Hello ${toName},</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          We received a request to reset your password for your IMCC AlmaLink account. Click the button below to choose a new password:
        </p>
        
        <div style="text-align: center; margin: 28px 0;">
          <a href="${resetLink}" style="background-color: #5D5FEF; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
            Reset Password
          </a>
        </div>
        
        <p style="color: #64748B; font-size: 12px; line-height: 1.5;">
          This link will expire in <strong>1 hour</strong>. If you did not request this password reset, please ignore this email or contact <a href="mailto:alumni@imcc.mespune.in" style="color: #5D5FEF;">alumni@imcc.mespune.in</a>.
        </p>
        
        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          MES Institute of Management & Career Courses, Pune · Since 1983
        </p>
      </div>
    `;

    return this.sendEmail({
      toEmail,
      toName,
      subject: "Reset your IMCC AlmaLink Password",
      htmlContent,
    });
  }

  /**
   * Dispatches a Staff / Coordinator Onboarding Invitation email
   */
  static async sendStaffInvitationEmail(
    toEmail: string,
    toName: string,
    cellName: string,
    invitationLink: string
  ): Promise<boolean> {
    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #161D2C; margin: 0; font-size: 24px;">MES IMCC AlmaLink</h2>
          <p style="color: #64748B; font-size: 13px; margin-top: 4px;">Faculty & Cell Coordinator Portal</p>
        </div>
        
        <h3 style="color: #1E293B; font-size: 18px;">Welcome to AlmaLink</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">Dear ${toName},</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          You have been appointed as a Cell Coordinator for the <strong>${cellName}</strong> by the IMCC College Administration.
        </p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Please click the button below to set up your password and access your cell's workspace:
        </p>
        
        <div style="text-align: center; margin: 28px 0;">
          <a href="${invitationLink}" style="background-color: #5D5FEF; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
            Activate Staff Account
          </a>
        </div>
        
        <p style="color: #64748B; font-size: 12px; line-height: 1.5;">
          This link will remain active for 7 days. If you have questions, please reach out to Dr. Anjali Joshi or IT support.
        </p>
        
        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          MES Institute of Management & Career Courses, Pune · Since 1983
        </p>
      </div>
    `;

    return this.sendEmail({
      toEmail,
      toName,
      subject: "Invitation: Activate your IMCC AlmaLink Coordinator Account",
      htmlContent,
    });
  }

  /**
   * Dispatches an acknowledgment email when an alumnus registers
   */
  static async sendAlumniRegistrationReceivedEmail(
    toEmail: string,
    toName: string,
    referenceId: string
  ): Promise<boolean> {
    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #161D2C; margin: 0; font-size: 24px;">MES IMCC AlmaLink</h2>
          <p style="color: #64748B; font-size: 13px; margin-top: 4px;">Alumni Management & Engagement Platform</p>
        </div>
        
        <h3 style="color: #1E293B; font-size: 18px;">Registration Received — Verification Pending</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">Hello ${toName},</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Thank you for registering on MES IMCC AlmaLink. Your registration reference is <strong>${referenceId}</strong>.
        </p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Our administration is currently verifying your details against college records. Verification usually takes 2–3 working days. We will notify you once your account has been activated.
        </p>
        
        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          MES Institute of Management & Career Courses, Pune · Since 1983
        </p>
      </div>
    `;

    return this.sendEmail({
      toEmail,
      toName,
      subject: `Registration Received [Ref: ${referenceId}] - IMCC AlmaLink`,
      htmlContent,
    });
  }

  /**
   * Dispatches an approval notification when alumnus is verified by Admin
   */
  static async sendAlumniApprovedEmail(
    toEmail: string,
    toName: string,
    loginLink: string
  ): Promise<boolean> {
    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #161D2C; margin: 0; font-size: 24px;">MES IMCC AlmaLink</h2>
          <p style="color: #64748B; font-size: 13px; margin-top: 4px;">Alumni Portal Access Granted</p>
        </div>
        
        <h3 style="color: #1E293B; font-size: 18px;">Welcome to the IMCC Alumni Community!</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">Hello ${toName},</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Your alumni registration has been verified and approved by the college administration. You now have full access to AlmaLink.
        </p>
        
        <div style="text-align: center; margin: 28px 0;">
          <a href="${loginLink}" style="background-color: #5D5FEF; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
            Sign In to AlmaLink
          </a>
        </div>
        
        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          MES Institute of Management & Career Courses, Pune · Since 1983
        </p>
      </div>
    `;

    return this.sendEmail({
      toEmail,
      toName,
      subject: "Account Approved - Welcome to IMCC AlmaLink",
      htmlContent,
    });
  }

  /**
   * Dispatches a changes-requested notification
   */
  static async sendAlumniChangesRequestedEmail(
    toEmail: string,
    toName: string,
    changesNeeded: string,
    statusLink?: string
  ): Promise<boolean> {
    const safeName = escapeHtml(toName);
    const safeChanges = escapeHtml(changesNeeded);
    const actionButton = statusLink
      ? `
        <div style="text-align: center; margin: 24px 0;">
          <a href="${escapeHtml(statusLink)}" style="background-color: #5D5FEF; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
            Check Verification Status
          </a>
        </div>`
      : "";

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #161D2C; margin: 0; font-size: 24px;">MES IMCC AlmaLink</h2>
          <p style="color: #64748B; font-size: 13px; margin-top: 4px;">Alumni Verification Update</p>
        </div>
        
        <h3 style="color: #1E293B; font-size: 18px;">Action Required: Review Requested for your Alumni Account</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">Hello ${safeName},</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          During verification of your alumni registration, the administration requested the following review or clarification:
        </p>
        <div style="background-color: #F8FAFC; border-left: 4px solid #F59E0B; padding: 12px 16px; margin: 16px 0; border-radius: 4px; font-size: 14px; color: #334155;">
          ${safeChanges}
        </div>
        ${actionButton}
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          Please reply to this email or contact <a href="mailto:alumni@imcc.mespune.in" style="color: #5D5FEF;">alumni@imcc.mespune.in</a> with your updated details.
        </p>
        
        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          MES Institute of Management & Career Courses, Pune · Since 1983
        </p>
      </div>
    `;

    return this.sendEmail({
      toEmail,
      toName,
      subject: "Review Requested for your IMCC Alumni Account",
      htmlContent,
    });
  }

  /**
   * Dispatches a rejection notification
   */
  static async sendAlumniRejectedEmail(
    toEmail: string,
    toName: string,
    reason: string
  ): Promise<boolean> {
    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #161D2C; margin: 0; font-size: 24px;">MES IMCC AlmaLink</h2>
          <p style="color: #64748B; font-size: 13px; margin-top: 4px;">Alumni Verification Update</p>
        </div>
        
        <h3 style="color: #1E293B; font-size: 18px;">Registration Update</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">Hello ${toName},</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          We were unable to verify your alumni registration against IMCC college records.
        </p>
        <div style="background-color: #FEF2F2; border-left: 4px solid #EF4444; padding: 12px 16px; margin: 16px 0; border-radius: 4px; font-size: 14px; color: #991B1B;">
          <strong>Reason:</strong> ${reason}
        </div>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          If you believe this is in error, please contact the college administration at <a href="mailto:alumni@imcc.mespune.in" style="color: #5D5FEF;">alumni@imcc.mespune.in</a>.
        </p>
        
        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          MES Institute of Management & Career Courses, Pune · Since 1983
        </p>
      </div>
    `;

    return this.sendEmail({
      toEmail,
      toName,
      subject: "Update Regarding your IMCC Alumni Registration",
      htmlContent,
    });
  }

  /**
   * Dispatches a personalized event invitation email to a selected alumnus
   */
  static async sendEventInvitationEmail({
    toEmail,
    toName,
    activityTitle,
    categoryName,
    cellName,
    startAt,
    endAt,
    venue,
    meetingLink,
    expectedRole,
    responseDeadline,
    pointsWeight,
    customMessage,
    portalLink,
  }: EventInvitationEmailParams): Promise<boolean> {
    const safeName = escapeHtml(toName);
    const safeTitle = escapeHtml(activityTitle);
    const safeRole = escapeHtml(expectedRole);
    const safeVenue = escapeHtml(venue);
    const safeCell = escapeHtml(cellName || "MES IMCC Engagement Cell");
    const safeCategory = escapeHtml(categoryName || "Campus Event");
    const safeCustomMessage = customMessage?.trim()
      ? `<div style="background-color: #F8FAFC; border-left: 4px solid #5D5FEF; padding: 12px 16px; margin: 16px 0; border-radius: 4px; font-size: 14px; color: #334155;">${escapeHtml(customMessage.trim())}</div>`
      : "";
    const meetingRow = meetingLink
      ? `<p style="margin: 6px 0;"><strong>Meeting Link:</strong> <a href="${escapeHtml(meetingLink)}" style="color: #5D5FEF;">${escapeHtml(meetingLink)}</a></p>`
      : "";

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #161D2C; margin: 0; font-size: 24px;">MES IMCC AlmaLink</h2>
          <p style="color: #5D5FEF; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin-top: 6px;">${safeCategory} · ${safeCell}</p>
        </div>

        <h3 style="color: #1E293B; font-size: 18px; margin-bottom: 8px;">You're Invited: ${safeTitle}</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">Hello ${safeName},</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          You have been invited to participate as <strong>${safeRole}</strong> (+${pointsWeight} contribution points upon attendance).
        </p>
        ${safeCustomMessage}

        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 16px; margin: 20px 0; font-size: 13px; color: #334155; line-height: 1.5;">
          <p style="margin: 6px 0;"><strong>Starts:</strong> ${escapeHtml(formatIstDateTime(startAt))}</p>
          <p style="margin: 6px 0;"><strong>Ends:</strong> ${escapeHtml(formatIstDateTime(endAt))}</p>
          <p style="margin: 6px 0;"><strong>Venue:</strong> ${safeVenue}</p>
          ${meetingRow}
          <p style="margin: 6px 0;"><strong>RSVP By:</strong> ${escapeHtml(formatIstDate(responseDeadline))}</p>
        </div>

        <div style="text-align: center; margin: 28px 0;">
          <a href="${escapeHtml(portalLink)}" style="background-color: #5D5FEF; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
            Respond to Invitation
          </a>
        </div>

        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          MES Institute of Management & Career Courses, Pune · Since 1983
        </p>
      </div>
    `;

    return this.sendEmail({
      toEmail,
      toName,
      subject: `Invitation: ${activityTitle} — MES IMCC AlmaLink`,
      htmlContent,
    });
  }

  /**
   * Broadcasts an announcement email to all verified alumni when an event is published
   */
  static async sendEventPostedAnnouncementEmail({
    toEmail,
    toName,
    activityTitle,
    description,
    categoryName,
    cellName,
    startAt,
    endAt,
    venue,
    meetingLink,
    pointsWeight,
    portalLink,
  }: EventAnnouncementEmailParams): Promise<boolean> {
    const safeName = escapeHtml(toName);
    const safeTitle = escapeHtml(activityTitle);
    const safeDescription = escapeHtml(description);
    const safeVenue = escapeHtml(venue);
    const safeCell = escapeHtml(cellName || "MES IMCC Engagement Cell");
    const safeCategory = escapeHtml(categoryName || "Campus Event");
    const meetingRow = meetingLink
      ? `<p style="margin: 6px 0;"><strong>Meeting Link:</strong> <a href="${escapeHtml(meetingLink)}" style="color: #5D5FEF;">${escapeHtml(meetingLink)}</a></p>`
      : "";

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #161D2C; margin: 0; font-size: 24px;">MES IMCC AlmaLink</h2>
          <p style="color: #5D5FEF; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin-top: 6px;">New Event Posted · ${safeCell}</p>
        </div>

        <h3 style="color: #1E293B; font-size: 18px; margin-bottom: 8px;">${safeTitle}</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">Hello ${safeName},</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          A new <strong>${safeCategory}</strong> activity has been published on IMCC AlmaLink (${pointsWeight} contribution points).
        </p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          ${safeDescription}
        </p>

        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 16px; margin: 20px 0; font-size: 13px; color: #334155; line-height: 1.5;">
          <p style="margin: 6px 0;"><strong>Starts:</strong> ${escapeHtml(formatIstDateTime(startAt))}</p>
          <p style="margin: 6px 0;"><strong>Ends:</strong> ${escapeHtml(formatIstDateTime(endAt))}</p>
          <p style="margin: 6px 0;"><strong>Venue:</strong> ${safeVenue}</p>
          ${meetingRow}
        </div>

        <div style="text-align: center; margin: 28px 0;">
          <a href="${escapeHtml(portalLink)}" style="background-color: #5D5FEF; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
            Open Alumni Portal
          </a>
        </div>

        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          MES Institute of Management & Career Courses, Pune · Since 1983
        </p>
      </div>
    `;

    return this.sendEmail({
      toEmail,
      toName,
      subject: `New IMCC Event Posted: ${activityTitle}`,
      htmlContent,
    });
  }

  /**
   * Notifies Cell Coordinators / Staff on Award Nomination, Voting Window, and Result Announcement updates.
   */
  static async sendAwardCycleNotificationEmail({
    toEmail,
    toName,
    cellName,
    academicYear,
    eventType,
    windowStartAt,
    windowEndAt,
    hodName,
    customMessage,
    winnerName,
    winnerCellName,
    portalLink,
  }: AwardCycleEmailParams): Promise<boolean> {
    const safeName = escapeHtml(toName);
    const safeCell = escapeHtml(cellName || "Engagement Staff");
    const safeYear = escapeHtml(academicYear);
    const safeHod = escapeHtml(hodName);
    const safeWinner = escapeHtml(winnerName || "Award Winner");
    const safeWinnerCell = escapeHtml(winnerCellName || "IMCC Cell");
    const startLabel = windowStartAt ? escapeHtml(formatIstDate(windowStartAt)) : null;
    const endLabel = windowEndAt ? escapeHtml(formatIstDate(windowEndAt)) : null;

    const metaByEvent: Record<
      AwardCycleEmailEventType,
      { badge: string; heading: string; summary: string; subject: string; ctaLabel: string }
    > = {
      NOMINATION_OPENED: {
        badge: "Nomination Window Opened",
        heading: `Alumni Award Nominations Open (${safeYear})`,
        summary: `${safeHod} has opened the Annual Alumni Award nomination window. As a Cell Coordinator for ${safeCell}, you may nominate up to 3 eligible alumni for your cell during this window.`,
        subject: `Annual Awards (${academicYear}): Nomination Window Open`,
        ctaLabel: "Submit Cell Nominations",
      },
      NOMINATION_EXTENDED: {
        badge: "Nomination Deadline Extended",
        heading: `Nomination Deadline Extended (${safeYear})`,
        summary: `${safeHod} has extended the nomination closing date for Annual Alumni Awards (${safeYear}). Submit any remaining cell nominations before the revised deadline below.`,
        subject: `Annual Awards (${academicYear}): Nomination Deadline Extended`,
        ctaLabel: "Review & Nominate Alumni",
      },
      NOMINATION_CLOSED: {
        badge: "Nomination Window Closed",
        heading: `Nomination Window Closed (${safeYear})`,
        summary: `${safeHod} has closed the nomination window for ${safeYear}. Cell nomination submissions are now locked while the HOD finalizes finalists and prepares the voting window.`,
        subject: `Annual Awards (${academicYear}): Nomination Window Closed`,
        ctaLabel: "View Awards Status",
      },
      VOTING_OPENED: {
        badge: "Voting Window Opened",
        heading: `Alumni Award Voting Round Open (${safeYear})`,
        summary: `The nomination window has concluded and ${safeHod} has opened the blind staff voting window. Review the shortlisted finalists and cast your confidential vote within the voting dates below.`,
        subject: `Annual Awards (${academicYear}): Voting Window Open`,
        ctaLabel: "Cast Your Award Vote",
      },
      VOTING_EXTENDED: {
        badge: "Voting Deadline Extended",
        heading: `Voting Deadline Extended (${safeYear})`,
        summary: `${safeHod} has extended the voting closing date for Annual Alumni Awards (${safeYear}). If you have not voted yet, submit your confidential ballot before the revised closing date.`,
        subject: `Annual Awards (${academicYear}): Voting Deadline Extended`,
        ctaLabel: "Cast Your Award Vote",
      },
      VOTING_CLOSED: {
        badge: "Voting Window Closed",
        heading: `Voting Round Closed (${safeYear})`,
        summary: `${safeHod} has closed the staff voting window for ${safeYear}. Ballots are sealed while the HOD prepares the official winner announcement.`,
        subject: `Annual Awards (${academicYear}): Voting Round Closed`,
        ctaLabel: "View Awards Governance",
      },
      WINNER_ANNOUNCED: {
        badge: "Official Result Announced",
        heading: `${safeWinner} Named Alumni Contributor of the Year (${safeYear})`,
        summary: `${safeHod} has announced the official Annual Alumni Contributor of the Year (${safeYear}) winner: <strong>${safeWinner}</strong> (${safeWinnerCell}). Check the Leaderboard to view the winner spotlight and final tally.`,
        subject: `Annual Awards (${academicYear}): ${winnerName || "Winner"} Announced — Check Leaderboard`,
        ctaLabel: "Check Leaderboard",
      },
    };

    const meta = metaByEvent[eventType];
    const customNoteBlock = customMessage?.trim()
      ? `<div style="background-color: #EEF2FF; border-left: 3px solid #5D5FEF; padding: 12px 14px; border-radius: 6px; margin: 16px 0; color: #312E81; font-size: 13px; line-height: 1.5;">
           <strong>Note from HOD:</strong><br />${escapeHtml(customMessage.trim())}
         </div>`
      : "";

    const windowPeriod = eventType.startsWith("VOTING") ? "Voting" : "Nomination";
    const scheduleRows = [
      `<p style="margin: 6px 0;"><strong>Academic Year:</strong> ${safeYear}</p>`,
      startLabel
        ? `<p style="margin: 6px 0;"><strong>${windowPeriod} Start Date:</strong> ${startLabel}</p>`
        : "",
      endLabel
        ? `<p style="margin: 6px 0;"><strong>${windowPeriod} Closing Date:</strong> ${endLabel}</p>`
        : "",
      eventType === "WINNER_ANNOUNCED"
        ? `<p style="margin: 6px 0;"><strong>Winning Alumnus:</strong> ${safeWinner} (${safeWinnerCell})</p>`
        : `<p style="margin: 6px 0;"><strong>Role / Cell:</strong> ${safeCell}</p>`,
    ]
      .filter(Boolean)
      .join("");

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #161D2C; margin: 0; font-size: 24px;">MES IMCC AlmaLink</h2>
          <p style="color: #5D5FEF; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin-top: 6px;">${meta.badge}</p>
        </div>

        <h3 style="color: #1E293B; font-size: 18px; margin-bottom: 8px;">${meta.heading}</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">Hello ${safeName},</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">${meta.summary}</p>

        ${customNoteBlock}

        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 16px; margin: 20px 0; font-size: 13px; color: #334155; line-height: 1.5;">
          ${scheduleRows}
        </div>

        <div style="text-align: center; margin: 28px 0;">
          <a href="${escapeHtml(portalLink)}" style="background-color: #5D5FEF; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
            ${meta.ctaLabel}
          </a>
        </div>

        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          MES Institute of Management & Career Courses, Pune · Since 1983
        </p>
      </div>
    `;

    return this.sendEmail({
      toEmail,
      toName,
      subject: meta.subject,
      htmlContent,
    });
  }

  /**
   * Sends a gentle RSVP reminder email for a pending event invitation
   */
  static async sendEventReminderEmail({
    toEmail,
    toName,
    activityTitle,
    cellName,
    startAt,
    venue,
    expectedRole,
    responseDeadline,
    portalLink,
  }: EventReminderEmailParams): Promise<boolean> {
    const safeName = escapeHtml(toName);
    const safeTitle = escapeHtml(activityTitle);
    const safeCell = escapeHtml(cellName || "MES IMCC Engagement Cell");
    const safeRole = escapeHtml(expectedRole);
    const safeVenue = escapeHtml(venue);

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 12px; background: #ffffff;">
        <div style="text-align: center; margin-bottom: 24px;">
          <h2 style="color: #161D2C; margin: 0; font-size: 24px;">MES IMCC AlmaLink</h2>
          <p style="color: #D97706; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; margin-top: 6px;">RSVP Reminder · ${safeCell}</p>
        </div>

        <h3 style="color: #1E293B; font-size: 18px; margin-bottom: 8px;">Reminder: ${safeTitle}</h3>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">Hello ${safeName},</p>
        <p style="color: #475569; font-size: 14px; line-height: 1.6;">
          This is a friendly reminder regarding your invitation as <strong>${safeRole}</strong>. Please let the cell coordinator know your availability before <strong>${escapeHtml(formatIstDate(responseDeadline))}</strong>.
        </p>

        <div style="background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; padding: 16px; margin: 20px 0; font-size: 13px; color: #334155; line-height: 1.5;">
          <p style="margin: 6px 0;"><strong>Event Starts:</strong> ${escapeHtml(formatIstDateTime(startAt))}</p>
          <p style="margin: 6px 0;"><strong>Venue:</strong> ${safeVenue}</p>
          <p style="margin: 6px 0;"><strong>RSVP Deadline:</strong> ${escapeHtml(formatIstDate(responseDeadline))}</p>
        </div>

        <div style="text-align: center; margin: 28px 0;">
          <a href="${escapeHtml(portalLink)}" style="background-color: #5D5FEF; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-weight: 600; font-size: 14px; display: inline-block;">
            Respond Now
          </a>
        </div>

        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 24px 0;" />
        <p style="color: #94A3B8; font-size: 11px; text-align: center; margin: 0;">
          MES Institute of Management & Career Courses, Pune · Since 1983
        </p>
      </div>
    `;

    return this.sendEmail({
      toEmail,
      toName,
      subject: `RSVP Reminder: ${activityTitle} — MES IMCC AlmaLink`,
      htmlContent,
    });
  }
}
