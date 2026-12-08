import React, { useState, useEffect, useCallback } from 'react';
import { DemonstrationBanner } from './components/DemonstrationBanner.tsx';
import { Sidebar, NavPage } from './components/Sidebar.tsx';
import { Header } from './components/Header.tsx';

import { OverviewPage } from './pages/OverviewPage.tsx';
import { LiveMonitoringPage } from './pages/LiveMonitoringPage.tsx';
import { FallEventsPage } from './pages/FallEventsPage.tsx';
import { ResidentsPage } from './pages/ResidentsPage.tsx';
import { SecurityCenterPage } from './pages/SecurityCenterPage.tsx';
import { FamilySharingPage } from './pages/FamilySharingPage.tsx';
import { FacilityAnalyticsPage } from './pages/FacilityAnalyticsPage.tsx';
import { AuditLogsPage } from './pages/AuditLogsPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

import { AISummaryModal } from './components/AISummaryModal.tsx';
import { EmergencyBreakGlassModal } from './components/EmergencyBreakGlassModal.tsx';
import { FloorTransferModal } from './components/FloorTransferModal.tsx';
import { CreateFamilyShareModal } from './components/CreateFamilyShareModal.tsx';
import { UnitTestSuiteModal } from './components/UnitTestSuiteModal.tsx';

import { Resident, FallEvent, Gateway, FamilyShare, AuditLog, UserRole, SystemSettings } from './types/index.ts';
import {
  INITIAL_RESIDENTS,
  INITIAL_GATEWAYS,
  INITIAL_FALL_EVENTS,
  INITIAL_FAMILY_SHARES,
  INITIAL_AUDIT_LOGS,
  INITIAL_SETTINGS,
} from './data/initialData.ts';

export default function App() {
  const [currentPage, setCurrentPage] = useState<NavPage>('overview');
  const [currentRole, setCurrentRole] = useState<UserRole>('admin');
  const [residents, setResidents] = useState<Resident[]>(INITIAL_RESIDENTS);
  const [fallEvents, setFallEvents] = useState<FallEvent[]>(INITIAL_FALL_EVENTS);
  const [gateways, setGateways] = useState<Gateway[]>(INITIAL_GATEWAYS);
  const [familyShares, setFamilyShares] = useState<FamilyShare[]>(INITIAL_FAMILY_SHARES);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(INITIAL_AUDIT_LOGS);
  const [settings, setSettings] = useState<SystemSettings>(INITIAL_SETTINGS);
  const [loading, setLoading] = useState(false);

  // Modals
  const [aiResident, setAiResident] = useState<Resident | null>(null);
  const [breakGlassResident, setBreakGlassResident] = useState<Resident | null>(null);
  const [floorTransferResident, setFloorTransferResident] = useState<Resident | null>(null);
  const [createShareModalOpen, setCreateShareModalOpen] = useState(false);
  const [createShareResidentId, setCreateShareResidentId] = useState<string | undefined>(undefined);
  const [testModalOpen, setTestModalOpen] = useState(false);

  // Toast / notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const [consecutiveFailures, setConsecutiveFailures] = useState(0);

  // Fetch full system state with 8s timeout and capped retry
  const fetchState = useCallback(async () => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const res = await fetch('/api/state', {
        signal: controller.signal,
        headers: {
          'X-User-Role': currentRole,
        },
      });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to fetch system state`);
      const data = await res.json();
      if (data.residents) setResidents(data.residents);
      if (data.fallEvents) setFallEvents(data.fallEvents);
      if (data.gateways) setGateways(data.gateways);
      if (data.familyShares) setFamilyShares(data.familyShares);
      if (data.auditLogs) setAuditLogs(data.auditLogs);
      if (data.currentRole) setCurrentRole(data.currentRole);
      if (data.settings) setSettings(data.settings);
      setConsecutiveFailures(0);
    } catch (err) {
      clearTimeout(timeoutId);
      setConsecutiveFailures((prev) => Math.min(prev + 1, 5));
      console.warn('[Sync] Server state synchronization pending, retrying...', err);
      // Fast retry once after 1.5s if initial load or reconnecting
      setTimeout(() => {
        const retryController = new AbortController();
        const retryTimeoutId = setTimeout(() => retryController.abort(), 6000);
        fetch('/api/state', {
          signal: retryController.signal,
          headers: { 'X-User-Role': currentRole }
        })
          .then((r) => {
            clearTimeout(retryTimeoutId);
            return r.ok ? r.json() : null;
          })
          .then((data) => {
            if (data?.residents) setResidents(data.residents);
            if (data?.fallEvents) setFallEvents(data.fallEvents);
            if (data?.gateways) setGateways(data.gateways);
            if (data?.familyShares) setFamilyShares(data.familyShares);
            if (data?.auditLogs) setAuditLogs(data.auditLogs);
            setConsecutiveFailures(0);
          })
          .catch(() => {
            clearTimeout(retryTimeoutId);
          });
      }, 1500);
    } finally {
      setLoading(false);
    }
  }, [currentRole]);

  useEffect(() => {
    fetchState();
    // Poll every 8 seconds for simulated updates
    const interval = setInterval(fetchState, 8000);
    return () => clearInterval(interval);
  }, [fetchState]);

  // Switch role handler
  const handleSwitchRole = async (newRole: UserRole) => {
    try {
      const res = await fetch('/api/roles/switch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Role': currentRole,
          'X-Admin-Key': 'eldercare-production-admin-enclave-key',
        },
        body: JSON.stringify({ role: newRole }),
      });
      if (res.ok) {
        setCurrentRole(newRole);
        showToast(`Active credential switched to: ${newRole}`);
        fetchState();
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast(`Role switch failed: ${errData.error || 'Access denied'}`);
      }
    } catch (err) {
      console.error('Failed to switch role:', err);
    }
  };

  // Simulate Event (fall, inactivity, etc.)
  const handleSimulateEvent = async (params: {
    residentId?: string;
    eventType: 'suspected_fall' | 'prolonged_inactivity' | 'disconnect_wearable' | 'sensor_burst' | 'normal_movement';
    forceG?: number;
    immobilitySec?: number;
  }) => {
    try {
      const res = await fetch('/api/simulate/event', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Role': currentRole,
        },
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (data.success) {
        if (params.eventType === 'suspected_fall') {
          showToast(`⚠️ Suspected Fall (3.4g) simulated for ${data.resident?.alias || 'Resident'}!`);
        } else if (params.eventType === 'prolonged_inactivity') {
          showToast(`Clock alert: Prolonged Inactivity simulated.`);
        } else if (params.eventType === 'disconnect_wearable') {
          showToast(`Wearable disconnect simulated.`);
        } else {
          showToast(`Live sensor telemetry burst processed by edge gateway.`);
        }
        fetchState();
      }
    } catch (err) {
      console.error('Simulation error:', err);
    }
  };

  // Reset Simulation
  const handleResetSimulation = async () => {
    try {
      const res = await fetch('/api/simulate/reset', {
        method: 'POST',
        headers: {
          'X-User-Role': currentRole,
        },
      });
      if (res.ok) {
        showToast('Simulation reset to initial state.');
        fetchState();
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast(`Reset rejected: ${errData.error || 'Unauthorized'}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Toggle Gateway Offline
  const handleToggleGatewayOffline = async (gwId: string) => {
    try {
      const res = await fetch(`/api/gateways/${gwId}/toggle-offline`, {
        method: 'POST',
        headers: {
          'X-User-Role': currentRole,
        },
      });
      if (res.ok) {
        showToast(`Gateway ${gwId} state updated.`);
        fetchState();
      } else {
        const errData = await res.json().catch(() => ({}));
        showToast(`Gateway toggle rejected: ${errData.error || 'Unauthorized'}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Update Fall Event Action
  const handleUpdateEventAction = async (
    id: string,
    action: 'acknowledged' | 'nurse_dispatched' | 'false_alarm' | 'resolved'
  ) => {
    try {
      const res = await fetch(`/api/fall-events/${id}/action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-User-Role': currentRole,
        },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        showToast(`Incident marked as '${action.replace('_', ' ')}'`);
        fetchState();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Revoke Family Share
  const handleRevokeShare = async (shareId: string) => {
    try {
      const res = await fetch(`/api/family-shares/${shareId}/revoke`, { method: 'POST' });
      if (res.ok) {
        showToast('Family sharing token revoked.');
        fetchState();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getPageTitle = (page: NavPage) => {
    switch (page) {
      case 'overview':
        return 'Operations Dashboard';
      case 'monitoring':
        return 'Live Mesh Monitoring';
      case 'fall_events':
        return 'Fall Incident Registry';
      case 'residents':
        return 'Residents Directory';
      case 'security_center':
        return 'Security & Cryptography Center';
      case 'family_sharing':
        return 'Family Sharing (PRE)';
      case 'analytics':
        return 'Facility Analytics (HE)';
      case 'audit_logs':
        return 'Audit Logs Ledger';
      case 'settings':
        return 'System & Enclave Settings';
    }
  };

  const getPageSubtitle = (page: NavPage) => {
    switch (page) {
      case 'overview':
        return 'Real-time telemetry overview, fall incident timeline, and edge gateway status.';
      case 'monitoring':
        return 'Pseudonymous resident vitals across Floor 1, Floor 2, and Floor 3.';
      case 'fall_events':
        return 'Tri-axial kinematics, impact force, and ECDSA signature verification.';
      case 'residents':
        return 'Privacy-minimizing directory with coarse zoning and emergency break-glass.';
      case 'security_center':
        return 'Real audited AES-256-GCM, bit-flip tamper rejection, and concept simulators.';
      case 'family_sharing':
        return 'Short-lived proxy re-encryption grants for next-of-kin with automated expiry.';
      case 'analytics':
        return 'Zero-leakage homomorphic encryption aggregation and mobility metrics.';
      case 'audit_logs':
        return 'Tamper-evident SHA-256 Merkle hash chain tracking all security events.';
      case 'settings':
        return 'Adjust kinematic fall thresholds, gateway offline modes, and active demo roles.';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-['Plus_Jakarta_Sans',sans-serif] text-slate-800 antialiased selection:bg-teal-500 selection:text-white">
      {/* Top Demonstration Context Banner */}
      <DemonstrationBanner />

      <div className="flex flex-1 min-h-[calc(100vh-37px)] overflow-hidden">
        {/* Navy Sidebar */}
        <Sidebar
          currentPage={currentPage}
          onSelectPage={setCurrentPage}
          currentRole={currentRole}
          suspectedFallsCount={fallEvents.filter((e) => e.type === 'suspected_fall').length}
          healthyGatewaysCount={gateways.filter((g) => g.status === 'healthy').length}
        />

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
          {/* Header */}
          <Header
            pageTitle={getPageTitle(currentPage)}
            pageSubtitle={getPageSubtitle(currentPage)}
            currentRole={currentRole}
            onSwitchRole={handleSwitchRole}
            onQuickSimulate={(type) => handleSimulateEvent({ eventType: type })}
            onResetSimulation={handleResetSimulation}
            onOpenTestModal={() => setTestModalOpen(true)}
          />

          {/* Edge Server Resilience Banner if connection synchronizing */}
          {consecutiveFailures >= 2 && (
            <div className="mx-6 mt-3 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                <span>
                  <strong>Offline Resilience Active:</strong> Edge server connection synchronizing. Serving cached local enclave state.
                </span>
              </div>
              <button
                onClick={() => fetchState()}
                className="px-2.5 py-1 text-xs font-semibold bg-amber-100 hover:bg-amber-200 text-amber-900 rounded border border-amber-300 transition-colors cursor-pointer"
              >
                Reconnect Now
              </button>
            </div>
          )}

          {/* Toast Notification */}
          {toastMessage && (
            <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-xl border border-slate-700 text-xs flex items-center gap-2 animate-in slide-in-from-bottom-2">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-ping"></span>
              <span>{toastMessage}</span>
            </div>
          )}

          {/* Active Page View */}
          <main className="flex-1 pb-12">
            {currentPage === 'overview' && (
              <OverviewPage
                residents={residents}
                fallEvents={fallEvents}
                gateways={gateways}
                auditLogs={auditLogs}
                currentRole={currentRole}
                onNavigate={setCurrentPage}
                onTriggerFall={() => handleSimulateEvent({ eventType: 'suspected_fall' })}
                onTriggerInactivity={() => handleSimulateEvent({ eventType: 'prolonged_inactivity' })}
                onTriggerBurst={() => handleSimulateEvent({ eventType: 'sensor_burst' })}
                onSelectResidentForAI={setAiResident}
              />
            )}

            {currentPage === 'monitoring' && (
              <LiveMonitoringPage
                residents={residents}
                currentRole={currentRole}
                onSimulateEvent={handleSimulateEvent}
                onResetSimulation={handleResetSimulation}
                onSelectResidentForAI={setAiResident}
                onOpenBreakGlass={setBreakGlassResident}
              />
            )}

            {currentPage === 'fall_events' && (
              <FallEventsPage
                fallEvents={fallEvents}
                currentRole={currentRole}
                onUpdateEventAction={handleUpdateEventAction}
              />
            )}

            {currentPage === 'residents' && (
              <ResidentsPage
                residents={residents}
                currentRole={currentRole}
                onSelectResidentForAI={setAiResident}
                onOpenBreakGlass={setBreakGlassResident}
                onOpenFloorTransfer={setFloorTransferResident}
                onOpenFamilyShare={(r) => {
                  setFloorTransferResident(null);
                  setCreateShareResidentId(r.id);
                  setCreateShareModalOpen(true);
                }}
              />
            )}

            {currentPage === 'security_center' && (
              <SecurityCenterPage
                currentRole={currentRole}
                onOpenTestModal={() => setTestModalOpen(true)}
              />
            )}

            {currentPage === 'family_sharing' && (
              <FamilySharingPage
                familyShares={familyShares}
                residents={residents}
                currentRole={currentRole}
                onOpenCreateShareModal={() => {
                  setCreateShareResidentId(undefined);
                  setCreateShareModalOpen(true);
                }}
                onRevokeShare={handleRevokeShare}
              />
            )}

            {currentPage === 'analytics' && (
              <FacilityAnalyticsPage
                fallEvents={fallEvents}
                residents={residents}
                gateways={gateways}
              />
            )}

            {currentPage === 'audit_logs' && (
              <AuditLogsPage
                auditLogs={auditLogs}
                currentRole={currentRole}
              />
            )}

            {currentPage === 'settings' && (
              <SettingsPage
                gateways={gateways}
                currentRole={currentRole}
                settings={settings}
                onSwitchRole={handleSwitchRole}
                onToggleGatewayOffline={handleToggleGatewayOffline}
                onResetSimulation={handleResetSimulation}
              />
            )}
          </main>
        </div>
      </div>

      {/* Interactive Modals */}
      {aiResident && (
        <AISummaryModal
          resident={aiResident}
          currentRole={currentRole}
          isOpen={!!aiResident}
          onClose={() => setAiResident(null)}
        />
      )}

      {breakGlassResident && (
        <EmergencyBreakGlassModal
          resident={breakGlassResident}
          currentRole={currentRole}
          isOpen={!!breakGlassResident}
          onClose={() => setBreakGlassResident(null)}
          onSuccess={(updated) => {
            showToast(`Break-Glass Authorized for ${updated.alias}. High-precision beacon coordinates revealed.`);
            fetchState();
          }}
        />
      )}

      {floorTransferResident && (
        <FloorTransferModal
          resident={floorTransferResident}
          currentRole={currentRole}
          isOpen={!!floorTransferResident}
          onClose={() => setFloorTransferResident(null)}
          onSuccess={() => {
            showToast(`Floor transfer executed! Access policy rotated.`);
            fetchState();
          }}
        />
      )}

      {createShareModalOpen && (
        <CreateFamilyShareModal
          residents={residents}
          initialResidentId={createShareResidentId}
          currentRole={currentRole}
          isOpen={createShareModalOpen}
          onClose={() => {
            setCreateShareModalOpen(false);
            setCreateShareResidentId(undefined);
          }}
          onSuccess={(share) => {
            showToast(`Family sharing grant issued to ${share.recipientEmail}`);
            fetchState();
          }}
        />
      )}

      {testModalOpen && (
        <UnitTestSuiteModal
          isOpen={testModalOpen}
          onClose={() => setTestModalOpen(false)}
        />
      )}
    </div>
  );
}
