import { Resident, FallEvent, FamilyShare, AuditLog, FloorTransferTicket, UserRole, SystemSettings } from '../src/types/index.ts';
import { computeAuditEntryHash, sha256Hash, signPayloadECDSA, verifyPayloadSignatureECDSA, encryptAesGcm, verifyAuditLogChain, ChainVerificationResult } from './cryptoUtils.ts';

export class AppDataStore {
  public residents: Resident[] = [];
  public fallEvents: FallEvent[] = [];
  public familyShares: FamilyShare[] = [];
  public auditLogs: AuditLog[] = [];
  public floorTransferTickets: FloorTransferTicket[] = [];
  public currentRole: UserRole = 'admin';
  public settings: SystemSettings = {
    accelerationThresholdG: 2.8,
    impactWindowMs: 250,
    immobilityDurationThresholdSec: 15,
    gatewayOfflineMode: false,
    simulationTickSpeed: 4,
  };

  private latestAuditHash = '0000000000000000000000000000000000000000000000000000000000000000';

  constructor() {
    this.seedInitialData();
  }

  private seedInitialData() {
    // 12 Fictional Residents distributed across Floor 1 (Memory Care), Floor 2 (Assisted Living), Floor 3 (Independent Living)
    this.residents = [
      // FLOOR 1 (Memory Care)
      {
        id: 'RES-8492-F1',
        alias: 'Resident R-84 (Eleanor V.)',
        floor: 1,
        floorName: 'Floor 1 - Memory Care',
        roomCoarse: 'East Courtyard Hall',
        roomPrecise: {
          roomNumber: 'Suite 104',
          zone: 'Sunroom Bay Window',
          coordinates: '42.3601 N, 71.0589 W [Beacon B1-Z4]'
        },
        ageRange: '84-88',
        wearableId: 'DEV-W9101',
        gatewayId: 'GW-ALPHA-FL1',
        deviceStatus: 'active',
        activityState: 'resting',
        heartRate: 72,
        battery: 91,
        signalRssi: -58,
        lastSeen: new Date(Date.now() - 45000).toISOString(),
        fallRiskLevel: 'high',
        emergencyContactAlias: 'Daughter (Dr. K. Vance - Guardian)',
        mobilityScore: 48,
        emergencyUnlocked: false,
      },
      {
        id: 'RES-8493-F1',
        alias: 'Resident R-85 (Arthur M.)',
        floor: 1,
        floorName: 'Floor 1 - Memory Care',
        roomCoarse: 'Sensory Garden West',
        roomPrecise: {
          roomNumber: 'Suite 108',
          zone: 'Garden Gazebo Chair #2',
          coordinates: '42.3603 N, 71.0592 W [Beacon B1-G2]'
        },
        ageRange: '80-84',
        wearableId: 'DEV-W9102',
        gatewayId: 'GW-ALPHA-FL1',
        deviceStatus: 'active',
        activityState: 'walking',
        heartRate: 84,
        battery: 78,
        signalRssi: -64,
        lastSeen: new Date(Date.now() - 15000).toISOString(),
        fallRiskLevel: 'high',
        emergencyContactAlias: 'Son (Marcus M. - Power of Attorney)',
        mobilityScore: 52,
        emergencyUnlocked: false,
      },
      {
        id: 'RES-8494-F1',
        alias: 'Resident R-86 (Clara B.)',
        floor: 1,
        floorName: 'Floor 1 - Memory Care',
        roomCoarse: 'Dining Pavilion A',
        roomPrecise: {
          roomNumber: 'Suite 112',
          zone: 'Dining Table 4',
          coordinates: '42.3602 N, 71.0585 W [Beacon B1-D4]'
        },
        ageRange: '88-92',
        wearableId: 'DEV-W9103',
        gatewayId: 'GW-ALPHA-FL1',
        deviceStatus: 'active',
        activityState: 'sitting',
        heartRate: 68,
        battery: 85,
        signalRssi: -52,
        lastSeen: new Date(Date.now() - 80000).toISOString(),
        fallRiskLevel: 'moderate',
        emergencyContactAlias: 'Niece (Sarah B.)',
        mobilityScore: 61,
        emergencyUnlocked: false,
      },
      {
        id: 'RES-8495-F1',
        alias: 'Resident R-87 (Harold T.)',
        floor: 1,
        floorName: 'Floor 1 - Memory Care',
        roomCoarse: 'Quiet Therapy Nook',
        roomPrecise: {
          roomNumber: 'Suite 116',
          zone: 'Recliner #1',
          coordinates: '42.3604 N, 71.0587 W [Beacon B1-T1]'
        },
        ageRange: '78-82',
        wearableId: 'DEV-W9104',
        gatewayId: 'GW-ALPHA-FL1',
        deviceStatus: 'active',
        activityState: 'resting',
        heartRate: 70,
        battery: 64,
        signalRssi: -71,
        lastSeen: new Date(Date.now() - 120000).toISOString(),
        fallRiskLevel: 'high',
        emergencyContactAlias: 'Son (Thomas T.)',
        mobilityScore: 42,
        emergencyUnlocked: false,
      },

      // FLOOR 2 (Assisted Living)
      {
        id: 'RES-3108-F2',
        alias: 'Resident R-31 (Margaret H.)',
        floor: 2,
        floorName: 'Floor 2 - Assisted Living',
        roomCoarse: 'Central Activity Lounge',
        roomPrecise: {
          roomNumber: 'Room 204',
          zone: 'Corner Reading Desk',
          coordinates: '42.3605 N, 71.0590 W [Beacon B2-L3]'
        },
        ageRange: '76-80',
        wearableId: 'DEV-W9105',
        gatewayId: 'GW-BETA-FL2',
        deviceStatus: 'active',
        activityState: 'walking',
        heartRate: 79,
        battery: 92,
        signalRssi: -48,
        lastSeen: new Date(Date.now() - 22000).toISOString(),
        fallRiskLevel: 'moderate',
        emergencyContactAlias: 'Daughter (Evelyn H. - Primary)',
        mobilityScore: 74,
        emergencyUnlocked: false,
      },
      {
        id: 'RES-3109-F2',
        alias: 'Resident R-32 (George W.)',
        floor: 2,
        floorName: 'Floor 2 - Assisted Living',
        roomCoarse: 'West Wing Corridor',
        roomPrecise: {
          roomNumber: 'Room 208',
          zone: 'Hallway Station 2',
          coordinates: '42.3607 N, 71.0594 W [Beacon B2-W2]'
        },
        ageRange: '82-86',
        wearableId: 'DEV-W9106',
        gatewayId: 'GW-BETA-FL2',
        deviceStatus: 'active',
        activityState: 'sitting',
        heartRate: 74,
        battery: 88,
        signalRssi: -55,
        lastSeen: new Date(Date.now() - 50000).toISOString(),
        fallRiskLevel: 'moderate',
        emergencyContactAlias: 'Son (Robert W.)',
        mobilityScore: 66,
        emergencyUnlocked: false,
      },
      {
        id: 'RES-3110-F2',
        alias: 'Resident R-33 (Dorothy K.)',
        floor: 2,
        floorName: 'Floor 2 - Assisted Living',
        roomCoarse: 'Dining Terrace B',
        roomPrecise: {
          roomNumber: 'Room 212',
          zone: 'Terrace Window Seating',
          coordinates: '42.3606 N, 71.0588 W [Beacon B2-T5]'
        },
        ageRange: '74-78',
        wearableId: 'DEV-W9107',
        gatewayId: 'GW-BETA-FL2',
        deviceStatus: 'active',
        activityState: 'resting',
        heartRate: 66,
        battery: 70,
        signalRssi: -62,
        lastSeen: new Date(Date.now() - 95000).toISOString(),
        fallRiskLevel: 'low',
        emergencyContactAlias: 'Son (Daniel K.)',
        mobilityScore: 82,
        emergencyUnlocked: false,
      },
      {
        id: 'RES-3111-F2',
        alias: 'Resident R-34 (Walter F.)',
        floor: 2,
        floorName: 'Floor 2 - Assisted Living',
        roomCoarse: 'Physiotherapy Suite',
        roomPrecise: {
          roomNumber: 'Room 216',
          zone: 'Parallel Bars Track',
          coordinates: '42.3608 N, 71.0591 W [Beacon B2-P1]'
        },
        ageRange: '80-84',
        wearableId: 'DEV-W9108',
        gatewayId: 'GW-BETA-FL2',
        deviceStatus: 'active',
        activityState: 'walking',
        heartRate: 91,
        battery: 81,
        signalRssi: -51,
        lastSeen: new Date(Date.now() - 10000).toISOString(),
        fallRiskLevel: 'high',
        emergencyContactAlias: 'Daughter (Rachel F.)',
        mobilityScore: 58,
        emergencyUnlocked: false,
      },

      // FLOOR 3 (Independent Living)
      {
        id: 'RES-7941-F3',
        alias: 'Resident R-79 (Beatrice S.)',
        floor: 3,
        floorName: 'Floor 3 - Independent Living',
        roomCoarse: 'Skyline Library',
        roomPrecise: {
          roomNumber: 'Apt 302',
          zone: 'Reading Armchair 1',
          coordinates: '42.3610 N, 71.0589 W [Beacon B3-L1]'
        },
        ageRange: '72-76',
        wearableId: 'DEV-W9109',
        gatewayId: 'GW-GAMMA-FL3',
        deviceStatus: 'active',
        activityState: 'sitting',
        heartRate: 65,
        battery: 95,
        signalRssi: -42,
        lastSeen: new Date(Date.now() - 30000).toISOString(),
        fallRiskLevel: 'low',
        emergencyContactAlias: 'Granddaughter (Chloe S.)',
        mobilityScore: 88,
        emergencyUnlocked: false,
      },
      {
        id: 'RES-7942-F3',
        alias: 'Resident R-80 (Edward C.)',
        floor: 3,
        floorName: 'Floor 3 - Independent Living',
        roomCoarse: 'Billiards & Hobby Salon',
        roomPrecise: {
          roomNumber: 'Apt 306',
          zone: 'Craft Station B',
          coordinates: '42.3612 N, 71.0593 W [Beacon B3-C3]'
        },
        ageRange: '75-79',
        wearableId: 'DEV-W9110',
        gatewayId: 'GW-GAMMA-FL3',
        deviceStatus: 'active',
        activityState: 'walking',
        heartRate: 78,
        battery: 84,
        signalRssi: -57,
        lastSeen: new Date(Date.now() - 60000).toISOString(),
        fallRiskLevel: 'low',
        emergencyContactAlias: 'Son (Julian C.)',
        mobilityScore: 85,
        emergencyUnlocked: false,
      },
      {
        id: 'RES-7943-F3',
        alias: 'Resident R-81 (Grace N.)',
        floor: 3,
        floorName: 'Floor 3 - Independent Living',
        roomCoarse: 'North Observatory Deck',
        roomPrecise: {
          roomNumber: 'Apt 310',
          zone: 'Deck Bench #3',
          coordinates: '42.3611 N, 71.0586 W [Beacon B3-O2]'
        },
        ageRange: '70-74',
        wearableId: 'DEV-W9111',
        gatewayId: 'GW-GAMMA-FL3',
        deviceStatus: 'active',
        activityState: 'walking',
        heartRate: 75,
        battery: 79,
        signalRssi: -60,
        lastSeen: new Date(Date.now() - 40000).toISOString(),
        fallRiskLevel: 'moderate',
        emergencyContactAlias: 'Brother (Jonathan N.)',
        mobilityScore: 78,
        emergencyUnlocked: false,
      },
      {
        id: 'RES-7944-F3',
        alias: 'Resident R-82 (Frank P.)',
        floor: 3,
        floorName: 'Floor 3 - Independent Living',
        roomCoarse: 'Private Suite 314',
        roomPrecise: {
          roomNumber: 'Apt 314',
          zone: 'Living Room Sofa',
          coordinates: '42.3614 N, 71.0590 W [Beacon B3-S4]'
        },
        ageRange: '77-81',
        wearableId: 'DEV-W9112',
        gatewayId: 'GW-GAMMA-FL3',
        deviceStatus: 'active',
        activityState: 'resting',
        heartRate: 64,
        battery: 89,
        signalRssi: -50,
        lastSeen: new Date(Date.now() - 110000).toISOString(),
        fallRiskLevel: 'low',
        emergencyContactAlias: 'Daughter (Maria P.)',
        mobilityScore: 80,
        emergencyUnlocked: false,
      },
    ];

    // Initial Recent Fall Events
    this.fallEvents = [
      {
        id: 'EVT-FALL-2026-081',
        residentId: 'RES-8492-F1',
        residentAlias: 'Resident R-84 (Eleanor V.)',
        floor: 1,
        timestamp: new Date(Date.now() - 3600000 * 2.5).toISOString(),
        type: 'suspected_fall',
        status: 'acknowledged',
        peakAccelerationG: 3.42,
        impactForceN: 586,
        immobilityDurationSec: 18.4,
        confidenceScore: 0.94,
        gatewayId: 'GW-ALPHA-FL1',
        cryptographicSignature: signPayloadECDSA('EVT-FALL-2026-081|RES-8492-F1|suspected_fall|3.42'),
        signatureVerified: true,
        roomCoarse: 'Floor 1 - East Courtyard Hall',
        notes: 'High deceleration vector detected followed by 18.4s zero kinetic variation.',
        encryptedDataToken: `SSE-TK-${sha256Hash('EVT-FALL-2026-081').slice(0, 16)}`,
      },
      {
        id: 'EVT-FALL-2026-082',
        residentId: 'RES-3111-F2',
        residentAlias: 'Resident R-34 (Walter F.)',
        floor: 2,
        timestamp: new Date(Date.now() - 3600000 * 6.2).toISOString(),
        type: 'trip_stumble',
        status: 'nurse_dispatched',
        peakAccelerationG: 2.15,
        impactForceN: 368,
        immobilityDurationSec: 3.1,
        confidenceScore: 0.68,
        gatewayId: 'GW-BETA-FL2',
        cryptographicSignature: signPayloadECDSA('EVT-FALL-2026-082|RES-3111-F2|trip_stumble|2.15'),
        signatureVerified: true,
        roomCoarse: 'Floor 2 - Physiotherapy Suite',
        notes: 'Tripping pattern while navigating parallel bars. Staff assisted upright recovery.',
        encryptedDataToken: `SSE-TK-${sha256Hash('EVT-FALL-2026-082').slice(0, 16)}`,
      },
      {
        id: 'EVT-FALL-2026-083',
        residentId: 'RES-8495-F1',
        residentAlias: 'Resident R-87 (Harold T.)',
        floor: 1,
        timestamp: new Date(Date.now() - 3600000 * 9.1).toISOString(),
        type: 'prolonged_inactivity',
        status: 'resolved',
        peakAccelerationG: 1.12,
        impactForceN: 192,
        immobilityDurationSec: 32.0,
        confidenceScore: 0.88,
        gatewayId: 'GW-ALPHA-FL1',
        cryptographicSignature: signPayloadECDSA('EVT-FALL-2026-083|RES-8495-F1|prolonged_inactivity|1.12'),
        signatureVerified: true,
        roomCoarse: 'Floor 1 - Quiet Therapy Nook',
        notes: 'Motionless resting for over 32 minutes outside sleep schedule. Vital signs stable.',
        encryptedDataToken: `SSE-TK-${sha256Hash('EVT-FALL-2026-083').slice(0, 16)}`,
      },
    ];

    // Seed Initial Family Share
    this.familyShares = [
      {
        id: 'SHARE-F2-901',
        residentId: 'RES-3108-F2',
        residentAlias: 'Resident R-31 (Margaret H.)',
        recipientEmail: 'evelyn.h.family@eldercare.local',
        grantedBy: 'Nurse Jessica T. (Floor 2 Station)',
        createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
        expiresAt: new Date(Date.now() + 3600000 * 36).toISOString(),
        isRevoked: false,
        summarySnippet: 'Daily mobility is high (84%). Safe gait recorded during morning courtyard stroll. No gait anomalies or fall alerts detected today.',
        accessCount: 4,
        preCiphertextToken: 'PRE-TOK-B2C84A19',
        accessHistory: [
          {
            accessedAt: new Date(Date.now() - 3600000 * 2).toISOString(),
            ipMasked: '198.51.100.xx',
            userAgent: 'Mobile Safari / iOS 17.4',
          },
        ],
      },
    ];

    // Seed Tamper-Evident Audit Log with Merkle Hash Chain
    const initialLogEntries: Array<{
      severity: 'info' | 'warning' | 'critical' | 'security_alert';
      category: 'access_control' | 'cryptography' | 'fall_detection' | 'emergency_breakglass' | 'floor_transfer' | 'gateway_telemetry' | 'family_sharing';
      action: string;
      actor: string;
      details: string;
      timestamp: string;
    }> = [
      {
        timestamp: new Date(Date.now() - 3600000 * 14).toISOString(),
        severity: 'info',
        category: 'gateway_telemetry',
        action: 'GATEWAY_CLUSTER_SYNC',
        actor: 'SYS_DAEMON_EDGE',
        details: 'Gateways GW-ALPHA-FL1, GW-BETA-FL2, GW-GAMMA-FL3 synchronized ECDSA roots and PUF enrollments.',
      },
      {
        timestamp: new Date(Date.now() - 3600000 * 12).toISOString(),
        severity: 'info',
        category: 'family_sharing',
        action: 'FAMILY_SHARE_CREATED',
        actor: 'Nurse Jessica T. (nurse_floor_2)',
        details: 'Created short-lived PRE token for Resident R-31 granted to evelyn.h.family@eldercare.local (Expires in 48h).',
      },
      {
        timestamp: new Date(Date.now() - 3600000 * 7).toISOString(),
        severity: 'warning',
        category: 'access_control',
        action: 'ACCESS_POLICY_DENIED',
        actor: 'Nurse Marcus D. (nurse_floor_3)',
        details: 'Server blocked access attempt to raw telemetry for Resident R-84 on Floor 1. (Policy Violation: Nurse Floor3 cannot query Floor 1).',
      },
      {
        timestamp: new Date(Date.now() - 3600000 * 2.5).toISOString(),
        severity: 'critical',
        category: 'fall_detection',
        action: 'SUSPECTED_FALL_DISPATCH',
        actor: 'GW-ALPHA-FL1',
        details: 'Suspected fall alert triggered for Resident R-84 (3.42g impact force). Digital signature verified.',
      },
    ];

    for (const entry of initialLogEntries) {
      this.appendAuditLog(entry.severity, entry.category, entry.action, entry.actor, entry.details, entry.timestamp);
    }
  }

  /**
   * Tamper-Evident Hash Chain Append
   */
  public appendAuditLog(
    severity: 'info' | 'warning' | 'critical' | 'security_alert',
    category: 'access_control' | 'cryptography' | 'fall_detection' | 'emergency_breakglass' | 'floor_transfer' | 'gateway_telemetry' | 'family_sharing',
    action: string,
    actor: string,
    details: string,
    customTimestamp?: string
  ): AuditLog {
    const timestamp = customTimestamp || new Date().toISOString();
    const entryData = { timestamp, severity, category, action, actor, details };
    const entryHash = computeAuditEntryHash(entryData, this.latestAuditHash);

    const log: AuditLog = {
      id: `AUD-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
      timestamp,
      severity,
      category,
      action,
      actor,
      details,
      previousHash: this.latestAuditHash,
      entryHash,
    };

    this.latestAuditHash = entryHash;
    this.auditLogs.unshift(log); // newest first
    return log;
  }

  /**
   * SERVER-SIDE ROLE & FLOOR ACCESS CONTROL FILTER
   * Implements real server-side checks.
   * - 'admin': full access
   * - 'nurse_floor_2': can only view and mutate Floor 2 residents
   * - 'nurse_floor_3': can only view and mutate Floor 3 residents
   * - 'family_member': zero direct access to raw resident records; can only query active FamilyShare records
   * 
   * PRIVACY MINIMIZATION ENFORCEMENT:
   * High-precision indoor BLE beacon coordinates (roomPrecise) are masked on the server
   * unless clinical emergency break-glass has been authorized.
   */
  public getAuthorizedResidents(role: UserRole): Resident[] {
    let list: Resident[] = [];
    if (role === 'admin') {
      list = this.residents;
    } else if (role === 'nurse_floor_2') {
      list = this.residents.filter(r => r.floor === 2);
    } else if (role === 'nurse_floor_3') {
      list = this.residents.filter(r => r.floor === 3);
    } else if (role === 'family_member') {
      return [];
    }

    return list.map(r => {
      if (r.emergencyUnlocked) return r;
      return {
        ...r,
        roomPrecise: {
          roomNumber: 'Masked',
          zone: 'Restricted (Break-Glass Required)',
          coordinates: 'Masked - Emergency Authorization Required'
        }
      };
    });
  }

  public getAuthorizedFallEvents(role: UserRole): FallEvent[] {
    if (role === 'admin') {
      return this.fallEvents;
    }
    if (role === 'nurse_floor_2') {
      return this.fallEvents.filter(e => e.floor === 2);
    }
    if (role === 'nurse_floor_3') {
      return this.fallEvents.filter(e => e.floor === 3);
    }
    if (role === 'family_member') {
      return [];
    }
    return [];
  }

  public getResidentById(residentId: string, role: UserRole): { resident?: Resident; error?: string } {
    const res = this.residents.find(r => r.id === residentId);
    if (!res) return { error: 'Resident not found' };

    // Server-side policy check
    if (role === 'nurse_floor_2' && res.floor !== 2) {
      this.appendAuditLog(
        'warning',
        'access_control',
        'UNAUTHORIZED_CROSS_FLOOR_ACCESS_BLOCKED',
        'nurse_floor_2',
        `Blocked nurse on Floor 2 from accessing Resident ${residentId} assigned to Floor ${res.floor}.`
      );
      return { error: `Access Denied: Nurse Floor 2 policy cannot read records on Floor ${res.floor}.` };
    }

    if (role === 'nurse_floor_3' && res.floor !== 3) {
      this.appendAuditLog(
        'warning',
        'access_control',
        'UNAUTHORIZED_CROSS_FLOOR_ACCESS_BLOCKED',
        'nurse_floor_3',
        `Blocked nurse on Floor 3 from accessing Resident ${residentId} assigned to Floor ${res.floor}.`
      );
      return { error: `Access Denied: Nurse Floor 3 policy cannot read records on Floor ${res.floor}.` };
    }

    if (role === 'family_member') {
      return { error: 'Access Denied: Family members must use explicit proxy re-encrypted share tokens.' };
    }

    if (!res.emergencyUnlocked) {
      return {
        resident: {
          ...res,
          roomPrecise: {
            roomNumber: 'Masked',
            zone: 'Restricted (Break-Glass Required)',
            coordinates: 'Masked - Emergency Authorization Required'
          }
        }
      };
    }

    return { resident: res };
  }

  /**
   * Break-Glass Emergency Access: Unlocks high-precision beacon location
   */
  public breakGlassEmergencyUnlock(residentId: string, actor: string): { success: boolean; resident?: Resident; error?: string } {
    const res = this.residents.find(r => r.id === residentId);
    if (!res) return { success: false, error: 'Resident not found' };

    res.emergencyUnlocked = true;
    res.emergencyUnlockedAt = new Date().toISOString();
    res.emergencyUnlockedBy = actor;

    this.appendAuditLog(
      'critical',
      'emergency_breakglass',
      'EMERGENCY_BREAKGLASS_TRIGGERED',
      actor,
      `High-precision indoor telemetry and beacon coordinates unlocked for Resident ${res.id} (${res.alias}). Reason: Acute safety response.`
    );

    return { success: true, resident: res };
  }

  /**
   * Floor Transfer Workflow:
   * Validates signed transfer ticket, moves resident, revokes old floor access, and logs audit
   */
  public executeFloorTransfer(
    residentId: string,
    targetFloor: 1 | 2 | 3,
    authorizedBy: string
  ): { success: boolean; ticket?: FloorTransferTicket; error?: string } {
    const res = this.residents.find(r => r.id === residentId);
    if (!res) return { success: false, error: 'Resident not found' };

    if (res.floor === targetFloor) {
      return { success: false, error: `Resident is already located on Floor ${targetFloor}.` };
    }

    const fromFloor = res.floor;
    const ticketId = `TKT-FL-XFER-${Date.now().toString(36).toUpperCase()}`;
    const payload = `${ticketId}|${residentId}|${fromFloor}|${targetFloor}|${authorizedBy}`;
    const signature = signPayloadECDSA(payload);

    // Verify signature immediately
    const isValid = verifyPayloadSignatureECDSA(payload, signature);
    if (!isValid) {
      return { success: false, error: 'Cryptographic signature verification failed on transfer ticket.' };
    }

    // Update resident floor
    res.floor = targetFloor;
    const floorMap: Record<number, string> = {
      1: 'Floor 1 - Memory Care',
      2: 'Floor 2 - Assisted Living',
      3: 'Floor 3 - Independent Living',
    };
    const gwMap: Record<number, string> = {
      1: 'GW-ALPHA-FL1',
      2: 'GW-BETA-FL2',
      3: 'GW-GAMMA-FL3',
    };
    res.floorName = floorMap[targetFloor];
    res.gatewayId = gwMap[targetFloor];
    res.roomCoarse = `Floor ${targetFloor} - New Resident Wing`;
    res.roomPrecise.coordinates = `42.36${targetFloor}0 N, 71.0590 W [Beacon B${targetFloor}-XFER]`;

    const ticket: FloorTransferTicket = {
      ticketId,
      residentId,
      fromFloor,
      toFloor: targetFloor,
      authorizedBy,
      issuedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      signature,
      status: 'executed',
    };

    this.floorTransferTickets.push(ticket);

    this.appendAuditLog(
      'security_alert',
      'floor_transfer',
      'FLOOR_TRANSFER_EXECUTED_POLICY_ROTATED',
      authorizedBy,
      `Resident ${residentId} transferred from Floor ${fromFloor} to Floor ${targetFloor}. Old Floor ${fromFloor} nurse permissions revoked. New ABE policy applied.`
    );

    return { success: true, ticket };
  }

  /**
   * Validate a floor transfer ticket cryptographically and logically
   */
  public validateFloorTransferTicket(ticket: {
    ticketId: string;
    residentId: string;
    fromFloor: number;
    toFloor: number;
    authorizedBy: string;
    issuedAt: string;
    expiresAt: string;
    signature: string;
  }): { valid: boolean; error?: string } {
    if (![1, 2, 3].includes(ticket.toFloor)) {
      return { valid: false, error: `Unauthorized destination floor: ${ticket.toFloor}. Allowed facility floors are 1, 2, and 3.` };
    }
    if (ticket.fromFloor === ticket.toFloor) {
      return { valid: false, error: `Invalid transfer: Source and destination floor are identical (Floor ${ticket.toFloor}).` };
    }
    if (new Date(ticket.expiresAt).getTime() <= Date.now()) {
      return { valid: false, error: 'Floor transfer ticket has expired.' };
    }
    const payload = `${ticket.ticketId}|${ticket.residentId}|${ticket.fromFloor}|${ticket.toFloor}|${ticket.authorizedBy}`;
    const isValidSig = verifyPayloadSignatureECDSA(payload, ticket.signature);
    if (!isValidSig) {
      return { valid: false, error: 'Cryptographic ECDSA signature verification failed on transfer ticket.' };
    }
    return { valid: true };
  }

  /**
   * Verify integrity of the entire audit log hash chain
   */
  public verifyAuditChain(): ChainVerificationResult {
    return verifyAuditLogChain(this.auditLogs);
  }

  /**
   * Reset simulation state to default
   */
  public resetSimulation() {
    this.residents = [];
    this.fallEvents = [];
    this.familyShares = [];
    this.auditLogs = [];
    this.floorTransferTickets = [];
    this.latestAuditHash = '0000000000000000000000000000000000000000000000000000000000000000';
    this.seedInitialData();
  }
}

export const appStore = new AppDataStore();
