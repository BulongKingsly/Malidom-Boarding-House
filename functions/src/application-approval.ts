export interface CompetingApplicationCandidate {
  id: string;
  preferredRoom?: unknown;
  status?: unknown;
  numberOfOccupants?: unknown;
}

export interface RejectedCompetingApplication<T extends CompetingApplicationCandidate> {
  candidate: T;
  rejectionReason: string;
  smsMessage: string;
}

export interface SelectCompetingRejectionsOptions {
  approvedApplicationId: string;
  roomNumber: string;
  roomType: string;
  remainingSlots: number;
  extractRoomNumber: (preferredRoom: unknown) => string;
}

export function selectCompetingApplicationsToReject<T extends CompetingApplicationCandidate>(
  candidates: readonly T[],
  options: SelectCompetingRejectionsOptions
): Array<RejectedCompetingApplication<T>> {
  const {
    approvedApplicationId,
    roomNumber,
    roomType,
    remainingSlots,
    extractRoomNumber
  } = options;
  const safeRemainingSlots = Number.isFinite(remainingSlots)
    ? Math.max(0, Math.floor(remainingSlots))
    : 0;

  const results: Array<RejectedCompetingApplication<T>> = [];

  for (const candidate of candidates) {
    if (candidate.id === approvedApplicationId) {
      continue;
    }
    if (candidate.status !== 'Pending' && candidate.status !== 'Under Review') {
      continue;
    }
    if (extractRoomNumber(candidate.preferredRoom) !== roomNumber) {
      continue;
    }

    if (roomType !== 'Shared') {
      results.push({
        candidate,
        rejectionReason: `Room ${roomNumber} was assigned to another applicant.`,
        smsMessage: `Your application for Room ${roomNumber} was not approved because it was assigned to another applicant. You may apply for another available room.`
      });
      continue;
    }

    const rawOccupants = Number(candidate.numberOfOccupants ?? 1);
    const requestedOccupants = Number.isFinite(rawOccupants) && rawOccupants >= 1
      ? Math.floor(rawOccupants)
      : 1;

    if (safeRemainingSlots === 0) {
      results.push({
        candidate,
        rejectionReason: `Room ${roomNumber} has reached full occupancy capacity.`,
        smsMessage: `Your application for Room ${roomNumber} was not approved because the room is now full. You may apply for another available room.`
      });
    } else if (requestedOccupants > safeRemainingSlots) {
      results.push({
        candidate,
        rejectionReason: `Room ${roomNumber} no longer has enough available slots for ${requestedOccupants} occupant(s).`,
        smsMessage: `Your application for Room ${roomNumber} was not approved because the room no longer has enough slots. You may apply for another available room.`
      });
    }
  }

  return results;
}

function formatSmsRemark(raw: string | undefined, maxLength = 200): string {
  const cleaned = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return '';
  }
  const clipped = cleaned.length > maxLength
    ? `${cleaned.slice(0, maxLength - 3).trimEnd()}...`
    : cleaned;
  return /[.!?]$/.test(clipped) ? clipped : `${clipped}.`;
}

export function buildManualRejectionSms(reason: string, adminContactPhone?: string): string {
  const formattedReason = formatSmsRemark(reason);
  const contact = (adminContactPhone ?? '').trim();
  if (!formattedReason) {
    return contact
      ? `Your tenant application was not approved. Please contact the boarding house administrator at ${contact} for more information.`
      : 'Your tenant application was not approved. Please contact the boarding house administrator for more information.';
  }
  return contact
    ? `Your tenant application was not approved. Reason: ${formattedReason} Contact admin at ${contact} for details.`
    : `Your tenant application was not approved. Reason: ${formattedReason} Contact the boarding house admin for details.`;
}

export function buildApprovalSms(roomNumber: string, adminNote?: string): string {
  const formattedNote = formatSmsRemark(adminNote);
  if (!formattedNote) {
    return `Your application for Room ${roomNumber} was approved. Check your email for your password setup link. Please comply with onboarding within 3 days or your approval will be canceled and your account deleted.`;
  }
  return `Your application for Room ${roomNumber} was approved. Check your email to set up your password. Please comply within 3 days or your account will be deleted. Note: ${formattedNote}`;
}

export function buildStandbySms(roomNumber: string): string {
  return `Room ${roomNumber} is temporarily held for another approved applicant (3-day compliance window). Your application remains under review and we will notify you if the slot reopens.`;
}
