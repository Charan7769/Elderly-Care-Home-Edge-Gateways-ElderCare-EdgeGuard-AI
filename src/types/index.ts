export type UserRole = 'admin' | 'nurse_floor_2' | 'nurse_floor_3' | 'family_member';

export type ActivityState = 'resting' | 'walking' | 'sitting' | 'rapid_movement' | 'immobility' | 'suspected_fall';

export type DeviceStatus = 'active' | 'degraded' | 'disconnected';

export interface Resident {
  id: string; // e.g. "RES-8492"
  alias: string; // e.g. "Resident R-84"
  floor: 1 | 2 | 3;
  floorName: string;
  roomCoarse: string; // "Floor 2 - East Wing Dayroom"
  roomPrecise: {
    roomNumber: string;
    zone: string;
    coordinates: string;
  };
  ageRange: string; // "80-84"
  wearableId: string; // "DEV-W9102"
  gatewayId: string; // "GW-BETA-FL2"
  deviceStatus: DeviceStatus;
  activityState: ActivityState;
  heartRate: number; // simulated bpm
  battery: number; // 0-100%
  signalRssi: number; // -45 to -90 dBm
  lastSeen: string; // ISO
  fallRiskLevel: 'low' | 'moderate' | 'high';
  emergencyContactAlias: string;
  mobilityScore: number; // 0-100
  emergencyUnlocked: boolean;
  emergencyUnlockedAt?: string;
  emergencyUnlockedBy?: string;
}

export interface FallEvent {
  id: string;
  residentId: string;
  residentAlias: string;
  floor: 1 | 2 | 3;
  timestamp: string;
  type: 'suspected_fall' | 'trip_stumble' | 'prolonged_inactivity' | 'rapid_impact';
  status: 'unreviewed' | 'acknowledged' | 'nurse_dispatched' | 'false_alarm' | 'resolved';
  peakAccelerationG: number;
  impactForceN: number;
  immobilityDurationSec: number;
  confidenceScore: number;
  gatewayId: string;
  cryptographicSignature: string;
  signatureVerified: boolean;
  roomCoarse: string;
  roomPrecise?: string;
  notes: string;
  encryptedDataToken: string; // for SSE demonstration
}

export interface Gateway {
  id: string;
  name: string;
  floor: 1 | 2 | 3;
  status: 'healthy' | 'offline' | 'degraded';
  connectedDevices: number;
  eventsProcessedToday: number;
  queuedEventsCount: number;
  firmwareVersion: string;
  pufFingerprint: string;
  lastHeartbeat: string;
}

export interface FamilyShare {
  id: string;
  residentId: string;
  residentAlias: string;
  recipientEmail: string;
  grantedBy: string;
  createdAt: string;
  expiresAt: string;
  isRevoked: boolean;
  summarySnippet: string;
  accessCount: number;
  preCiphertextToken: string;
  accessHistory: Array<{
    accessedAt: string;
    ipMasked: string;
    userAgent: string;
  }>;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  severity: 'info' | 'warning' | 'critical' | 'security_alert';
  category: 'access_control' | 'cryptography' | 'fall_detection' | 'emergency_breakglass' | 'floor_transfer' | 'gateway_telemetry' | 'family_sharing';
  action: string;
  actor: string;
  details: string;
  previousHash: string;
  entryHash: string;
}

export interface FloorTransferTicket {
  ticketId: string;
  residentId: string;
  fromFloor: number;
  toFloor: number;
  authorizedBy: string;
  issuedAt: string;
  expiresAt: string;
  signature: string;
  status: 'pending' | 'executed' | 'revoked';
}

export interface SystemSettings {
  accelerationThresholdG: number; // default 2.8
  impactWindowMs: number; // default 250
  immobilityDurationThresholdSec: number; // default 15
  gatewayOfflineMode: boolean;
  simulationTickSpeed: number; // in seconds
}

export interface TelemetryPacket {
  messageId?: string;
  deviceId: string;
  residentId: string;
  floor: 1 | 2 | 3;
  timestamp: string;
  accelerometer: {
    x: number;
    y: number;
    z: number;
    mag: number;
  };
  gyro: {
    pitch: number;
    roll: number;
  };
  battery: number;
  rssi: number;
  sequenceNumber: number;
  signature: string;
}

export interface AISummaryResponse {
  executiveSummary: string;
  detectedPatterns: string[];
  riskAssessment: 'low' | 'moderate' | 'elevated' | 'critical';
  uncertainties: string[];
  humanReviewRecommendations: string[];
  disclaimer: string;
  sourceEventCount: number;
  generatedAt: string;
  isFallback: boolean;
}
