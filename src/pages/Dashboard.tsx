import { useState } from 'react';
import { Clock, AlertTriangle, CheckCircle, ArrowUpCircle, Lock, Unlock, Download, Upload, KeyRound, Search } from 'lucide-react';
import { useHolds } from '@/hooks/useHolds';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';
import { HoldCard } from '@/components';
import { CATEGORY_INFO, STATUS_INFO, type HoldCategory, type HoldStatus } from '@/lib/types';
import { calculateUrgency } from '@/lib/utils';
import { downloadFile, generateBatchICal, generateCSV } from '@/lib/integrations';
import { encryptVaultBackup, decryptVaultBackup } from '@/lib/security';
import './Dashboard.css';

export function Dashboard() {
  const { holds, loading, importHolds } = useHolds();
  const { user, isLocked, unlock, changePassword, resendVerificationEmail } = useAuth();
  const { addNotification } = useNotifications();
  const [resendingVerification, setResendingVerification] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState('');
  const [unlockError, setUnlockError] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  // Search, filter & resolved history
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<HoldCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<HoldStatus | 'all'>('all');
  const [showAllResolved, setShowAllResolved] = useState(false);

  // Encrypted export / import passphrase UI
  const [showExportPanel, setShowExportPanel] = useState(false);
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [pendingEncryptedImport, setPendingEncryptedImport] = useState<string | null>(null);
  const [importPassphrase, setImportPassphrase] = useState('');

  // Password rotation UI
  const [showSecurityPanel, setShowSecurityPanel] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [rotatingPw, setRotatingPw] = useState(false);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlocking(true);
    setUnlockError('');
    try {
      await unlock(unlockPassword);
      setUnlockPassword('');
    } catch {
      setUnlockError('Incorrect password');
    } finally {
      setUnlocking(false);
    }
  };

  const handleEncryptedExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exportPassphrase.trim()) return;
    try {
      const encryptedJson = await encryptVaultBackup(holds, exportPassphrase);
      downloadFile(encryptedJson, `hold-backup-${new Date().toISOString().split('T')[0]}.enc.json`, 'application/json');
      setExportPassphrase('');
      setShowExportPanel(false);
      addNotification({
        type: 'success',
        title: 'Encrypted Backup Exported',
        message: 'Your holds were encrypted with your backup passphrase.',
      });
    } catch (err) {
      addNotification({
        type: 'error',
        title: 'Export Failed',
        message: err instanceof Error ? err.message : 'Could not encrypt backup.',
      });
    }
  };

  const handlePlaintextExport = () => {
    const data = JSON.stringify(holds, null, 2);
    downloadFile(data, `hold-backup-${new Date().toISOString().split('T')[0]}.json`, 'application/json');
    setShowExportPanel(false);
    addNotification({
      type: 'warning',
      title: 'Plaintext Backup Exported',
      message: 'This JSON file is unencrypted. Store it securely.',
    });
  };

  const handleBatchICalExport = () => {
    const ics = generateBatchICal(activeHolds);
    downloadFile(ics, `holds-active-${new Date().toISOString().split('T')[0]}.ics`, 'text/calendar');
    setShowExportPanel(false);
  };

  const handleCsvExport = () => {
    const csv = generateCSV(filteredHolds);
    downloadFile(csv, `holds-${new Date().toISOString().split('T')[0]}.csv`, 'text/csv;charset=utf-8');
    setShowExportPanel(false);
  };

  const runImportFromText = async (rawText: string, passphrase?: string) => {
    const importedData = await decryptVaultBackup(rawText, passphrase);
    const { imported, skipped } = await importHolds(importedData);
    addNotification({
      type: imported > 0 ? 'success' : 'warning',
      title: 'Vault Import Complete',
      message:
        skipped > 0
          ? `Imported ${imported} hold(s), skipped ${skipped} invalid item(s).`
          : `Imported ${imported} hold(s) into your encrypted vault.`,
    });
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const input = e.target;
    if (!file) return;

    if (isLocked) {
      addNotification({
        type: 'warning',
        title: 'Vault Locked',
        message: 'Unlock your vault before importing records.',
      });
      input.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const rawText = event.target?.result as string;
      try {
        await runImportFromText(rawText);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Invalid backup file.';
        if (msg.includes('Passphrase required')) {
          setPendingEncryptedImport(rawText);
        } else {
          addNotification({
            type: 'error',
            title: 'Import Failed',
            message: msg,
          });
        }
      } finally {
        input.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleEncryptedImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEncryptedImport || !importPassphrase) return;
    try {
      await runImportFromText(pendingEncryptedImport, importPassphrase);
      setPendingEncryptedImport(null);
      setImportPassphrase('');
    } catch (err) {
      addNotification({
        type: 'error',
        title: 'Decryption Failed',
        message: err instanceof Error ? err.message : 'Incorrect backup passphrase.',
      });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setRotatingPw(true);
    try {
      await changePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setShowSecurityPanel(false);
      addNotification({
        type: 'success',
        title: 'Password Updated',
        message: 'Your vault keys were re-wrapped with your new password.',
      });
    } catch (err) {
      addNotification({
        type: 'error',
        title: 'Password Change Failed',
        message: err instanceof Error ? err.message : 'Could not update password.',
      });
    } finally {
      setRotatingPw(false);
    }
  };

  if (loading && !isLocked) {
    return (
      <div className="dashboard">
        <div className="dashboard__loading">
          <div className="dashboard__spinner" />
          <p>Loading your holds...</p>
        </div>
      </div>
    );
  }

  // Calculate stats
  const stats = {
    pending: holds.filter(h => h.status === 'pending').length,
    overdue: holds.filter(h => h.status === 'overdue').length,
    escalated: holds.filter(h => h.status === 'escalated').length,
    resolved: holds.filter(h => h.status === 'resolved').length,
  };

  // Filter holds by search, category, status
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredHolds = holds.filter(h => {
    if (categoryFilter !== 'all' && h.category !== categoryFilter) return false;
    if (statusFilter !== 'all' && h.status !== statusFilter) return false;
    if (normalizedQuery) {
      const matchTitle = h.title.toLowerCase().includes(normalizedQuery);
      const matchCounterparty = h.counterparty.toLowerCase().includes(normalizedQuery);
      if (!matchTitle && !matchCounterparty) return false;
    }
    return true;
  });

  // Sort holds by urgency (most urgent first), excluding resolved
  const activeHolds = filteredHolds
    .filter(h => h.status !== 'resolved')
    .sort((a, b) => calculateUrgency(b) - calculateUrgency(a));

  const resolvedHolds = filteredHolds.filter(h => h.status === 'resolved');
  const visibleResolvedHolds = showAllResolved ? resolvedHolds : resolvedHolds.slice(0, 3);

  return (
    <div className="dashboard">
      <header className="dashboard__header">
        <h1 className="dashboard__title">What's Blocking You</h1>
        <p className="dashboard__subtitle">
          {activeHolds.length === 0
            ? "You're all clear! No pending items."
            : `${activeHolds.length} pending ${activeHolds.length === 1 ? 'item' : 'items'} waiting for resolution`
          }
        </p>
        <div className="dashboard__actions">
          <button
            className="dashboard__action-btn"
            onClick={() => setShowExportPanel(v => !v)}
            title="Export Vault"
          >
            <Download size={18} />
            <span>Export</span>
          </button>
          <label className="dashboard__action-btn" title="Import Vault">
            <Upload size={18} />
            <span>Import</span>
            <input
              type="file"
              accept=".json"
              onChange={handleImport}
              style={{ display: 'none' }}
            />
          </label>
          <button
            className="dashboard__action-btn"
            onClick={() => setShowSecurityPanel(v => !v)}
            title="Vault Security"
          >
            <KeyRound size={18} />
            <span>Security</span>
          </button>
        </div>
      </header>

      {showExportPanel && (
        <div className="panel-reveal" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', marginBottom: '1.5rem' }}>
          <form onSubmit={handleEncryptedExport} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="password"
              placeholder="Backup passphrase (for encrypted export)"
              value={exportPassphrase}
              onChange={(e) => setExportPassphrase(e.target.value)}
              style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', flex: 1, minWidth: '220px' }}
            />
            <button type="submit" className="dashboard__action-btn" disabled={!exportPassphrase.trim()}>
              Export Encrypted
            </button>
            <button type="button" className="dashboard__action-btn" onClick={handlePlaintextExport}>
              Export Plaintext
            </button>
            <button type="button" className="dashboard__action-btn" onClick={handleBatchICalExport}>
              Export .ics
            </button>
            <button type="button" className="dashboard__action-btn" onClick={handleCsvExport}>
              Export CSV
            </button>
          </form>
        </div>
      )}

      {pendingEncryptedImport && (
        <div className="panel-reveal" style={{ background: '#eff6ff', border: '1px solid #93c5fd', borderRadius: '8px', padding: '1rem', marginBottom: '1.5rem' }}>
          <form onSubmit={handleEncryptedImportSubmit} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="password"
              placeholder="Enter passphrase to decrypt backup"
              value={importPassphrase}
              onChange={(e) => setImportPassphrase(e.target.value)}
              style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', flex: 1, minWidth: '220px' }}
            />
            <button type="submit" className="dashboard__action-btn">Decrypt & Import</button>
            <button type="button" className="dashboard__action-btn" onClick={() => { setPendingEncryptedImport(null); setImportPassphrase(''); }}>
              Cancel
            </button>
          </form>
        </div>
      )}

      {showSecurityPanel && (
        <div className="panel-reveal" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem', marginBottom: '1.5rem' }}>
          <h3 style={{ margin: '0 0 0.75rem', fontSize: '0.95rem' }}>Change Vault Password</h3>
          <form onSubmit={handleChangePassword} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="password"
              placeholder="Current password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              required
              style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', flex: 1, minWidth: '180px' }}
            />
            <input
              type="password"
              placeholder="New password (min 6 chars)"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              required
              minLength={6}
              style={{ padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1', flex: 1, minWidth: '180px' }}
            />
            <button type="submit" className="dashboard__action-btn" disabled={rotatingPw}>
              {rotatingPw ? 'Rotating...' : 'Update Password'}
            </button>
          </form>
        </div>
      )}

      {/* Email Verification Banner */}
      {user && user.emailVerified === false && (
        <div style={{
          background: '#fefce8',
          border: '1px solid #facc15',
          borderRadius: '8px',
          padding: '0.75rem 1rem',
          marginBottom: '1.5rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem',
          flexWrap: 'wrap',
          color: '#854d0e',
          fontSize: '0.875rem',
        }}>
          <span>Please verify your email address (<strong>{user.email}</strong>) to secure account recovery.</span>
          <button
            type="button"
            className="dashboard__action-btn"
            disabled={resendingVerification}
            onClick={async () => {
              setResendingVerification(true);
              try {
                await resendVerificationEmail?.();
                addNotification({ type: 'success', title: 'Verification Sent', message: 'Check your inbox for the verification link.' });
              } catch {
                addNotification({ type: 'error', title: 'Send Failed', message: 'Could not send verification email right now.' });
              } finally {
                setResendingVerification(false);
              }
            }}
          >
            {resendingVerification ? 'Sending...' : 'Resend Email'}
          </button>
        </div>
      )}

      {/* Unlock Vault UI */}
      {isLocked && (
        <div className="dashboard__locked-banner" style={{
          background: '#fee2e2',
          border: '1px solid #ef4444',
          borderRadius: '8px',
          padding: '1rem',
          marginBottom: '2rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#991b1b' }}>
            <Lock size={20} />
            <span style={{ fontWeight: 600 }}>Vault Locked</span>
            <span style={{ fontSize: '0.9rem' }}> - Re-enter password to decrypt your data</span>
          </div>

          <form onSubmit={handleUnlock} style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              type="password"
              placeholder="Enter password to unlock"
              value={unlockPassword}
              onChange={(e) => setUnlockPassword(e.target.value)}
              style={{
                padding: '0.5rem',
                borderRadius: '4px',
                border: '1px solid #d1d5db',
                flex: 1
              }}
            />
            <button
              type="submit"
              disabled={unlocking}
              style={{
                background: '#dc2626',
                color: 'white',
                border: 'none',
                padding: '0.5rem 1rem',
                borderRadius: '4px',
                cursor: unlocking ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              {unlocking ? 'Unlocking...' : <><Unlock size={16} /> Unlock</>}
            </button>
          </form>
          {unlockError && <p style={{ color: '#dc2626', fontSize: '0.875rem', margin: 0 }}>{unlockError}</p>}
        </div>
      )}

      <div className="dashboard__stats">
        <div className="dashboard__stat dashboard__stat--pending">
          <Clock size={20} />
          <span className="dashboard__stat-value">{stats.pending}</span>
          <span className="dashboard__stat-label">Pending</span>
        </div>
        <div className="dashboard__stat dashboard__stat--overdue">
          <AlertTriangle size={20} />
          <span className="dashboard__stat-value">{stats.overdue}</span>
          <span className="dashboard__stat-label">Overdue</span>
        </div>
        <div className="dashboard__stat dashboard__stat--escalated">
          <ArrowUpCircle size={20} />
          <span className="dashboard__stat-value">{stats.escalated}</span>
          <span className="dashboard__stat-label">Escalated</span>
        </div>
        <div className="dashboard__stat dashboard__stat--resolved">
          <CheckCircle size={20} />
          <span className="dashboard__stat-value">{stats.resolved}</span>
          <span className="dashboard__stat-label">Resolved</span>
        </div>
      </div>

      {holds.length > 0 && (
        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '200px' }}>
            <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input
              type="text"
              placeholder="Search holds by title or counterparty..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ width: '100%', padding: '0.5rem 0.75rem 0.5rem 2.25rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}
            />
          </div>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as HoldCategory | 'all')}
            style={{ padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0', background: 'white' }}
          >
            <option value="all">All Categories</option>
            {Object.values(CATEGORY_INFO).map(cat => (
              <option key={cat.id} value={cat.id}>{cat.label}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as HoldStatus | 'all')}
            style={{ padding: '0.5rem 0.75rem', borderRadius: '8px', border: '1px solid #e2e8f0', background: 'white' }}
          >
            <option value="all">All Statuses</option>
            {Object.entries(STATUS_INFO).map(([val, info]) => (
              <option key={val} value={val}>{info.label}</option>
            ))}
          </select>
        </div>
      )}

      {activeHolds.length > 0 && (
        <section className="dashboard__section">
          <h2 className="dashboard__section-title">
            {stats.overdue > 0 ? 'Needs Your Attention' : 'Active Holds'}
          </h2>
          <div className="dashboard__holds">
            {activeHolds.map(hold => (
              <HoldCard key={hold.id} hold={hold} />
            ))}
          </div>
        </section>
      )}

      {resolvedHolds.length > 0 && (
        <section className="dashboard__section dashboard__section--resolved">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 className="dashboard__section-title">
              {showAllResolved ? 'All Resolved' : 'Recently Resolved'}
            </h2>
            {resolvedHolds.length > 3 && (
              <button
                type="button"
                className="dashboard__action-btn"
                onClick={() => setShowAllResolved(v => !v)}
              >
                {showAllResolved ? 'Show Recent' : `Show All (${resolvedHolds.length})`}
              </button>
            )}
          </div>
          <div className="dashboard__holds">
            {visibleResolvedHolds.map(hold => (
              <HoldCard key={hold.id} hold={hold} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
