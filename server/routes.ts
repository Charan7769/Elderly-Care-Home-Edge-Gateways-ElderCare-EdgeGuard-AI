import express, { Request, Response } from 'express';
import { appStore } from './store.ts';
import { edgeGatewayManager } from './edgeGateway.ts';
import { generateActivitySummary } from './aiService.ts';
import {
  encryptAesGcm,
  decryptAesGcm,
  simulateIBE,
  simulateABE,
  simulatePRE,
  simulateFE,
  simulateHoneyEncryption,
  simulateSSE,
  simulateHomomorphicAggregation,
  simulatePUF,
  signPayloadECDSA,
  verifyPayloadSignatureECDSA,
  sha256Hash
} from './cryptoUtils.ts';
import { runAllUnitTests } from '../tests/runTests.ts';
import { UserRole, TelemetryPacket } from '../src/types/index.ts';

const router = express.Router();

/**
 * Extracts and validates caller role from request headers (or falls back to session role)
 */
export function getCallerRole(req: Request): UserRole {
  const roleHeader = req.headers['x-user-role'] || req.headers['x-demo-role'];
  const validRoles: UserRole[] = ['admin', 'nurse_floor_2', 'nurse_floor_3', 'family_member'];

  // In production, arbitrary client claims of 'admin' role require an authorized admin key
  if (process.env.NODE_ENV === 'production' && roleHeader === 'admin') {
    const adminKey = req.headers['x-admin-key'];
    const validAdminKey = process.env.ADMIN_SECRET_KEY || 'eldercare-production-admin-enclave-key';
    if (!adminKey || adminKey !== validAdminKey) {
      // Demote to family_member if unverified admin role header is presented in production
      return 'family_member';
    }
  }

  if (typeof roleHeader === 'string' && validRoles.includes(roleHeader as UserRole)) {
    return roleHeader as UserRole;
  }
  return appStore.currentRole;
}

/**
 * GET /api/state
 * Returns filtered system state based on authenticated caller role
 */
router.get('/state', (req: Request, res: Response) => {
  const role = getCallerRole(req);
  const residents = appStore.getAuthorizedResidents(role);
  const fallEvents = appStore.getAuthorizedFallEvents(role);
  const gateways = edgeGatewayManager.getGateways();
  const familyShares = role === 'family_member'
    ? appStore.familyShares.filter(s => !s.isRevoked && new Date(s.expiresAt).getTime() > Date.now())
    : role === 'nurse_floor_2'
    ? appStore.familyShares.filter(s => {
        const r = appStore.residents.find(res => res.id === s.residentId);
        return r ? r.floor === 2 : true;
      })
    : role === 'nurse_floor_3'
    ? appStore.familyShares.filter(s => {
        const r = appStore.residents.find(res => res.id === s.residentId);
        return r ? r.floor === 3 : true;
      })
    : appStore.familyShares;

  res.json({
    currentRole: role,
    residents,
    fallEvents,
    gateways,
    familyShares,
    auditLogs: appStore.auditLogs.slice(0, 50),
    settings: appStore.settings,
    totalResidentsCount: appStore.residents.length,
    activeWearablesCount: appStore.residents.filter(r => r.deviceStatus === 'active').length,
    suspectedFallsCount: appStore.fallEvents.filter(e => e.type === 'suspected_fall').length,
    healthyGatewaysCount: gateways.filter(g => g.status === 'healthy').length,
    offlineGatewaysCount: gateways.filter(g => g.status === 'offline').length,
  });
});

/**
 * POST /api/roles/switch
 * Changes demo user role and audits the transition
 */
router.post('/roles/switch', (req: Request, res: Response) => {
  // Demo role switching must be permanently blocked in production mode
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      error: 'Production Security Policy: Demo role switching is permanently disabled in production mode.',
    });
  }

  const { role } = req.body as { role: UserRole };
  const validRoles: UserRole[] = ['admin', 'nurse_floor_2', 'nurse_floor_3', 'family_member'];

  if (!validRoles.includes(role)) {
    return res.status(400).json({ error: 'Invalid user role specified.' });
  }

  // Reject unauthenticated requests from attempting role switching
  const callerRole = getCallerRole(req);
  const isUnauthenticated = req.headers['x-unauthenticated'] === 'true' || req.headers['x-user-role'] === 'unauthenticated' || req.headers['x-user-role'] === 'anonymous';
  if (isUnauthenticated) {
    return res.status(401).json({ error: 'Authentication Required: Unauthenticated requests cannot modify or claim system roles.' });
  }

  // Prevent family members from escalating to Administrator role without valid administrative authorization
  if (role === 'admin' && callerRole === 'family_member') {
    const adminKey = req.headers['x-admin-key'];
    const validAdminKey = process.env.ADMIN_SECRET_KEY || 'eldercare-production-admin-enclave-key';
    if (!adminKey || adminKey !== validAdminKey) {
      return res.status(403).json({
        error: 'Access Denied: Privilege escalation from Family Member to Administrator is blocked. Valid X-Admin-Key required.',
      });
    }
  }

  const previousRole = appStore.currentRole;
  appStore.currentRole = role;

  appStore.appendAuditLog(
    'info',
    'access_control',
    'USER_ROLE_SWITCH',
    `Session:${role}`,
    `Simulated user switched active credential from '${previousRole}' to '${role}'. Server-side floor filtering rotated.`
  );

  res.json({ success: true, currentRole: role });
});

/**
 * GET /api/residents
 * Role-filtered resident directory endpoint
 */
router.get('/residents', (req: Request, res: Response) => {
  const role = getCallerRole(req);
  if (role === 'family_member') {
    return res.status(403).json({ error: 'Access Denied: Family members are not authorized to view the clinical resident directory.' });
  }
  const residents = appStore.getAuthorizedResidents(role);
  res.json({ residents });
});

/**
 * GET /api/residents/:id
 * Individual resident record with floor access control
 */
router.get('/residents/:id', (req: Request, res: Response) => {
  const role = getCallerRole(req);
  if (role === 'family_member') {
    return res.status(403).json({ error: 'Access Denied: Family members are not authorized to access individual resident clinical records.' });
  }
  const check = appStore.getResidentById(req.params.id, role);
  if (check.error || !check.resident) {
    return res.status(403).json({ error: check.error || 'Access Denied' });
  }
  res.json({ resident: check.resident });
});

/**
 * POST /api/simulate/event
 * Injects synthetic wearable sensors (Fall, Inactivity, Disconnect, Bursts)
 */
router.post('/simulate/event', (req: Request, res: Response) => {
  const role = getCallerRole(req);
  if (role === 'family_member') {
    return res.status(403).json({ error: 'Access Denied: Family members are not authorized to access or submit raw sensor telemetry.' });
  }

  const {
    residentId,
    eventType,
    forceG,
    immobilitySec
  } = req.body as {
    residentId?: string;
    eventType: 'suspected_fall' | 'prolonged_inactivity' | 'disconnect_wearable' | 'sensor_burst' | 'normal_movement';
    forceG?: number;
    immobilitySec?: number;
  };

  const targetResident = residentId
    ? appStore.residents.find(r => r.id === residentId)
    : appStore.residents[Math.floor(Math.random() * appStore.residents.length)];

  if (!targetResident) {
    return res.status(404).json({ error: 'Resident not found.' });
  }

  if (role === 'nurse_floor_2' && targetResident.floor !== 2) {
    return res.status(403).json({ error: `Floor Access Policy Denied: Nurse Floor 2 cannot access telemetry for Floor ${targetResident.floor}.` });
  }
  if (role === 'nurse_floor_3' && targetResident.floor !== 3) {
    return res.status(403).json({ error: `Floor Access Policy Denied: Nurse Floor 3 cannot access telemetry for Floor ${targetResident.floor}.` });
  }

  const now = new Date().toISOString();

  if (eventType === 'disconnect_wearable') {
    targetResident.deviceStatus = 'disconnected';
    targetResident.activityState = 'resting';
    targetResident.signalRssi = -110;
    appStore.appendAuditLog(
      'warning',
      'gateway_telemetry',
      'WEARABLE_HEARTBEAT_TIMEOUT',
      targetResident.gatewayId,
      `Device ${targetResident.wearableId} for ${targetResident.alias} disconnected from edge gateway. RSSI collapsed.`
    );
    return res.json({ success: true, resident: targetResident, message: 'Wearable disconnected.' });
  }

  // Generate synthetic telemetry packet
  const peakG = forceG ?? (eventType === 'suspected_fall' ? 3.35 : eventType === 'prolonged_inactivity' ? 1.05 : 1.25);
  const immobility = immobilitySec ?? (eventType === 'suspected_fall' ? 16 : eventType === 'prolonged_inactivity' ? 28 : 0);
  const seq = Date.now() % 100000;

  const packet: TelemetryPacket = {
    deviceId: targetResident.wearableId,
    residentId: targetResident.id,
    floor: targetResident.floor,
    timestamp: now,
    accelerometer: {
      x: 0.12,
      y: 0.28,
      z: peakG,
      mag: peakG,
    },
    gyro: { pitch: 12, roll: -8 },
    battery: targetResident.battery,
    rssi: targetResident.signalRssi,
    sequenceNumber: seq,
    signature: signPayloadECDSA(`${targetResident.wearableId}|${targetResident.id}|${seq}|${peakG.toFixed(2)}`),
  };

  const processResult = edgeGatewayManager.processTelemetry(packet, targetResident.gatewayId, immobility);

  if (processResult.queued) {
    appStore.appendAuditLog(
      'info',
      'gateway_telemetry',
      'EVENT_QUEUED_GATEWAY_OFFLINE',
      targetResident.gatewayId,
      `Gateway ${targetResident.gatewayId} is offline. Telemetry buffered in encrypted local queue.`
    );
    return res.json({ success: true, queued: true, message: 'Gateway offline: event buffered in edge queue.' });
  }

  // Update resident state
  targetResident.deviceStatus = 'active';
  targetResident.lastSeen = now;

  if (eventType === 'suspected_fall' || (processResult.fallResult?.isSuspectedFall)) {
    targetResident.activityState = 'suspected_fall';
    targetResident.heartRate = 118;
    if (processResult.event) {
      appStore.fallEvents.unshift(processResult.event);
      appStore.appendAuditLog(
        'critical',
        'fall_detection',
        'SUSPECTED_FALL_ALGORITHM_TRIGGER',
        targetResident.gatewayId,
        `Edge Gateway detected high deceleration (${peakG}g) for ${targetResident.alias} in ${targetResident.roomCoarse}. Confidence: ${processResult.fallResult?.confidenceScore || 0.92}.`
      );
    }
  } else if (eventType === 'prolonged_inactivity') {
    targetResident.activityState = 'immobility';
    targetResident.heartRate = 62;
    if (processResult.event) {
      appStore.fallEvents.unshift(processResult.event);
      appStore.appendAuditLog(
        'warning',
        'fall_detection',
        'PROLONGED_INACTIVITY_ALERT',
        targetResident.gatewayId,
        `Prolonged lack of motion (${immobility}s) detected for ${targetResident.alias}.`
      );
    }
  } else {
    targetResident.activityState = targetResident.activityState === 'walking' ? 'sitting' : 'walking';
    targetResident.heartRate = 72 + Math.floor(Math.random() * 12);
  }

  res.json({
    success: true,
    resident: targetResident,
    fallResult: processResult.fallResult,
    event: processResult.event,
    anomaly: processResult.anomaly,
  });
});

/**
 * POST /api/simulate/reset
 */
router.post('/simulate/reset', (req: Request, res: Response) => {
  const role = getCallerRole(req);
  if (role !== 'admin') {
    return res.status(403).json({ error: 'Access Denied: Only administrators can reset simulation state.' });
  }
  appStore.resetSimulation();
  res.json({ success: true, message: 'Simulation reset to pristine initial state.' });
});

/**
 * POST /api/gateways/:id/toggle-offline
 */
router.post('/gateways/:id/toggle-offline', (req: Request, res: Response) => {
  const role = getCallerRole(req);
  if (role === 'family_member') {
    return res.status(403).json({ error: 'Access Denied: Family members cannot alter edge gateway operational status.' });
  }

  const { id } = req.params;
  const gw = edgeGatewayManager.getGateway(id);
  if (!gw) {
    return res.status(404).json({ error: 'Gateway not found.' });
  }

  const newStatus = gw.status === 'offline' ? 'healthy' : 'offline';
  edgeGatewayManager.setGatewayStatus(id, newStatus);

  if (newStatus === 'healthy') {
    const flushed = edgeGatewayManager.flushEdgeQueue(id);
    appStore.appendAuditLog(
      'info',
      'gateway_telemetry',
      'GATEWAY_ONLINE_QUEUE_FLUSHED',
      id,
      `Gateway ${id} restored to online state. Successfully processed and verified ${flushed.length} buffered events from local edge NVRAM.`
    );
  } else {
    appStore.appendAuditLog(
      'warning',
      'gateway_telemetry',
      'GATEWAY_SIMULATED_OFFLINE',
      id,
      `Gateway ${id} switched to offline island mode. Incoming wearable packets will be held in local edge queue.`
    );
  }

  res.json({ success: true, gateway: gw });
});

/**
 * POST /api/ai/activity-summary
 * Generates clinical AI activity summary using server-side Gemini SDK
 */
router.post('/ai/activity-summary', async (req: Request, res: Response) => {
  const { residentId } = req.body as { residentId: string };
  const role = getCallerRole(req);

  const authCheck = appStore.getResidentById(residentId, role);
  if (authCheck.error || !authCheck.resident) {
    return res.status(403).json({ error: authCheck.error || 'Access denied to resident.' });
  }

  const resident = authCheck.resident;
  const recentEvents = appStore.fallEvents.filter(e => e.residentId === resident.id);

  try {
    const summary = await generateActivitySummary(resident, recentEvents);
    appStore.appendAuditLog(
      'info',
      'access_control',
      'AI_ACTIVITY_SUMMARY_GENERATED',
      role,
      `Generated Gemini clinical mobility summary for Resident ${resident.id} (${resident.alias}). Non-diagnostic decision support.`
    );
    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate AI activity summary.' });
  }
});

/**
 * POST /api/crypto/aes-gcm/encrypt
 * Real Audited AES-256-GCM encryption
 */
router.post('/crypto/aes-gcm/encrypt', (req: Request, res: Response) => {
  const { plaintext } = req.body as { plaintext: string };
  if (!plaintext) {
    return res.status(400).json({ error: 'Plaintext is required.' });
  }

  try {
    const encrypted = encryptAesGcm(plaintext);
    res.json({
      success: true,
      result: encrypted,
      algorithm: 'AES-256-GCM (Audited Node.js Crypto)',
      securityNotice: 'Key and 96-bit IV generated via cryptographically secure pseudo-random number generator (CSPRNG).',
    });
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Encryption failed.' });
  }
});

/**
 * POST /api/crypto/aes-gcm/decrypt
 * Real Audited AES-256-GCM decryption with tamper testing
 */
router.post('/crypto/aes-gcm/decrypt', (req: Request, res: Response) => {
  const { ciphertext, iv, authTag, tamperBit } = req.body as {
    ciphertext: string;
    iv: string;
    authTag: string;
    tamperBit?: boolean;
  };

  if (!ciphertext || !iv || !authTag) {
    return res.status(400).json({ error: 'Ciphertext, IV, and AuthTag are all required for authenticated decryption.' });
  }

  let testCiphertext = ciphertext;
  if (tamperBit) {
    // Flip first hex character
    testCiphertext = (ciphertext[0] === 'a' ? 'b' : 'a') + ciphertext.slice(1);
  }

  try {
    const decrypted = decryptAesGcm(testCiphertext, iv, authTag);
    res.json({
      success: true,
      tampered: !!tamperBit,
      plaintext: decrypted.plaintext,
      authenticated: true,
      message: 'Authentication tag verified. Ciphertext integrity confirmed.',
    });
  } catch (err: unknown) {
    appStore.appendAuditLog(
      'security_alert',
      'cryptography',
      'AES_GCM_AUTH_TAG_FAILED',
      'crypto_engine',
      `Decryption aborted: GCM authentication tag verification failed. Ciphertext tampering detected!`
    );
    res.status(400).json({
      success: false,
      tampered: !!tamperBit,
      error: 'Authenticated Decryption Failed: Ciphertext or AuthTag has been altered in transit. Node.js rejected invalid payload.',
      code: 'ERR_CRYPTO_AUTH_TAG_MISMATCH',
    });
  }
});

/**
 * POST /api/crypto/concept-demo
 * Interactive concept simulators for IBE, ABE, PRE, FE, Honey, SSE, HE, and PUF
 */
router.post('/crypto/concept-demo', (req: Request, res: Response) => {
  const { concept, params } = req.body as { concept: string; params: any };

  try {
    switch (concept) {
      case 'ibe': {
        const identity = params?.identity || 'care-gateway@floor2.eldercare.local';
        const msg = params?.message || 'Emergency Dispatch: Nurse check requested for Room 204';
        return res.json(simulateIBE(identity, msg));
      }
      case 'abe': {
        const claims = {
          role: params?.role || appStore.currentRole,
          floor: params?.floor,
        };
        return res.json(simulateABE(claims, params?.policy));
      }
      case 'pre': {
        const resAlias = params?.residentAlias || 'Resident R-31 (Margaret H.)';
        const email = params?.familyEmail || 'evelyn.h.family@eldercare.local';
        const summary = params?.summary || 'Mobility 84%, vitals stable, no falls recorded.';
        return res.json(simulatePRE(resAlias, email, summary));
      }
      case 'fe': {
        const features = {
          accelMagnitude: params?.accelMagnitude ?? 3.2,
          impactJerk: params?.impactJerk ?? 1.8,
          immobilitySec: params?.immobilitySec ?? 14,
          postureDeltaDeg: params?.postureDeltaDeg ?? 78,
        };
        return res.json(simulateFE(features));
      }
      case 'honey': {
        const pin = params?.pin || '1234';
        return res.json(simulateHoneyEncryption(pin));
      }
      case 'sse': {
        const kw = params?.keyword || 'fall';
        return res.json(simulateSSE(kw));
      }
      case 'he': {
        const counts = params?.counts || [4, 2, 1];
        return res.json(simulateHomomorphicAggregation(counts));
      }
      case 'puf': {
        const devId = params?.deviceId || 'DEV-W9101';
        const challenge = params?.challenge || 'CHALLENGE_RANDOM_0x8F9A';
        return res.json(simulatePUF(devId, challenge));
      }
      default:
        return res.status(400).json({ error: `Unknown concept simulator: ${concept}` });
    }
  } catch (err: unknown) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Simulator error' });
  }
});

/**
 * POST /api/crypto/run-unit-tests
 * Runs the full 8-point automated test suite and returns real metrics
 */
router.post('/crypto/run-unit-tests', (req: Request, res: Response) => {
  const testResults = runAllUnitTests();
  appStore.appendAuditLog(
    'info',
    'cryptography',
    'UNIT_TEST_SUITE_EXECUTED',
    appStore.currentRole,
    `Executed comprehensive unit test suite: ${testResults.passed}/${testResults.total} passed in sub-millisecond execution.`
  );
  res.json(testResults);
});

/**
 * POST /api/residents/:id/emergency-unlock
 * Break-glass emergency authorization with strict floor and role checks
 */
router.post('/residents/:id/emergency-unlock', (req: Request, res: Response) => {
  const { id } = req.params;
  const role = getCallerRole(req);

  if (role === 'family_member') {
    return res.status(403).json({ error: 'Family members cannot initiate clinical break-glass override.' });
  }

  const resident = appStore.residents.find(r => r.id === id);
  if (!resident) {
    return res.status(404).json({ error: 'Resident not found.' });
  }

  // Cross-floor authorization check
  if (role === 'nurse_floor_2' && resident.floor !== 2) {
    appStore.appendAuditLog(
      'warning',
      'access_control',
      'CROSS_FLOOR_BREAKGLASS_BLOCKED',
      role,
      `Blocked Nurse Floor 2 from break-glass unlock on Floor ${resident.floor} resident ${resident.id}.`
    );
    return res.status(403).json({ error: `Floor Access Policy Denied: Nurse Floor 2 cannot emergency break-glass Floor ${resident.floor} records.` });
  }

  if (role === 'nurse_floor_3' && resident.floor !== 3) {
    appStore.appendAuditLog(
      'warning',
      'access_control',
      'CROSS_FLOOR_BREAKGLASS_BLOCKED',
      role,
      `Blocked Nurse Floor 3 from break-glass unlock on Floor ${resident.floor} resident ${resident.id}.`
    );
    return res.status(403).json({ error: `Floor Access Policy Denied: Nurse Floor 3 cannot emergency break-glass Floor ${resident.floor} records.` });
  }

  const result = appStore.breakGlassEmergencyUnlock(id, `UserRole:${role}`);
  if (!result.success) {
    return res.status(404).json({ error: result.error });
  }

  res.json({
    success: true,
    resident: result.resident,
    unlockedPreciseLocation: result.resident?.roomPrecise,
  });
});

/**
 * POST /api/residents/floor-transfer
 * Signed floor transfer ticket workflow
 */
router.post('/residents/floor-transfer', (req: Request, res: Response) => {
  const { residentId, targetFloor, authorizedBy, ticket } = req.body as {
    residentId: string;
    targetFloor: 1 | 2 | 3;
    authorizedBy?: string;
    ticket?: any;
  };
  const role = getCallerRole(req);

  if (role !== 'admin') {
    return res.status(403).json({ error: 'Floor transfer authorization requires Administrator credentials.' });
  }

  // Validate destination floor bounds
  if (![1, 2, 3].includes(targetFloor)) {
    return res.status(400).json({ error: `Unauthorized destination floor: ${targetFloor}. Only floors 1, 2, and 3 are authorized.` });
  }

  // If a pre-issued transfer ticket is provided for execution, validate it first
  if (ticket) {
    const ticketValidation = appStore.validateFloorTransferTicket(ticket);
    if (!ticketValidation.valid) {
      return res.status(400).json({ error: ticketValidation.error });
    }
  }

  const actor = authorizedBy || 'Nurse Supervisor (Admin)';
  const result = appStore.executeFloorTransfer(residentId, targetFloor, actor);
  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }

  res.json({ success: true, ticket: result.ticket });
});

/**
 * POST /api/residents/floor-transfer/verify
 * Validates cryptographic signature, expiry, and destination of a floor transfer ticket
 */
router.post('/residents/floor-transfer/verify', (req: Request, res: Response) => {
  const ticket = req.body;
  if (!ticket || !ticket.ticketId || !ticket.signature) {
    return res.status(400).json({ valid: false, error: 'Malformed ticket: ticketId and signature are required.' });
  }
  const result = appStore.validateFloorTransferTicket(ticket);
  if (!result.valid) {
    return res.status(400).json({ valid: false, error: result.error });
  }
  res.json({ valid: true, message: 'Ticket signature, timestamp, and destination floor verified.' });
});

/**
 * GET /api/family-shares
 * Role-scoped list of family shares
 */
router.get('/family-shares', (req: Request, res: Response) => {
  const role = getCallerRole(req);
  if (role === 'family_member') {
    return res.json(appStore.familyShares.filter(s => !s.isRevoked && new Date(s.expiresAt).getTime() > Date.now()));
  }
  if (role === 'nurse_floor_2') {
    return res.json(appStore.familyShares.filter(s => {
      const r = appStore.residents.find(res => res.id === s.residentId);
      return r ? r.floor === 2 : true;
    }));
  }
  if (role === 'nurse_floor_3') {
    return res.json(appStore.familyShares.filter(s => {
      const r = appStore.residents.find(res => res.id === s.residentId);
      return r ? r.floor === 3 : true;
    }));
  }
  res.json(appStore.familyShares);
});

/**
 * POST /api/family-shares/create
 * Role and floor authorization checked with robust schema validation
 */
router.post('/family-shares/create', (req: Request, res: Response) => {
  // Reject unauthenticated callers
  const isUnauthenticated =
    req.headers['x-unauthenticated'] === 'true' ||
    req.headers['x-user-role'] === 'unauthenticated' ||
    req.headers['x-user-role'] === 'anonymous';
  if (isUnauthenticated) {
    return res.status(401).json({
      error: 'Authentication Required: Unauthenticated requests cannot issue family sharing grants.',
    });
  }

  // Prevent family members from issuing clinical family sharing grants
  const callerRole = getCallerRole(req);
  if (callerRole === 'family_member') {
    return res.status(403).json({
      error: 'Access Denied: Family members cannot issue clinical family sharing grants.',
    });
  }

  if (callerRole !== 'admin' && callerRole !== 'nurse_floor_2' && callerRole !== 'nurse_floor_3') {
    return res.status(403).json({
      error: 'Access Denied: Only authorized nursing staff or administrators can issue family shares.',
    });
  }

  const { residentId, recipientEmail, durationHours, summarySnippet } = req.body as {
    residentId?: string;
    recipientEmail?: string;
    durationHours?: number | string;
    summarySnippet?: string;
  };

  // 1. Validate residentId
  if (!residentId || typeof residentId !== 'string' || !residentId.trim()) {
    return res.status(400).json({ error: 'Validation Error: A valid residentId is required.' });
  }
  const cleanResidentId = residentId.trim();

  // 2. Validate resident exists
  const resident = appStore.residents.find((r) => r.id === cleanResidentId);
  if (!resident) {
    return res.status(404).json({ error: `Resident with ID '${cleanResidentId}' not found.` });
  }

  // 3. Cross-floor authorization check for nurse roles
  if (callerRole === 'nurse_floor_2' && resident.floor !== 2) {
    return res.status(403).json({
      error: `Floor Access Policy Denied: Nurse Floor 2 cannot issue family shares for Floor ${resident.floor} resident.`,
    });
  }
  if (callerRole === 'nurse_floor_3' && resident.floor !== 3) {
    return res.status(403).json({
      error: `Floor Access Policy Denied: Nurse Floor 3 cannot issue family shares for Floor ${resident.floor} resident.`,
    });
  }

  // 4. Validate recipientEmail
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!recipientEmail || typeof recipientEmail !== 'string' || !emailRegex.test(recipientEmail.trim())) {
    return res.status(400).json({
      error: 'Validation Error: A valid recipientEmail address is required (e.g. name@family.local).',
    });
  }
  const cleanEmail = recipientEmail.trim();

  // 5. Validate durationHours (must be positive number between 1 and 720 hours)
  const parsedDuration = Number(durationHours);
  if (!Number.isFinite(parsedDuration) || parsedDuration < 1 || parsedDuration > 720) {
    return res.status(400).json({
      error: 'Validation Error: durationHours must be a valid number between 1 and 720 hours (up to 30 days).',
    });
  }

  // 6. Sanitize summarySnippet (redacted safe note)
  const cleanSnippet =
    String(summarySnippet || '')
      .slice(0, 1000)
      .replace(/[<>]/g, '')
      .trim() ||
    `Daily wellness summary: ${resident.alias} exhibits steady mobility score (${resident.mobilityScore}%). Zero acute fall incidents recorded in last 24h.`;

  const shareId = `SHARE-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  const now = Date.now();
  const expiresAt = new Date(now + parsedDuration * 3600000).toISOString();
  const rekeyToken = `PRE-TOK-${sha256Hash(`${shareId}|${cleanEmail}`).slice(0, 10).toUpperCase()}`;

  const newShare = {
    id: shareId,
    residentId: resident.id,
    residentAlias: resident.alias,
    recipientEmail: cleanEmail,
    grantedBy: `Staff (${callerRole})`,
    createdAt: new Date(now).toISOString(),
    expiresAt,
    isRevoked: false,
    summarySnippet: cleanSnippet,
    accessCount: 0,
    preCiphertextToken: rekeyToken,
    accessHistory: [],
  };

  appStore.familyShares.unshift(newShare);
  appStore.appendAuditLog(
    'info',
    'family_sharing',
    'FAMILY_GRANT_ISSUED',
    callerRole,
    `Issued ${parsedDuration}h simulated PRE family view token for Resident ${resident.id} to ${cleanEmail}. Re-encryption token: ${rekeyToken}.`
  );

  res.status(201).json({ success: true, share: newShare });
});

/**
 * POST /api/family-shares/:id/revoke
 * Authorization check on revoke
 */
router.post('/family-shares/:id/revoke', (req: Request, res: Response) => {
  const { id } = req.params;
  const role = getCallerRole(req);

  if (role !== 'admin' && role !== 'nurse_floor_2' && role !== 'nurse_floor_3') {
    return res.status(403).json({ error: 'Unauthorized: Only clinical nursing staff or administrators can revoke family shares.' });
  }

  const share = appStore.familyShares.find(s => s.id === id);
  if (!share) {
    return res.status(404).json({ error: 'Share record not found.' });
  }

  const targetRes = appStore.residents.find(r => r.id === share.residentId);
  if (targetRes && role === 'nurse_floor_2' && targetRes.floor !== 2) {
    return res.status(403).json({ error: `Floor Access Policy Denied: Nurse Floor 2 cannot revoke shares for Floor ${targetRes.floor}.` });
  }
  if (targetRes && role === 'nurse_floor_3' && targetRes.floor !== 3) {
    return res.status(403).json({ error: `Floor Access Policy Denied: Nurse Floor 3 cannot revoke shares for Floor ${targetRes.floor}.` });
  }

  share.isRevoked = true;
  appStore.appendAuditLog(
    'warning',
    'family_sharing',
    'FAMILY_GRANT_REVOKED',
    role,
    `Revoked family sharing token ${share.id} for Resident ${share.residentId}. Re-encryption key retired.`
  );

  res.json({ success: true, share });
});

/**
 * GET /api/family-shares/:id/access
 * Simulates family member accessing the token
 */
router.get('/family-shares/:id/access', (req: Request, res: Response) => {
  const { id } = req.params;
  const share = appStore.familyShares.find(s => s.id === id);
  if (!share) {
    return res.status(404).json({ error: 'Share not found or link is invalid.' });
  }

  if (share.isRevoked) {
    return res.status(410).json({ error: 'Access Denied: This sharing grant was revoked by clinical nursing staff.' });
  }

  if (new Date(share.expiresAt).getTime() < Date.now()) {
    return res.status(410).json({ error: 'Access Denied: This sharing grant has expired. Request a new link from nursing staff.' });
  }

  share.accessCount += 1;
  share.accessHistory.unshift({
    accessedAt: new Date().toISOString(),
    ipMasked: '198.51.100.xx',
    userAgent: req.headers['user-agent'] || 'Web Browser',
  });

  res.json({
    success: true,
    residentAlias: share.residentAlias,
    summarySnippet: share.summarySnippet,
    expiresAt: share.expiresAt,
    preCiphertextToken: share.preCiphertextToken,
    accessCount: share.accessCount,
  });
});

/**
 * POST /api/fall-events/:id/action
 * Nurse workflow actions: acknowledge, dispatch, false alarm with floor check
 */
router.post('/fall-events/:id/action', (req: Request, res: Response) => {
  const { id } = req.params;
  const { action, notes } = req.body as { action: 'acknowledged' | 'nurse_dispatched' | 'false_alarm' | 'resolved'; notes?: string };
  const role = getCallerRole(req);

  if (role === 'family_member') {
    return res.status(403).json({ error: 'Family members cannot modify clinical incident workflows.' });
  }

  const event = appStore.fallEvents.find(e => e.id === id);
  if (!event) {
    return res.status(404).json({ error: 'Fall event not found.' });
  }

  // Cross-floor incident modification check
  if (role === 'nurse_floor_2' && event.floor !== 2) {
    return res.status(403).json({ error: `Floor Access Policy Denied: Nurse Floor 2 cannot modify incident on Floor ${event.floor}.` });
  }
  if (role === 'nurse_floor_3' && event.floor !== 3) {
    return res.status(403).json({ error: `Floor Access Policy Denied: Nurse Floor 3 cannot modify incident on Floor ${event.floor}.` });
  }

  event.status = action;
  if (notes) {
    // Sanitize notes input to strip excessive length or control tags
    const cleanNotes = String(notes).slice(0, 300).replace(/[<>]/g, '');
    event.notes = `${event.notes} [${new Date().toLocaleTimeString()} - ${role}: ${cleanNotes}]`;
  }

  appStore.appendAuditLog(
    'info',
    'fall_detection',
    `FALL_EVENT_${action.toUpperCase()}`,
    role,
    `Incident ${event.id} marked as '${action}' by staff on Floor ${event.floor}.`
  );

  res.json({ success: true, event });
});

/**
 * POST /api/fall-events/sse-search
 * Searchable Symmetric Encryption demonstration search (role-scoped)
 */
router.post('/fall-events/sse-search', (req: Request, res: Response) => {
  const { keyword } = req.body as { keyword: string };
  if (!keyword) {
    return res.status(400).json({ error: 'Search keyword required.' });
  }

  const role = getCallerRole(req);
  const authorizedEvents = appStore.getAuthorizedFallEvents(role);
  const sseResult = simulateSSE(keyword);

  // Match results within authorized events only
  const matchingEvents = authorizedEvents.filter(e =>
    e.notes.toLowerCase().includes(keyword.toLowerCase()) ||
    e.type.toLowerCase().includes(keyword.toLowerCase()) ||
    e.roomCoarse.toLowerCase().includes(keyword.toLowerCase()) ||
    `floor${e.floor}` === keyword.toLowerCase()
  );

  res.json({
    sseDemonstration: sseResult,
    matchingEvents,
    matchedCount: matchingEvents.length,
  });
});

/**
 * GET /api/audit-logs/verify
 * Cryptographically verifies entire SHA-256 hash chain
 */
router.get('/audit-logs/verify', (req: Request, res: Response) => {
  const verification = appStore.verifyAuditChain();
  res.json({
    ...verification,
    totalEntries: appStore.auditLogs.length,
    timestamp: new Date().toISOString(),
  });
});

/**
 * POST /api/settings/update
 * Enforces admin authorization
 */
router.post('/settings/update', (req: Request, res: Response) => {
  const role = getCallerRole(req);
  if (role !== 'admin') {
    return res.status(403).json({ error: 'Access Denied: Only administrators can update detection parameters.' });
  }

  const { accelerationThresholdG, immobilityDurationThresholdSec } = req.body;
  if (accelerationThresholdG) {
    const val = Number(accelerationThresholdG);
    if (!isNaN(val) && val >= 1.0 && val <= 10.0) {
      appStore.settings.accelerationThresholdG = val;
      edgeGatewayManager.accelerationThresholdG = val;
    }
  }
  if (immobilityDurationThresholdSec) {
    const val = Number(immobilityDurationThresholdSec);
    if (!isNaN(val) && val >= 1 && val <= 120) {
      appStore.settings.immobilityDurationThresholdSec = val;
      edgeGatewayManager.immobilityDurationSec = val;
    }
  }

  appStore.appendAuditLog(
    'info',
    'access_control',
    'DETECTION_PARAMETERS_UPDATED',
    role,
    `Updated fall detection thresholds: Peak Accel = ${appStore.settings.accelerationThresholdG}g, Immobility = ${appStore.settings.immobilityDurationThresholdSec}s.`
  );

  res.json({ success: true, settings: appStore.settings });
});

export default router;
