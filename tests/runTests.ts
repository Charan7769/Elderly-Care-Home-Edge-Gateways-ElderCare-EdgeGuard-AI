import {
  encryptAesGcm,
  decryptAesGcm,
  signPayloadECDSA,
  verifyPayloadSignatureECDSA,
  computeAuditEntryHash,
  sha256Hash,
  verifyAuditLogChain,
} from '../server/cryptoUtils.ts';
import { EdgeGatewayManager } from '../server/edgeGateway.ts';
import { AppDataStore } from '../server/store.ts';

export interface TestResult {
  name: string;
  category: 'Cryptography' | 'Access Control' | 'Edge Gateway' | 'Family Sharing' | 'Floor Transfer' | 'Audit Verification' | 'Privacy & Minimization';
  passed: boolean;
  durationMs: number;
  message: string;
}

export function runAllUnitTests(): { total: number; passed: number; failed: number; results: TestResult[] } {
  const results: TestResult[] = [];

  function recordTest(name: string, category: TestResult['category'], fn: () => void) {
    const start = performance.now();
    try {
      fn();
      const durationMs = Number((performance.now() - start).toFixed(2));
      results.push({ name, category, passed: true, durationMs, message: 'Assertion passed successfully.' });
    } catch (err: unknown) {
      const durationMs = Number((performance.now() - start).toFixed(2));
      const message = err instanceof Error ? err.message : String(err);
      results.push({ name, category, passed: false, durationMs, message });
    }
  }

  // 1. AES-256-GCM Round Trip
  recordTest('AES-256-GCM Authenticated Encryption Round-Trip', 'Cryptography', () => {
    const originalPlaintext = JSON.stringify({
      residentId: 'RES-8492-F1',
      heartRate: 74,
      condition: 'Normal sinus rhythm',
      timestamp: new Date().toISOString(),
    });

    const encrypted = encryptAesGcm(originalPlaintext);
    if (!encrypted.ciphertext || !encrypted.iv || !encrypted.authTag) {
      throw new Error('Encryption failed to produce valid ciphertext, IV, or AuthTag.');
    }

    const decrypted = decryptAesGcm(encrypted.ciphertext, encrypted.iv, encrypted.authTag);
    if (decrypted.plaintext !== originalPlaintext) {
      throw new Error(`Decrypted plaintext does not match original! Got: ${decrypted.plaintext}`);
    }
    if (!decrypted.authenticated) {
      throw new Error('Authentication tag validation failed.');
    }
  });

  // 2. AES-256-GCM Tamper Detection (Bit-flip)
  recordTest('AES-256-GCM Tamper Detection (Bit-flip rejection)', 'Cryptography', () => {
    const encrypted = encryptAesGcm('Confidential Care Plan for Resident RES-8492-F1');
    const tamperedCiphertext =
      (encrypted.ciphertext[0] === 'a' ? 'b' : 'a') + encrypted.ciphertext.slice(1);

    let caught = false;
    try {
      decryptAesGcm(tamperedCiphertext, encrypted.iv, encrypted.authTag);
    } catch {
      caught = true; // Expected: GCM throws authentication tag verification error
    }

    if (!caught) {
      throw new Error('Failed to reject tampered ciphertext! GCM did not throw an authentication error.');
    }
  });

  // 2b. AES-256-GCM Strict Nonce & AuthTag Validation (Regression Test)
  recordTest('AES-256-GCM Strict Nonce & AuthTag Validation', 'Cryptography', () => {
    const valid = encryptAesGcm('Valid medical record');

    // Test with truncated IV
    let shortIvCaught = false;
    try {
      decryptAesGcm(valid.ciphertext, 'abcd1234', valid.authTag);
    } catch {
      shortIvCaught = true;
    }
    if (!shortIvCaught) {
      throw new Error('GCM decrypt failed to reject short IV (must be 96-bit / 24-hex).');
    }

    // Test with truncated AuthTag
    let shortTagCaught = false;
    try {
      decryptAesGcm(valid.ciphertext, valid.iv, '12345678');
    } catch {
      shortTagCaught = true;
    }
    if (!shortTagCaught) {
      throw new Error('GCM decrypt failed to reject short AuthTag (must be 128-bit / 32-hex).');
    }
  });

  // 3. Digital Signatures (ECDSA P-256)
  recordTest('ECDSA P-256 Digital Signature Creation & Verification', 'Cryptography', () => {
    const payload = 'DEV-W9101|FALL_EVENT|3.42g|2026-10-27T01:00:00Z';
    const signature = signPayloadECDSA(payload);
    const valid = verifyPayloadSignatureECDSA(payload, signature);
    if (!valid) {
      throw new Error('Valid signature was incorrectly rejected.');
    }

    const tamperedPayload = 'DEV-W9101|FALL_EVENT|1.10g|2026-10-27T01:00:00Z';
    const invalid = verifyPayloadSignatureECDSA(tamperedPayload, signature);
    if (invalid) {
      throw new Error('Signature verification succeeded on tampered payload! Expected rejection.');
    }
  });

  // 4. Audit Log Hash Chain Tamper Detection
  recordTest('Audit Log SHA-256 Hash Chaining & Tamper Detection', 'Cryptography', () => {
    const prevHash = sha256Hash('GENESIS_BLOCK');
    const entryData = {
      timestamp: new Date().toISOString(),
      severity: 'critical',
      category: 'fall_detection',
      action: 'FALL_ALERT',
      actor: 'GW-ALPHA-FL1',
      details: 'Resident fall confirmed',
    };

    const validHash = computeAuditEntryHash(entryData, prevHash);
    if (!validHash || validHash.length !== 64) {
      throw new Error('Invalid SHA-256 hash generated.');
    }

    const tamperedEntry = { ...entryData, details: 'Tampered false alert' };
    const tamperedHash = computeAuditEntryHash(tamperedEntry, prevHash);
    if (validHash === tamperedHash) {
      throw new Error('Hash collision or failure to detect modified audit entry content.');
    }
  });

  // 4b. Full Multi-Entry Audit Log Chain Verification (Regression Test)
  recordTest('Full Multi-Entry Audit Log Chain Verification', 'Audit Verification', () => {
    const store = new AppDataStore();
    // Initially the store has valid seed audit logs
    const initialVerification = verifyAuditLogChain(store.auditLogs);
    if (!initialVerification.isValid) {
      throw new Error(`Initial audit chain should be valid, failed at index: ${initialVerification.brokenAtIndex}`);
    }

    // Simulate tampering: tamper with an intermediate audit log entry's action
    const clonedLogs = JSON.parse(JSON.stringify(store.auditLogs));
    if (clonedLogs.length > 2) {
      clonedLogs[1].action = 'UNAUTHORIZED_TAMPER_ACTION';
      const tamperedCheck = verifyAuditLogChain(clonedLogs);
      if (tamperedCheck.isValid) {
        throw new Error('verifyAuditLogChain failed to catch modified action in audit entry #1!');
      }
      if (tamperedCheck.brokenAtIndex !== 1) {
        throw new Error(`Expected failure at index 1, got ${tamperedCheck.brokenAtIndex}`);
      }
    }

    // Simulate omission/deletion: remove index 1
    const deletedLogs = JSON.parse(JSON.stringify(store.auditLogs));
    if (deletedLogs.length > 3) {
      deletedLogs.splice(1, 1);
      const deletionCheck = verifyAuditLogChain(deletedLogs);
      if (deletionCheck.isValid) {
        throw new Error('verifyAuditLogChain failed to catch deleted log entry (broken prevHash link)!');
      }
    }
  });

  // 5. Fall Detection Algorithm Baseline
  recordTest('Edge Gateway Baseline Fall Detection Algorithm', 'Edge Gateway', () => {
    const gwManager = new EdgeGatewayManager();

    // High impact (3.2g) with 12s immobility -> Must trigger suspected_fall
    const fallCheck = gwManager.evaluateFallPattern(3.2, 12);
    if (!fallCheck.isSuspectedFall || fallCheck.classification !== 'suspected_fall') {
      throw new Error(`Expected suspected_fall, got: ${fallCheck.classification}`);
    }

    // Stumble: 2.2g spike but 1s immobility -> trip_stumble
    const tripCheck = gwManager.evaluateFallPattern(2.2, 1);
    if (tripCheck.isSuspectedFall || tripCheck.classification !== 'trip_stumble') {
      throw new Error(`Expected trip_stumble, got: ${tripCheck.classification}`);
    }

    // Normal walking: 1.1g, 0s immobility -> normal_movement
    const normalCheck = gwManager.evaluateFallPattern(1.1, 0);
    if (normalCheck.isSuspectedFall || normalCheck.classification !== 'normal_movement') {
      throw new Error(`Expected normal_movement, got: ${normalCheck.classification}`);
    }
  });

  // 5b. Edge Gateway Anomaly Rejection (Replay & Tamper - Regression Test)
  recordTest('Edge Gateway Anomaly Rejection (Replay & Tamper)', 'Edge Gateway', () => {
    const gwManager = new EdgeGatewayManager();
    const store = new AppDataStore();

    // Send an invalid packet with wrong deviceId or bad signature to trigger anomaly
    const fakePacket = {
      messageId: 'MSG-TEST-REPLAY-1',
      deviceId: 'UNKNOWN-ROGUE-DEV',
      residentId: 'RES-8492-F1',
      timestamp: new Date().toISOString(),
      sequenceNumber: 1,
      accelerometer: { x: 0.1, y: 0.2, z: 3.5, mag: 3.5 },
      battery: 88,
      rssi: -65,
      signature: 'invalid_sig',
    };

    const res = gwManager.processTelemetry(fakePacket as any, 'GW-ALPHA-FL1', 15);

    if (!res.anomaly?.isAnomaly) {
      throw new Error('Gateway failed to flag rogue device packet as an anomaly!');
    }
    if (res.event !== undefined) {
      throw new Error('Gateway processed and generated fall event for an anomalous rogue packet!');
    }
  });

  // 6. Server-side Role & Floor Access Control
  recordTest('Server-Side Access Control (Role & Floor Policy Enforcement)', 'Access Control', () => {
    const store = new AppDataStore();

    // Admin should see all 12 residents
    const adminResidents = store.getAuthorizedResidents('admin');
    if (adminResidents.length !== 12) {
      throw new Error(`Admin expected 12 residents, got ${adminResidents.length}`);
    }

    // Nurse Floor 2 should ONLY see Floor 2 residents (4 residents)
    const nurseF2Residents = store.getAuthorizedResidents('nurse_floor_2');
    if (nurseF2Residents.length !== 4) {
      throw new Error(`Nurse Floor 2 expected 4 residents, got ${nurseF2Residents.length}`);
    }

    const invalidFloor = nurseF2Residents.some(r => r.floor !== 2);
    if (invalidFloor) {
      throw new Error('Nurse Floor 2 was granted access to a non-floor-2 resident!');
    }

    // Family member should get 0 raw residents
    const familyResidents = store.getAuthorizedResidents('family_member');
    if (familyResidents.length !== 0) {
      throw new Error('Family member was inappropriately granted access to raw resident list!');
    }

    // Direct access to Floor 1 resident by Nurse Floor 2 must be blocked
    const crossFloorCheck = store.getResidentById('RES-8492-F1', 'nurse_floor_2');
    if (!crossFloorCheck.error || crossFloorCheck.resident) {
      throw new Error('Server failed to reject unauthorized cross-floor access attempt!');
    }
  });

  // 6b. Resident Data Minimization & Emergency Coordinate Unmasking (Regression Test)
  recordTest('Resident Privacy Minimization & Emergency Unmasking', 'Privacy & Minimization', () => {
    const store = new AppDataStore();

    // Before emergency unlock: coordinates must be masked
    const residentsBefore = store.getAuthorizedResidents('admin');
    const target = residentsBefore.find(r => r.id === 'RES-8492-F1');
    if (!target) throw new Error('Target resident not found');
    if (target.roomPrecise?.coordinates !== 'Masked - Emergency Authorization Required') {
      throw new Error(`Expected masked coordinates before emergency unlock, got: ${target.roomPrecise?.coordinates}`);
    }

    // Perform emergency unlock for RES-8492-F1
    store.breakGlassEmergencyUnlock('RES-8492-F1', 'Admin Dr. Evans');

    // After emergency unlock: coordinates should be unmasked
    const residentsAfter = store.getAuthorizedResidents('admin');
    const targetAfter = residentsAfter.find(r => r.id === 'RES-8492-F1');
    if (targetAfter?.roomPrecise?.coordinates === 'Masked - Emergency Authorization Required') {
      throw new Error('Coordinates remained masked after valid emergency break-glass unlock!');
    }
  });

  // 7. Family Share Expiry & Revocation
  recordTest('Family Sharing Expiry & Revocation Logic', 'Family Sharing', () => {
    const now = Date.now();
    const expiredShare = {
      id: 'SHARE-EXP',
      residentId: 'RES-3108-F2',
      expiresAt: new Date(now - 1000).toISOString(),
      isRevoked: false,
    };
    const revokedShare = {
      id: 'SHARE-REV',
      residentId: 'RES-3108-F2',
      expiresAt: new Date(now + 100000).toISOString(),
      isRevoked: true,
    };
    const validShare = {
      id: 'SHARE-VAL',
      residentId: 'RES-3108-F2',
      expiresAt: new Date(now + 100000).toISOString(),
      isRevoked: false,
    };

    const isShareActive = (s: typeof expiredShare) => !s.isRevoked && new Date(s.expiresAt).getTime() > Date.now();

    if (isShareActive(expiredShare)) {
      throw new Error('Expired share was evaluated as active.');
    }
    if (isShareActive(revokedShare)) {
      throw new Error('Revoked share was evaluated as active.');
    }
    if (!isShareActive(validShare)) {
      throw new Error('Valid share was evaluated as inactive.');
    }
  });

  // 8. Floor Transfer Validation & Policy Rotation
  recordTest('Floor Transfer Validation & Policy Rotation', 'Floor Transfer', () => {
    const store = new AppDataStore();
    const targetResidentId = 'RES-3108-F2'; // Initially on Floor 2

    // Execute transfer to Floor 3
    const transferResult = store.executeFloorTransfer(targetResidentId, 3, 'Dr. Evans (Chief Medical Officer)');
    if (!transferResult.success || !transferResult.ticket) {
      throw new Error(`Transfer failed: ${transferResult.error}`);
    }

    // Resident must now be on Floor 3
    const updatedResident = store.residents.find(r => r.id === targetResidentId);
    if (!updatedResident || updatedResident.floor !== 3) {
      throw new Error(`Resident floor not updated to 3, got: ${updatedResident?.floor}`);
    }

    // Nurse Floor 2 should NO LONGER have access to this resident
    const nurseF2Check = store.getResidentById(targetResidentId, 'nurse_floor_2');
    if (!nurseF2Check.error || nurseF2Check.resident) {
      throw new Error('Old Floor 2 nurse still retained access after transfer to Floor 3! Policy rotation failed.');
    }

    // Nurse Floor 3 should now have access
    const nurseF3Check = store.getResidentById(targetResidentId, 'nurse_floor_3');
    if (nurseF3Check.error || !nurseF3Check.resident) {
      throw new Error(`New Floor 3 nurse was denied access after transfer: ${nurseF3Check.error}`);
    }
  });

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;

  return { total: results.length, passed, failed, results };
}

import { runAllAdversarialTests } from './adversarialTests.ts';

// If run directly via CLI (`npm test`)
if (process.argv[1]?.endsWith('runTests.ts') || process.argv[1]?.endsWith('runTests.js')) {
  async function runMasterTestSuite() {
    console.log('=====================================================');
    console.log('ELDERCARE EDGEGUARD AI - MASTER TEST SUITE');
    console.log('=====================================================\n');

    console.log('--- PART 1: CORE UNIT & CRYPTOGRAPHY REGRESSION TESTS ---');
    const unitSummary = runAllUnitTests();
    for (const r of unitSummary.results) {
      const symbol = r.passed ? '✓ PASS' : '✗ FAIL';
      console.log(`${symbol} [${r.category}] ${r.name} (${r.durationMs}ms)`);
      if (!r.passed) {
        console.error(`       Error: ${r.message}`);
      }
    }
    console.log(`Unit Test Subtotal: ${unitSummary.passed}/${unitSummary.total} passed\n`);

    console.log('--- PART 2: ADVERSARIAL API INTEGRATION TESTS ---');
    const advSummary = await runAllAdversarialTests();
    for (const r of advSummary.results) {
      const symbol = r.passed ? '✓ PASS' : '✗ FAIL';
      console.log(`${symbol} [${r.category}] #${r.id} ${r.name} (${r.durationMs}ms)`);
      if (!r.passed) {
        console.error(`       Error: ${r.message}`);
      }
    }
    console.log(`Adversarial Test Subtotal: ${advSummary.passed}/${advSummary.total} passed\n`);

    const grandTotal = unitSummary.total + advSummary.total;
    const grandPassed = unitSummary.passed + advSummary.passed;
    const grandFailed = unitSummary.failed + advSummary.failed;

    console.log('-----------------------------------------------------');
    console.log(`GRAND TOTAL: ${grandPassed}/${grandTotal} passed (${grandFailed} failed)`);
    console.log('=====================================================');

    if (grandFailed > 0) {
      process.exit(1);
    }
  }

  runMasterTestSuite().catch((err) => {
    console.error('Fatal master test execution error:', err);
    process.exit(1);
  });
}
