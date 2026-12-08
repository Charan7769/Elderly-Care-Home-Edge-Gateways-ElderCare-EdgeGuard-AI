import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import apiRouter from '../server/routes.ts';
import { appStore } from '../server/store.ts';
import { edgeGatewayManager } from '../server/edgeGateway.ts';
import {
  encryptAesGcm,
  decryptAesGcm,
  signPayloadECDSA,
  verifyPayloadSignatureECDSA,
  computeAuditEntryHash,
  verifyAuditLogChain,
  sha256Hash,
} from '../server/cryptoUtils.ts';

import { createCorsMiddleware } from '../server/cors.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface AdversarialTestResult {
  id: number;
  name: string;
  category:
    | 'Authorization & RBAC'
    | 'Family Sharing'
    | 'Audit Chain'
    | 'Gateway Replay'
    | 'Cryptography'
    | 'Floor Transfer'
    | 'Secret Leakage'
    | 'CORS & Origin'
    | 'Deployment & Production';
  passed: boolean;
  durationMs: number;
  message: string;
  details?: string;
}

/**
 * Creates an actual Express server instance on an ephemeral local port
 * to execute real HTTP fetch requests against the application router.
 */
function createHttpTestServer(): Promise<{ baseUrl: string; close: () => Promise<void> }> {
  const app = express();
  app.use(express.json());
  app.use(createCorsMiddleware());
  app.use('/api', apiRouter);

  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const port = (server.address() as { port: number }).port;
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

export async function runAllAdversarialTests(): Promise<{
  total: number;
  passed: number;
  failed: number;
  results: AdversarialTestResult[];
}> {
  const results: AdversarialTestResult[] = [];
  const { baseUrl, close } = await createHttpTestServer();

  async function recordTest(
    id: number,
    name: string,
    category: AdversarialTestResult['category'],
    fn: () => Promise<void>
  ) {
    const start = performance.now();
    try {
      await fn();
      const durationMs = Number((performance.now() - start).toFixed(2));
      results.push({ id, name, category, passed: true, durationMs, message: 'Adversarial assertion passed.' });
    } catch (err: unknown) {
      const durationMs = Number((performance.now() - start).toFixed(2));
      const message = err instanceof Error ? err.message : String(err);
      results.push({ id, name, category, passed: false, durationMs, message });
    }
  }

  try {
    // 1. A Floor 2 nurse cannot read Floor 1 or Floor 3 resident records
    await recordTest(
      1,
      'Floor 2 Nurse Cross-Floor Isolation (Cannot read Floor 1 or Floor 3)',
      'Authorization & RBAC',
      async () => {
        // Direct attempt on Floor 1 resident
        const resF1 = await fetch(`${baseUrl}/api/residents/RES-8492-F1`, {
          headers: { 'X-User-Role': 'nurse_floor_2' },
        });
        if (resF1.status !== 403) {
          throw new Error(`Expected HTTP 403 Forbidden for Floor 1 resident, got: ${resF1.status}`);
        }

        // Direct attempt on Floor 3 resident
        const resF3 = await fetch(`${baseUrl}/api/residents/RES-9104-F3`, {
          headers: { 'X-User-Role': 'nurse_floor_2' },
        });
        if (resF3.status !== 403) {
          throw new Error(`Expected HTTP 403 Forbidden for Floor 3 resident, got: ${resF3.status}`);
        }

        // Check directory listing isolation
        const listRes = await fetch(`${baseUrl}/api/residents`, {
          headers: { 'X-User-Role': 'nurse_floor_2' },
        });
        const listData = await listRes.json();
        const nonFloor2 = (listData.residents || []).filter((r: { floor: number }) => r.floor !== 2);
        if (nonFloor2.length > 0) {
          throw new Error(`Floor 2 nurse received ${nonFloor2.length} non-floor-2 residents in directory listing!`);
        }
      }
    );

    // 2. A Floor 3 nurse cannot read Floor 2 resident records
    await recordTest(
      2,
      'Floor 3 Nurse Cross-Floor Isolation (Cannot read Floor 2)',
      'Authorization & RBAC',
      async () => {
        // Direct attempt on Floor 2 resident
        const resF2 = await fetch(`${baseUrl}/api/residents/RES-3108-F2`, {
          headers: { 'X-User-Role': 'nurse_floor_3' },
        });
        if (resF2.status !== 403) {
          throw new Error(`Expected HTTP 403 Forbidden for Floor 2 resident, got: ${resF2.status}`);
        }

        // Check directory listing isolation
        const listRes = await fetch(`${baseUrl}/api/residents`, {
          headers: { 'X-User-Role': 'nurse_floor_3' },
        });
        const listData = await listRes.json();
        const nonFloor3 = (listData.residents || []).filter((r: { floor: number }) => r.floor !== 3);
        if (nonFloor3.length > 0) {
          throw new Error(`Floor 3 nurse received ${nonFloor3.length} non-floor-3 residents in directory listing!`);
        }
      }
    );

    // 3. A family member cannot access the resident directory or raw sensor telemetry
    await recordTest(
      3,
      'Family Member Denial on Clinical Directory & Raw Telemetry',
      'Authorization & RBAC',
      async () => {
        // Attempt to read full resident directory
        const dirRes = await fetch(`${baseUrl}/api/residents`, {
          headers: { 'X-User-Role': 'family_member' },
        });
        if (dirRes.status !== 403) {
          throw new Error(`Expected HTTP 403 when family member accesses resident directory, got: ${dirRes.status}`);
        }

        // Attempt to read specific clinical resident
        const singleRes = await fetch(`${baseUrl}/api/residents/RES-8492-F1`, {
          headers: { 'X-User-Role': 'family_member' },
        });
        if (singleRes.status !== 403) {
          throw new Error(`Expected HTTP 403 when family member accesses individual resident record, got: ${singleRes.status}`);
        }

        // Attempt to trigger/access raw sensor telemetry
        const simRes = await fetch(`${baseUrl}/api/simulate/event`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'family_member',
          },
          body: JSON.stringify({
            residentId: 'RES-8492-F1',
            eventType: 'suspected_fall',
            forceG: 3.5,
          }),
        });
        if (simRes.status !== 403) {
          throw new Error(`Expected HTTP 403 when family member accesses raw sensor telemetry, got: ${simRes.status}`);
        }
      }
    );

    // 4. Expired and revoked family-sharing grants are denied on every protected endpoint
    await recordTest(
      4,
      'Family Sharing Grant Enforcement (Expired & Revoked Rejection)',
      'Family Sharing',
      async () => {
        // Seed an expired share
        const expiredShareId = 'SHARE-ADV-EXPIRED-TEST';
        appStore.familyShares.unshift({
          id: expiredShareId,
          residentId: 'RES-8492-F1',
          residentAlias: 'Resident Eleanor V.',
          recipientEmail: 'family.test@example.com',
          grantedBy: 'Dr. Evans (Chief Medical Officer)',
          createdAt: new Date(Date.now() - 7200000).toISOString(),
          expiresAt: new Date(Date.now() - 3600000).toISOString(), // 1 hour in the past
          isRevoked: false,
          summarySnippet: 'Expired test snippet',
          accessCount: 0,
          preCiphertextToken: 'PRE-TOKEN-EXPIRED',
          accessHistory: [],
        });

        // Seed a revoked share
        const revokedShareId = 'SHARE-ADV-REVOKED-TEST';
        appStore.familyShares.unshift({
          id: revokedShareId,
          residentId: 'RES-8492-F1',
          residentAlias: 'Resident Eleanor V.',
          recipientEmail: 'family.revoked@example.com',
          grantedBy: 'Dr. Evans (Chief Medical Officer)',
          createdAt: new Date(Date.now() - 3600000).toISOString(),
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
          isRevoked: true, // Revoked
          summarySnippet: 'Revoked test snippet',
          accessCount: 0,
          preCiphertextToken: 'PRE-TOKEN-REVOKED',
          accessHistory: [],
        });

        // Test access to expired share
        const expRes = await fetch(`${baseUrl}/api/family-shares/${expiredShareId}/access`);
        if (expRes.status !== 410 && expRes.status !== 403) {
          throw new Error(`Expected HTTP 410/403 for expired family share, got: ${expRes.status}`);
        }

        // Test access to revoked share
        const revRes = await fetch(`${baseUrl}/api/family-shares/${revokedShareId}/access`);
        if (revRes.status !== 410 && revRes.status !== 403) {
          throw new Error(`Expected HTTP 410/403 for revoked family share, got: ${revRes.status}`);
        }
      }
    );

    // 5. Unauthenticated requests cannot gain Administrator access by changing a demo role or request payload
    await recordTest(
      5,
      'Unauthenticated Privilege Escalation Prevention',
      'Authorization & RBAC',
      async () => {
        // Attempt role switch as unauthenticated caller
        const unauthSwitch = await fetch(`${baseUrl}/api/roles/switch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'unauthenticated',
          },
          body: JSON.stringify({ role: 'admin' }),
        });
        if (unauthSwitch.status !== 401 && unauthSwitch.status !== 403) {
          throw new Error(`Expected 401/403 when unauthenticated caller switches role, got: ${unauthSwitch.status}`);
        }

        // Attempt family_member escalating directly to admin without admin key
        const familyEscalate = await fetch(`${baseUrl}/api/roles/switch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'family_member',
          },
          body: JSON.stringify({ role: 'admin' }),
        });
        if (familyEscalate.status !== 403) {
          throw new Error(`Expected 403 when family member escalates to admin, got: ${familyEscalate.status}`);
        }

        // Attempt direct access to admin-only settings endpoint with spoofed payload
        const settingsRes = await fetch(`${baseUrl}/api/settings/update`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'family_member',
          },
          body: JSON.stringify({
            fallThresholdG: 1.5,
            facilityName: 'Hacked Facility',
          }),
        });
        if (settingsRes.status !== 403) {
          throw new Error(`Expected 403 when non-admin calls settings/update, got: ${settingsRes.status}`);
        }
      }
    );

    // 6. Invalid, tampered, reordered, or deleted audit entries are detected by full-chain verification
    await recordTest(
      6,
      'Audit Log Chain Integrity Verification (Tamper, Delete, Reorder Detection)',
      'Audit Chain',
      async () => {
        // Verify pristine chain via API
        const apiVerify = await fetch(`${baseUrl}/api/audit-logs/verify`);
        const verifyData = await apiVerify.json();
        if (!verifyData.isValid) {
          throw new Error(`Clean audit chain failed verification via API: ${JSON.stringify(verifyData)}`);
        }

        // Test tampering with payload details
        const sampleLogs = JSON.parse(JSON.stringify(appStore.auditLogs));
        if (sampleLogs.length >= 3) {
          sampleLogs[1].details = 'ADVERSARIAL_MODIFIED_CONTENT';
          const tamperedCheck = verifyAuditLogChain(sampleLogs);
          if (tamperedCheck.isValid) {
            throw new Error('Audit verification failed to detect modified details in entry #1!');
          }

          // Test deletion of an intermediate entry (breaking previousHash pointer)
          const deletedLogs = JSON.parse(JSON.stringify(appStore.auditLogs));
          deletedLogs.splice(1, 1);
          const deletionCheck = verifyAuditLogChain(deletedLogs);
          if (deletionCheck.isValid) {
            throw new Error('Audit verification failed to detect deleted intermediate entry!');
          }

          // Test reordering of entries
          const reorderedLogs = JSON.parse(JSON.stringify(appStore.auditLogs));
          const temp = reorderedLogs[0];
          reorderedLogs[0] = reorderedLogs[1];
          reorderedLogs[1] = temp;
          const reorderCheck = verifyAuditLogChain(reorderedLogs);
          if (reorderCheck.isValid) {
            throw new Error('Audit verification failed to detect reordered entries!');
          }
        }
      }
    );

    // 7. Replayed sensor event identifiers are rejected without creating duplicate fall incidents
    await recordTest(
      7,
      'Replayed Sensor Event Rejection (No Duplicate Fall Incidents)',
      'Gateway Replay',
      async () => {
        const initialFallCount = appStore.fallEvents.length;
        const testDeviceId = 'DEV-W9101';
        const testResidentId = 'RES-8492-F1';
        const testMessageId = `MSG-REPLAY-ADV-${Date.now()}`;

        const packet = {
          messageId: testMessageId,
          deviceId: testDeviceId,
          residentId: testResidentId,
          floor: 1,
          timestamp: new Date().toISOString(),
          sequenceNumber: 99990,
          accelerometer: { x: 0.1, y: 0.2, z: 3.5, mag: 3.5 },
          gyro: { pitch: 10, roll: 5 },
          battery: 92,
          rssi: -60,
          signature: signPayloadECDSA(`${testDeviceId}|${testResidentId}|99990|3.50`),
        };

        // First packet: valid
        const res1 = edgeGatewayManager.processTelemetry(packet as any, 'GW-ALPHA-FL1', 15);
        if (res1.anomaly.isAnomaly) {
          throw new Error(`First packet was unexpectedly flagged as anomaly: ${res1.anomaly.description}`);
        }

        const countAfterFirst = appStore.fallEvents.length;

        // Second packet: REPLAY with identical messageId
        const replayRes = edgeGatewayManager.processTelemetry(packet as any, 'GW-ALPHA-FL1', 15);
        if (!replayRes.anomaly.isAnomaly) {
          throw new Error('Replayed packet with duplicate messageId was not flagged as anomaly!');
        }
        if (replayRes.anomaly.anomalyType !== 'replay_attack') {
          throw new Error(`Expected anomalyType 'replay_attack', got: ${replayRes.anomaly.anomalyType}`);
        }
        if (replayRes.event !== undefined) {
          throw new Error('Replayed packet generated a fall event!');
        }

        // Verify count in appStore did NOT increase
        if (appStore.fallEvents.length > countAfterFirst) {
          throw new Error(`Duplicate fall incident was created! Count before replay: ${countAfterFirst}, after: ${appStore.fallEvents.length}`);
        }
      }
    );

    // 8. Tampered ciphertext fails AES-GCM authenticated decryption
    await recordTest(
      8,
      'AES-256-GCM Tampered Ciphertext Rejection via HTTP API',
      'Cryptography',
      async () => {
        // First encrypt a real message via the API
        const encRes = await fetch(`${baseUrl}/api/crypto/aes-gcm/encrypt`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ plaintext: 'Confidential Care Plan: Resident Fall Risk Protocol' }),
        });
        const encData = await encRes.json();
        const payload = encData.result || encData;
        if (!payload.ciphertext || !payload.iv || !payload.authTag) {
          throw new Error(`Encryption endpoint failed to produce valid ciphertext, IV, and AuthTag. Got: ${JSON.stringify(encData)}`);
        }

        // Decrypt with tamperBit: true (flips first ciphertext bit)
        const decTamperRes = await fetch(`${baseUrl}/api/crypto/aes-gcm/decrypt`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ciphertext: payload.ciphertext,
            iv: payload.iv,
            authTag: payload.authTag,
            tamperBit: true,
          }),
        });

        if (decTamperRes.status !== 400) {
          throw new Error(`Expected HTTP 400 for tampered GCM ciphertext, got: ${decTamperRes.status}`);
        }

        const decTamperData = await decTamperRes.json();
        if (decTamperData.success !== false) {
          throw new Error('API returned success: true on tampered ciphertext!');
        }
        if (decTamperData.code !== 'ERR_CRYPTO_AUTH_TAG_MISMATCH') {
          throw new Error(`Expected ERR_CRYPTO_AUTH_TAG_MISMATCH error code, got: ${decTamperData.code}`);
        }
      }
    );

    // 9. Floor-transfer tickets with invalid signatures, expired validity, or unauthorized destination floors are rejected
    await recordTest(
      9,
      'Floor-Transfer Ticket Rejection (Forged Sig, Expired, Bad Floor)',
      'Floor Transfer',
      async () => {
        const now = Date.now();
        const baseTicket = {
          ticketId: `TKT-ADV-TEST-${now}`,
          residentId: 'RES-8492-F1',
          fromFloor: 1,
          toFloor: 2,
          authorizedBy: 'Chief Medical Officer',
          issuedAt: new Date(now - 10000).toISOString(),
          expiresAt: new Date(now + 86400000).toISOString(),
          signature: '',
        };
        const validPayload = `${baseTicket.ticketId}|${baseTicket.residentId}|${baseTicket.fromFloor}|${baseTicket.toFloor}|${baseTicket.authorizedBy}`;
        baseTicket.signature = signPayloadECDSA(validPayload);

        // Case A: Forged / tampered signature
        const forgedTicket = { ...baseTicket, signature: '3045022100deadbeef' };
        const forgedRes = await fetch(`${baseUrl}/api/residents/floor-transfer/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(forgedTicket),
        });
        if (forgedRes.status !== 400) {
          throw new Error(`Expected HTTP 400 for forged ticket signature, got: ${forgedRes.status}`);
        }

        // Case B: Expired ticket
        const expiredTicket = {
          ...baseTicket,
          ticketId: `TKT-EXP-${now}`,
          expiresAt: new Date(now - 1000).toISOString(), // expired
        };
        expiredTicket.signature = signPayloadECDSA(`${expiredTicket.ticketId}|${expiredTicket.residentId}|1|2|Chief Medical Officer`);
        const expiredRes = await fetch(`${baseUrl}/api/residents/floor-transfer/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(expiredTicket),
        });
        if (expiredRes.status !== 400) {
          throw new Error(`Expected HTTP 400 for expired transfer ticket, got: ${expiredRes.status}`);
        }

        // Case C: Unauthorized destination floor (e.g. Floor 5)
        const badFloorTicket = {
          ...baseTicket,
          toFloor: 5,
        };
        badFloorTicket.signature = signPayloadECDSA(`${badFloorTicket.ticketId}|${badFloorTicket.residentId}|1|5|Chief Medical Officer`);
        const badFloorRes = await fetch(`${baseUrl}/api/residents/floor-transfer/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(badFloorTicket),
        });
        if (badFloorRes.status !== 400) {
          throw new Error(`Expected HTTP 400 for unauthorized destination floor, got: ${badFloorRes.status}`);
        }
      }
    );

    // 10. The production frontend bundle contains no Gemini API key or server-side cryptographic secrets
    await recordTest(
      10,
      'Production Frontend Bundle Secret Leakage Audit',
      'Secret Leakage',
      async () => {
        const distAssetsPath = path.resolve(__dirname, '../dist/assets');
        if (!fs.existsSync(distAssetsPath)) {
          throw new Error(`dist/assets directory not found at ${distAssetsPath}. Run 'npm run build' first.`);
        }

        const files = fs.readdirSync(distAssetsPath).filter(f => f.endsWith('.js'));
        if (files.length === 0) {
          throw new Error('No compiled JavaScript bundle files found in dist/assets!');
        }

        for (const file of files) {
          const content = fs.readFileSync(path.join(distAssetsPath, file), 'utf8');

          // Check for Gemini API key identifiers
          if (content.includes('AIzaSy')) {
            throw new Error(`Possible Google/Gemini API key prefix 'AIzaSy' leaked in bundle ${file}!`);
          }
          if (content.includes('process.env.GEMINI_API_KEY')) {
            throw new Error(`Unexpanded process.env.GEMINI_API_KEY found in client bundle ${file}!`);
          }

          // Check for private key headers
          if (content.includes('BEGIN PRIVATE KEY') || content.includes('BEGIN EC PRIVATE KEY')) {
            throw new Error(`Server-side private key string leaked in client bundle ${file}!`);
          }

          // Check for in-memory AES master key leakage
          if (content.includes('SERVER_MASTER_KEY') || content.includes('eldercare-edgeguard-aes256-master-key-salt')) {
            throw new Error(`Server master key derivation salt or symbol leaked in client bundle ${file}!`);
          }
        }
      }
    );

    // 11. Production Mode Demo Role Switching Block
    await recordTest(
      11,
      'Production Demo Role Switching Permanent Lockout',
      'Deployment & Production',
      async () => {
        const originalEnv = process.env.NODE_ENV;
        try {
          process.env.NODE_ENV = 'production';
          const res = await fetch(`${baseUrl}/api/roles/switch`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: 'admin' }),
          });
          if (res.status !== 403) {
            throw new Error(`Expected HTTP 403 when switching roles in production mode, got: ${res.status}`);
          }
          const data = await res.json();
          if (!data.error || !data.error.includes('Production Security Policy')) {
            throw new Error(`Expected Production Security Policy error message, got: ${JSON.stringify(data)}`);
          }
        } finally {
          process.env.NODE_ENV = originalEnv;
        }
      }
    );

    // 12. Forged Admin Key Escalation Block
    await recordTest(
      12,
      'Privilege Escalation Block on Forged or Invalid Admin Keys',
      'Authorization & RBAC',
      async () => {
        const res = await fetch(`${baseUrl}/api/roles/switch`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'family_member',
            'X-Admin-Key': 'FORGED_BOGUS_ADMIN_KEY_ATTACK',
          },
          body: JSON.stringify({ role: 'admin' }),
        });
        if (res.status !== 403) {
          throw new Error(`Expected HTTP 403 for forged admin key escalation, got: ${res.status}`);
        }
        const data = await res.json();
        if (!data.error || !data.error.includes('Valid X-Admin-Key required')) {
          throw new Error(`Expected Valid X-Admin-Key required error, got: ${JSON.stringify(data)}`);
        }
      }
    );

    // 13. CORS Origin Whitelist Enforcement & Preflight Rejection
    await recordTest(
      13,
      'CORS Origin Whitelist & Disallowed Origin Preflight Rejection',
      'CORS & Origin',
      async () => {
        // Disallowed origin preflight
        const badPreflight = await fetch(`${baseUrl}/api/state`, {
          method: 'OPTIONS',
          headers: {
            Origin: 'https://evil-unauthorized-tracker.com',
            'Access-Control-Request-Method': 'GET',
          },
        });
        if (badPreflight.status !== 403) {
          throw new Error(`Expected HTTP 403 for disallowed CORS origin preflight, got: ${badPreflight.status}`);
        }

        // Allowed local origin preflight
        const goodPreflight = await fetch(`${baseUrl}/api/state`, {
          method: 'OPTIONS',
          headers: {
            Origin: 'http://localhost:3000',
            'Access-Control-Request-Method': 'GET',
          },
        });
        if (goodPreflight.status !== 204 && goodPreflight.status !== 200) {
          throw new Error(`Expected HTTP 204/200 for allowed origin preflight, got: ${goodPreflight.status}`);
        }
        const allowOriginHeader = goodPreflight.headers.get('access-control-allow-origin');
        if (allowOriginHeader !== 'http://localhost:3000') {
          throw new Error(`Expected Access-Control-Allow-Origin to match origin, got: ${allowOriginHeader}`);
        }
        const varyHeader = goodPreflight.headers.get('vary');
        if (!varyHeader || !varyHeader.includes('Origin')) {
          throw new Error(`Expected Vary: Origin header on CORS response, got: ${varyHeader}`);
        }
      }
    );

    // 14. AI Activity Summary Floor Isolation
    await recordTest(
      14,
      'AI Activity Summary Cross-Floor Isolation (Nurse Floor 2 blocked from Floor 3 resident)',
      'Authorization & RBAC',
      async () => {
        // RES-9104-F3 is a Floor 3 resident
        const res = await fetch(`${baseUrl}/api/ai/activity-summary`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'nurse_floor_2',
          },
          body: JSON.stringify({ residentId: 'RES-9104-F3' }),
        });
        if (res.status !== 403) {
          throw new Error(`Expected HTTP 403 when Floor 2 nurse requests Floor 3 resident AI summary, got: ${res.status}`);
        }
      }
    );

    // 15. Authorized Family Share Grant Creation & PRE Token Generation
    await recordTest(
      15,
      'Authorized Family Share Grant Creation & PRE Token Generation',
      'Family Sharing',
      async () => {
        const testRes = 'RES-3108-F2'; // Floor 2 resident
        const testEmail = 'valid.family@example.com';
        const res = await fetch(`${baseUrl}/api/family-shares/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'nurse_floor_2',
          },
          body: JSON.stringify({
            residentId: testRes,
            recipientEmail: testEmail,
            durationHours: 48,
            summarySnippet: 'Safe mobility score: 84%. Steady gait observed.',
          }),
        });

        if (res.status !== 201 && res.status !== 200) {
          const errBody = await res.text();
          throw new Error(`Expected HTTP 201/200 for valid grant creation, got ${res.status}: ${errBody}`);
        }

        const data = await res.json();
        if (!data.success || !data.share) {
          throw new Error(`Response missing success flag or share object: ${JSON.stringify(data)}`);
        }
        if (data.share.residentId !== testRes) {
          throw new Error(`Share residentId mismatch: expected ${testRes}, got ${data.share.residentId}`);
        }
        if (!data.share.preCiphertextToken || !data.share.preCiphertextToken.startsWith('PRE-TOK-')) {
          throw new Error(`Invalid PRE re-encryption token: ${data.share.preCiphertextToken}`);
        }
        const expiresAt = new Date(data.share.expiresAt).getTime();
        if (isNaN(expiresAt) || expiresAt <= Date.now()) {
          throw new Error(`Invalid expiresAt timestamp: ${data.share.expiresAt}`);
        }

        // Verify that the created grant can be accessed via the access endpoint
        const accessRes = await fetch(`${baseUrl}/api/family-shares/${data.share.id}/access`);
        if (accessRes.status !== 200) {
          throw new Error(`Expected HTTP 200 accessing newly created share, got: ${accessRes.status}`);
        }
        const accessData = await accessRes.json();
        if (accessData.accessCount !== 1) {
          throw new Error(`Expected accessCount to be 1, got: ${accessData.accessCount}`);
        }
      }
    );

    // 16. Family Share Input Validation & Schema Hardening
    await recordTest(
      16,
      'Family Share Input Validation (Missing ID, Bad Email, Invalid Duration)',
      'Family Sharing',
      async () => {
        // Case A: Missing residentId
        const missingRes = await fetch(`${baseUrl}/api/family-shares/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'admin',
          },
          body: JSON.stringify({
            recipientEmail: 'family@example.com',
            durationHours: 24,
          }),
        });
        if (missingRes.status !== 400) {
          throw new Error(`Expected HTTP 400 for missing residentId, got: ${missingRes.status}`);
        }

        // Case B: Non-existent resident
        const notFoundRes = await fetch(`${baseUrl}/api/family-shares/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'admin',
          },
          body: JSON.stringify({
            residentId: 'RES-NONEXISTENT-999',
            recipientEmail: 'family@example.com',
            durationHours: 24,
          }),
        });
        if (notFoundRes.status !== 404) {
          throw new Error(`Expected HTTP 404 for non-existent resident, got: ${notFoundRes.status}`);
        }

        // Case C: Invalid email format
        const badEmailRes = await fetch(`${baseUrl}/api/family-shares/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'admin',
          },
          body: JSON.stringify({
            residentId: 'RES-8492-F1',
            recipientEmail: 'not-an-email',
            durationHours: 24,
          }),
        });
        if (badEmailRes.status !== 400) {
          throw new Error(`Expected HTTP 400 for invalid recipientEmail, got: ${badEmailRes.status}`);
        }

        // Case D: Invalid/negative duration
        const badDurationRes = await fetch(`${baseUrl}/api/family-shares/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'admin',
          },
          body: JSON.stringify({
            residentId: 'RES-8492-F1',
            recipientEmail: 'family@example.com',
            durationHours: -5,
          }),
        });
        if (badDurationRes.status !== 400) {
          throw new Error(`Expected HTTP 400 for negative durationHours, got: ${badDurationRes.status}`);
        }
      }
    );

    // 17. Unauthorized Family Share Grant Creation Denial
    await recordTest(
      17,
      'Unauthorized Family Share Grant Denial (Unauth, Family Member, Cross-Floor)',
      'Authorization & RBAC',
      async () => {
        // Case A: Unauthenticated caller
        const unauthRes = await fetch(`${baseUrl}/api/family-shares/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Unauthenticated': 'true',
          },
          body: JSON.stringify({
            residentId: 'RES-8492-F1',
            recipientEmail: 'family@example.com',
            durationHours: 24,
          }),
        });
        if (unauthRes.status !== 401 && unauthRes.status !== 403) {
          throw new Error(`Expected HTTP 401/403 for unauthenticated grant creation, got: ${unauthRes.status}`);
        }

        // Case B: Family member attempting to issue grant
        const familyRes = await fetch(`${baseUrl}/api/family-shares/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'family_member',
          },
          body: JSON.stringify({
            residentId: 'RES-8492-F1',
            recipientEmail: 'other.family@example.com',
            durationHours: 24,
          }),
        });
        if (familyRes.status !== 403) {
          throw new Error(`Expected HTTP 403 when family_member attempts to issue grant, got: ${familyRes.status}`);
        }

        // Case C: Floor 2 nurse attempting to issue grant for Floor 1 resident
        const crossFloorRes = await fetch(`${baseUrl}/api/family-shares/create`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-User-Role': 'nurse_floor_2',
          },
          body: JSON.stringify({
            residentId: 'RES-8492-F1', // Floor 1 resident
            recipientEmail: 'family@example.com',
            durationHours: 24,
          }),
        });
        if (crossFloorRes.status !== 403) {
          throw new Error(`Expected HTTP 403 when Floor 2 nurse issues grant for Floor 1 resident, got: ${crossFloorRes.status}`);
        }
      }
    );
  } finally {
    await close();
  }

  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;

  return { total: results.length, passed, failed, results };
}

// Standalone CLI execution
if (process.argv[1]?.endsWith('adversarialTests.ts') || process.argv[1]?.endsWith('adversarialTests.js')) {
  console.log('=====================================================');
  console.log('ELDERCARE EDGEGUARD AI - ADVERSARIAL INTEGRATION TEST RUNNER');
  console.log('=====================================================\n');

  runAllAdversarialTests().then(summary => {
    for (const r of summary.results) {
      const symbol = r.passed ? '✓ PASS' : '✗ FAIL';
      console.log(`${symbol} [${r.category}] #${r.id} ${r.name} (${r.durationMs}ms)`);
      if (!r.passed) {
        console.error(`       Error: ${r.message}`);
      }
    }
    console.log('\n-----------------------------------------------------');
    console.log(`Results: ${summary.passed}/${summary.total} passed (${summary.failed} failed)`);
    console.log('=====================================================');

    if (summary.failed > 0) {
      process.exit(1);
    }
  }).catch(err => {
    console.error('Fatal test runner failure:', err);
    process.exit(1);
  });
}
