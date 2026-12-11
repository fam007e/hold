import { Shield, Lock, FileText, Repeat, BookOpen, ExternalLink } from 'lucide-react';
import { BrandLogo } from '@/components';

export function ProjectSite() {
  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', padding: '4rem 1.5rem 5rem', color: 'var(--color-text-primary)' }}>
      <header style={{ marginBottom: '3.5rem', borderBottom: '1px solid var(--color-border)', paddingBottom: '2.5rem' }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.35rem 0.75rem', borderRadius: '999px', background: 'rgba(99, 102, 241, 0.14)', color: '#a5b4fc', fontSize: '0.8rem', fontWeight: 600, marginBottom: '1.25rem' }}>
          <Lock size={14} />
          <span>Zero-Knowledge Pending Life Manager</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', marginBottom: '1rem' }}>
          <BrandLogo size={44} />
          <h1 style={{ fontSize: 'clamp(2rem, 4vw, 3rem)', fontWeight: 800, letterSpacing: '-0.02em', margin: 0 }}>
            HOLD
          </h1>
        </div>
        <p style={{ fontSize: '1.125rem', color: 'var(--color-text-secondary)', maxWidth: '680px', marginBottom: '2rem' }}>
          A client-side encrypted tracking and escalation engine for pending life events: insurance claims, refunds, government permits, HR requests, and academic records.
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <a
            href="https://github.com/fam007e/hold"
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.25rem', borderRadius: '0.5rem', background: 'var(--color-primary)', color: '#fff', fontWeight: 600, fontSize: '0.9375rem' }}
          >
            <span>Source on GitHub</span>
            <ExternalLink size={16} />
          </a>
          <a
            href="https://github.com/fam007e/hold/wiki"
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', padding: '0.65rem 1.25rem', borderRadius: '0.5rem', background: 'var(--color-surface-elevated)', border: '1px solid var(--color-border)', color: 'var(--color-text-primary)', fontWeight: 600, fontSize: '0.9375rem' }}
          >
            <BookOpen size={16} />
            <span>Documentation &amp; Wiki</span>
          </a>
        </div>
      </header>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '3.5rem' }}>
        <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.75rem', padding: '1.5rem' }}>
          <Shield size={20} color="#818cf8" style={{ marginBottom: '0.75rem' }} />
          <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.4rem' }}>Zero-Knowledge Vault</h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
            PBKDF2-SHA256 (600,000 iterations) wraps non-exportable AES-GCM-256 and HMAC-SHA256 master keys entirely in the browser.
          </p>
        </div>

        <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.75rem', padding: '1.5rem' }}>
          <FileText size={20} color="#818cf8" style={{ marginBottom: '0.75rem' }} />
          <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.4rem' }}>Leverage &amp; Follow-Ups</h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
            Tone-aware templates paired with statutory benchmarks (FCBA, HIPAA/ACA, FOIA, FERPA) and direct escalation links.
          </p>
        </div>

        <div style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.75rem', padding: '1.5rem' }}>
          <Repeat size={20} color="#818cf8" style={{ marginBottom: '0.75rem' }} />
          <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.4rem' }}>Portable &amp; Recurring</h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
            Encrypted evidence attachments, passphrase-protected vault backups, batch .ics/CSV export, and automatic recurring rollover.
          </p>
        </div>
      </section>

      <section style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: '0.75rem', padding: '1.5rem' }}>
        <h2 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.5rem' }}>Running the Live App</h2>
        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)', marginBottom: '0.75rem' }}>
          This static deployment is in documentation mode because Firebase environment variables (<code>VITE_FIREBASE_API_KEY</code>, <code>VITE_FIREBASE_AUTH_DOMAIN</code>, <code>VITE_FIREBASE_PROJECT_ID</code>) are not configured in GitHub Actions secrets.
        </p>
        <p style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
          See the <a href="https://github.com/fam007e/hold/blob/main/docs/deployment.md" target="_blank" rel="noopener noreferrer" style={{ color: '#818cf8', textDecoration: 'underline' }}>Deployment Guide</a> to connect your Firebase project or run locally with <code>npm run dev</code>.
        </p>
      </section>
    </div>
  );
}
