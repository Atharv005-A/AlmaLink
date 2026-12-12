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
}
