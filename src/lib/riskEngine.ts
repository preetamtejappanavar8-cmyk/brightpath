import { AttendanceRecord, RiskLevel } from '../types.ts';

export interface RiskEvaluationResult {
  attendancePercentage: number;
  consecutiveAbsences: number;
  recentAbsences14Days: number;
  lastAttendanceDate: string;
  riskCategory: RiskLevel;
  reasonForAlert: string;
  recommendedFollowUp: string;
}

/**
 * Transparent, attendance-rule-based student support indicator engine.
 * Never automatically labels a student as a dropout; flags patterns for staff review.
 */
export function evaluateStudentAttendanceRisk(
  records: AttendanceRecord[],
  fallbackLastDate = ''
): RiskEvaluationResult {
  if (records.length === 0) {
    return {
      attendancePercentage: 100,
      consecutiveAbsences: 0,
      recentAbsences14Days: 0,
      lastAttendanceDate: fallbackLastDate,
      riskCategory: 'Low Concern',
      reasonForAlert: 'No attendance sessions recorded yet; baseline continuity active.',
      recommendedFollowUp: 'Continue routine daily attendance tracking.',
    };
  }

  const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
  const total = sorted.length;
  const presentOrLeave = sorted.filter((r) => r.status === 'Present' || r.status === 'Leave').length;
  const presentOnly = sorted.filter((r) => r.status === 'Present').length;
  // Leave counts at 50% weight for continuity indicator, Present counts 100%, Absent 0%
  const weightedScore = presentOnly + (presentOrLeave - presentOnly) * 0.5;
  const attendancePercentage = Math.round((weightedScore / total) * 1000) / 10;

  // Compute trailing consecutive absences from most recent date backward
  let consecutiveAbsences = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    if (sorted[i].status === 'Absent') {
      consecutiveAbsences++;
    } else {
      break;
    }
  }

  const recentSlice = sorted.slice(-14);
  const recentAbsences14Days = recentSlice.filter((r) => r.status === 'Absent').length;

  // Check declining trend comparing earlier half vs recent half
  const midpoint = Math.floor(sorted.length / 2);
  let declineDelta = 0;
  if (sorted.length >= 6) {
    const earlier = sorted.slice(0, midpoint);
    const later = sorted.slice(midpoint);
    const earlyPct =
      (earlier.filter((r) => r.status === 'Present').length / Math.max(1, earlier.length)) * 100;
    const latePct =
      (later.filter((r) => r.status === 'Present').length / Math.max(1, later.length)) * 100;
    declineDelta = earlyPct - latePct;
  }

  const lastPresentRecord = [...sorted].reverse().find((r) => r.status === 'Present');
  const lastAttendanceDate =
    lastPresentRecord?.date || sorted[sorted.length - 1]?.date || fallbackLastDate;

  const reasons: string[] = [];
  if (attendancePercentage < 70) {
    reasons.push(`Attendance dropped to ${attendancePercentage.toFixed(1)}% (below 70% threshold)`);
  } else if (attendancePercentage < 85) {
    reasons.push(`Attendance at ${attendancePercentage.toFixed(1)}% (below 85% target)`);
  }

  if (consecutiveAbsences >= 3) {
    reasons.push(`${consecutiveAbsences} consecutive days absent`);
  } else if (consecutiveAbsences === 2) {
    reasons.push('2 consecutive absences recorded');
  }

  if (recentAbsences14Days >= 4) {
    reasons.push(`${recentAbsences14Days} absences within the last 14 school days`);
  }

  if (declineDelta >= 12) {
    reasons.push(`Downward attendance trend (-${declineDelta.toFixed(0)}% in recent sessions)`);
  }

  let riskCategory: RiskLevel = 'Low Concern';
  let recommendedFollowUp =
    'Routine monitoring; recognize consistent attendance during monthly review.';

  if (attendancePercentage < 70 || consecutiveAbsences >= 3 || recentAbsences14Days >= 5) {
    riskCategory = 'High Concern';
    recommendedFollowUp =
      'Prompt staff review required: assign counsellor case, contact parent/guardian within 24–48h, and arrange family check-in.';
  } else if (
    attendancePercentage < 85 ||
    consecutiveAbsences >= 2 ||
    recentAbsences14Days >= 3 ||
    declineDelta >= 12
  ) {
    riskCategory = 'Medium Concern';
    recommendedFollowUp =
      'Teacher check-in with student and preventive parent outreach within 5 school days.';
  } else if (reasons.length === 0) {
    reasons.push(`Regular attendance (${attendancePercentage.toFixed(1)}%) with no absence streaks.`);
  }

  return {
    attendancePercentage,
    consecutiveAbsences,
    recentAbsences14Days,
    lastAttendanceDate,
    riskCategory,
    reasonForAlert: reasons.join(' · '),
    recommendedFollowUp,
  };
}
