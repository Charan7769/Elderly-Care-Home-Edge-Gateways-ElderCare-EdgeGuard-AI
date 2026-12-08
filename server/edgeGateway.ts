import { Gateway, TelemetryPacket, FallEvent } from '../src/types/index.ts';
import { signPayloadECDSA, verifyPayloadSignatureECDSA, sha256Hash } from './cryptoUtils.ts';

export interface AnomalyReport {
  isAnomaly: boolean;
  anomalyType?: 'message_flooding' | 'replay_attack' | 'unauthorized_device' | 'implausible_sensor_values' | 'tampered_signature';
  description?: string;
  severity: 'warning' | 'critical';
}

export interface FallDetectionResult {
  isSuspectedFall: boolean;
  classification: 'suspected_fall' | 'trip_stumble' | 'normal_movement' | 'prolonged_inactivity';
  peakAccelerationG: number;
  impactForceN: number;
  immobilityDurationSec: number;
  confidenceScore: number;
  reasoning: string;
}

export class EdgeGatewayManager {
  private gateways: Map<string, Gateway> = new Map();
  private edgeQueues: Map<string, TelemetryPacket[]> = new Map();
  private deviceSequenceTracker: Map<string, number> = new Map();
  private deviceRateTracker: Map<string, number[]> = new Map();
  private authorizedDevices: Set<string> = new Set();
  private seenMessageIds: Set<string> = new Set();

  // Baseline Fall Detection Algorithm thresholds
  public accelerationThresholdG = 2.8;
  public impactWindowMs = 250;
  public immobilityDurationSec = 15;

  constructor() {
    this.initGateways();
  }

  private initGateways() {
    const initialGateways: Gateway[] = [
      {
        id: 'GW-ALPHA-FL1',
        name: 'Floor 1 Memory Care Edge Gateway',
        floor: 1,
        status: 'healthy',
        connectedDevices: 4,
        eventsProcessedToday: 1420,
        queuedEventsCount: 0,
        firmwareVersion: 'v2.4.1-edge-hardened',
        pufFingerprint: 'PUF-FL1-7A9B3C',
        lastHeartbeat: new Date().toISOString(),
      },
      {
        id: 'GW-BETA-FL2',
        name: 'Floor 2 Assisted Living Edge Gateway',
        floor: 2,
        status: 'healthy',
        connectedDevices: 4,
        eventsProcessedToday: 1890,
        queuedEventsCount: 0,
        firmwareVersion: 'v2.4.1-edge-hardened',
        pufFingerprint: 'PUF-FL2-9F1D8E',
        lastHeartbeat: new Date().toISOString(),
      },
      {
        id: 'GW-GAMMA-FL3',
        name: 'Floor 3 Independent Living Edge Gateway',
        floor: 3,
        status: 'healthy',
        connectedDevices: 4,
        eventsProcessedToday: 1150,
        queuedEventsCount: 0,
        firmwareVersion: 'v2.4.1-edge-hardened',
        pufFingerprint: 'PUF-FL3-3C4A5B',
        lastHeartbeat: new Date().toISOString(),
      },
      {
        id: 'GW-AUX-REDUNDANT',
        name: 'Facility-Wide Auxiliary Failover Gateway',
        floor: 2,
        status: 'healthy',
        connectedDevices: 0,
        eventsProcessedToday: 320,
        queuedEventsCount: 0,
        firmwareVersion: 'v2.4.1-edge-hardened',
        pufFingerprint: 'PUF-AUX-8E0D2A',
        lastHeartbeat: new Date().toISOString(),
      },
    ];

    for (const gw of initialGateways) {
      this.gateways.set(gw.id, gw);
      this.edgeQueues.set(gw.id, []);
    }

    // Seed authorized simulated device IDs (DEV-W9101 to DEV-W9112)
    for (let i = 1; i <= 12; i++) {
      this.authorizedDevices.add(`DEV-W${9100 + i}`);
    }
  }

  public getGateways(): Gateway[] {
    return Array.from(this.gateways.values());
  }

  public getGateway(gatewayId: string): Gateway | undefined {
    return this.gateways.get(gatewayId);
  }

  public setGatewayStatus(gatewayId: string, status: 'healthy' | 'offline' | 'degraded'): boolean {
    const gw = this.gateways.get(gatewayId);
    if (!gw) return false;
    gw.status = status;
    gw.lastHeartbeat = new Date().toISOString();
    return true;
  }

  /**
   * Transparent Baseline Fall-Detection Algorithm
   * Evaluates acceleration magnitude, impact force, and subsequent immobility.
   */
  public evaluateFallPattern(
    accelMagnitude: number,
    immobilitySec: number,
    gyroRate = 0
  ): FallDetectionResult {
    const peakG = Number(accelMagnitude.toFixed(2));
    const immobility = Number(immobilitySec.toFixed(1));
    const estimatedForceN = Math.round(peakG * 70 * 9.81 * 0.25); // Model standard elder mass ~70kg with damping

    // Condition 1: High acceleration impact followed by prolonged stillness
    if (peakG >= this.accelerationThresholdG && immobility >= 8) {
      const confidence = Math.min(0.99, Number((0.75 + (peakG - this.accelerationThresholdG) * 0.08 + (immobility / 30) * 0.15).toFixed(2)));
      return {
        isSuspectedFall: true,
        classification: 'suspected_fall',
        peakAccelerationG: peakG,
        impactForceN: estimatedForceN,
        immobilityDurationSec: immobility,
        confidenceScore: confidence,
        reasoning: `Impact magnitude (${peakG}g) exceeded threshold (${this.accelerationThresholdG}g) with subsequent stillness (${immobility}s).`,
      };
    }

    // Condition 2: Stumble or trip (moderate acceleration peak, but immediate recovery/movement)
    if (peakG >= 2.0 && immobility < 4) {
      return {
        isSuspectedFall: false,
        classification: 'trip_stumble',
        peakAccelerationG: peakG,
        impactForceN: estimatedForceN,
        immobilityDurationSec: immobility,
        confidenceScore: 0.62,
        reasoning: `Transient acceleration spike (${peakG}g) detected, but rapid posture recovery indicates stumble/trip rather than incapacitating fall.`,
      };
    }

    // Condition 3: Prolonged inactivity without high impact (e.g., resident unwell or motionless in bed)
    if (peakG < 1.4 && immobility >= 25) {
      return {
        isSuspectedFall: false,
        classification: 'prolonged_inactivity',
        peakAccelerationG: peakG,
        impactForceN: estimatedForceN,
        immobilityDurationSec: immobility,
        confidenceScore: 0.85,
        reasoning: `Prolonged lack of movement (${immobility}s) without high-g impact vector. Requires wellness check.`,
      };
    }

    // Normal Activity
    return {
      isSuspectedFall: false,
      classification: 'normal_movement',
      peakAccelerationG: peakG,
      impactForceN: estimatedForceN,
      immobilityDurationSec: immobility,
      confidenceScore: 0.95,
      reasoning: 'Sensor telemetry within safe kinematic envelope.',
    };
  }

  /**
   * Anomaly Detector:
   * Inspects incoming packet for rate anomalies, replay attacks, credential validity, and implausible sensors.
   */
  public detectAnomalies(packet: TelemetryPacket): AnomalyReport {
    const now = Date.now();

    // 1. Check Device Authorization (PUF registry)
    if (!this.authorizedDevices.has(packet.deviceId)) {
      return {
        isAnomaly: true,
        anomalyType: 'unauthorized_device',
        description: `Device ID ${packet.deviceId} not found in registered enclave whitelist.`,
        severity: 'critical',
      };
    }

    // 2. Implausible Sensor Readings
    const mag = packet.accelerometer.mag;
    if (mag < 0 || mag > 25 || packet.battery < 0 || packet.battery > 100 || packet.rssi > 0 || packet.rssi < -130) {
      return {
        isAnomaly: true,
        anomalyType: 'implausible_sensor_values',
        description: `Implausible physics readings: mag=${mag}g, battery=${packet.battery}%, rssi=${packet.rssi}dBm.`,
        severity: 'warning',
      };
    }

    // 3. Replay Attack / Message ID & Sequence Inversion
    if (packet.messageId && this.seenMessageIds.has(packet.messageId)) {
      return {
        isAnomaly: true,
        anomalyType: 'replay_attack',
        description: `Duplicate message ID '${packet.messageId}' detected. Replayed packet rejected.`,
        severity: 'critical',
      };
    }
    if (packet.messageId) {
      this.seenMessageIds.add(packet.messageId);
    }

    const lastSeq = this.deviceSequenceTracker.get(packet.deviceId) || 0;
    if (packet.sequenceNumber <= lastSeq && lastSeq > 0) {
      return {
        isAnomaly: true,
        anomalyType: 'replay_attack',
        description: `Duplicate or inverted sequence number #${packet.sequenceNumber} (expected > #${lastSeq}). Possible replay attempt.`,
        severity: 'critical',
      };
    }
    this.deviceSequenceTracker.set(packet.deviceId, packet.sequenceNumber);

    // 4. Message Flooding Anomaly
    const timestamps = this.deviceRateTracker.get(packet.deviceId) || [];
    const recentWindow = timestamps.filter(t => now - t < 2000);
    recentWindow.push(now);
    this.deviceRateTracker.set(packet.deviceId, recentWindow);
    if (recentWindow.length > 8) {
      return {
        isAnomaly: true,
        anomalyType: 'message_flooding',
        description: `Excessive packet frequency (${recentWindow.length} msgs in 2s) from device ${packet.deviceId}. Exceeds edge throttle.`,
        severity: 'warning',
      };
    }

    // 5. Signature verification
    const payloadToVerify = `${packet.deviceId}|${packet.residentId}|${packet.sequenceNumber}|${packet.accelerometer.mag.toFixed(2)}`;
    const isSigValid = verifyPayloadSignatureECDSA(payloadToVerify, packet.signature);
    if (!isSigValid) {
      return {
        isAnomaly: true,
        anomalyType: 'tampered_signature',
        description: `ECDSA digital signature mismatch on packet #${packet.sequenceNumber}. Payload integrity compromised.`,
        severity: 'critical',
      };
    }

    return { isAnomaly: false, severity: 'warning' };
  }

  /**
   * Process incoming telemetry packet at edge gateway.
   * If gateway is offline, buffers packet in edge queue.
   */
  public processTelemetry(
    packet: TelemetryPacket,
    gatewayId: string,
    immobilitySec = 0
  ): {
    queued: boolean;
    anomaly: AnomalyReport;
    fallResult?: FallDetectionResult;
    event?: FallEvent;
  } {
    const gw = this.gateways.get(gatewayId);
    if (!gw) {
      throw new Error(`Unknown gateway: ${gatewayId}`);
    }

    // Check if gateway is offline -> Queue event
    if (gw.status === 'offline') {
      const queue = this.edgeQueues.get(gatewayId) || [];
      queue.push(packet);
      this.edgeQueues.set(gatewayId, queue);
      gw.queuedEventsCount = queue.length;
      return {
        queued: true,
        anomaly: { isAnomaly: false, severity: 'warning' },
      };
    }

    // Step 1: Anomaly detection
    const anomaly = this.detectAnomalies(packet);
    if (anomaly.isAnomaly) {
      // Intercept and reject anomalous, replayed, or tampered packets immediately
      return {
        queued: false,
        anomaly,
        fallResult: undefined,
        event: undefined,
      };
    }

    gw.eventsProcessedToday += 1;
    gw.lastHeartbeat = new Date().toISOString();

    // Step 2: Fall pattern classification
    const fallResult = this.evaluateFallPattern(packet.accelerometer.mag, immobilitySec);

    // Step 3: If fall or notable event, assemble signed FallEvent
    let event: FallEvent | undefined;
    if (fallResult.isSuspectedFall || fallResult.classification === 'trip_stumble' || fallResult.classification === 'prolonged_inactivity') {
      const eventId = `EVT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
      const eventPayload = `${eventId}|${packet.residentId}|${fallResult.classification}|${fallResult.peakAccelerationG}`;
      const sig = signPayloadECDSA(eventPayload);

      event = {
        id: eventId,
        residentId: packet.residentId,
        residentAlias: `Resident ${packet.residentId.replace('RES-', '')}`,
        floor: packet.floor,
        timestamp: packet.timestamp,
        type: fallResult.classification === 'normal_movement' ? 'suspected_fall' : fallResult.classification,
        status: 'unreviewed',
        peakAccelerationG: fallResult.peakAccelerationG,
        impactForceN: fallResult.impactForceN,
        immobilityDurationSec: fallResult.immobilityDurationSec,
        confidenceScore: fallResult.confidenceScore,
        gatewayId,
        cryptographicSignature: sig,
        signatureVerified: true,
        roomCoarse: `Floor ${packet.floor} - Active Zone`,
        notes: fallResult.reasoning,
        encryptedDataToken: `SSE-TK-${sha256Hash(eventId).slice(0, 16)}`,
      };
    }

    return {
      queued: false,
      anomaly,
      fallResult,
      event,
    };
  }

  /**
   * Flushes edge queue when gateway returns online
   */
  public flushEdgeQueue(gatewayId: string): TelemetryPacket[] {
    const gw = this.gateways.get(gatewayId);
    if (!gw) return [];
    const queue = this.edgeQueues.get(gatewayId) || [];
    this.edgeQueues.set(gatewayId, []);
    gw.queuedEventsCount = 0;
    gw.eventsProcessedToday += queue.length;
    return queue;
  }
}

export const edgeGatewayManager = new EdgeGatewayManager();
