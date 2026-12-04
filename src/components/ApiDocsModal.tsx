import { X, Database, KeyRound, MapPin, ShieldCheck } from 'lucide-react';

interface ApiDocsModalProps {
  open: boolean;
  onClose: () => void;
  supabaseConfigured: boolean;
  googleMapsConfigured: boolean;
}

export function ApiDocsModal({
  open,
  onClose,
  supabaseConfigured,
  googleMapsConfigured,
}: ApiDocsModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1E0F09]/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-docs-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto bg-[#FFFBF5] text-[#2A160D] rounded-t-3xl sm:rounded-2xl border border-[#E5D1B8] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 bg-[#FFFBF5]/95 backdrop-blur-md border-b border-[#E5D1B8]">
          <h2 id="api-docs-title" className="text-lg font-bold tracking-tight">
            Database Schema & External API Keys
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#4A2C1D] hover:bg-[#FAF3E8] transition-colors"
            aria-label="Close documentation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-6 text-sm leading-relaxed text-[#4A2C1D]">
          <div className="p-4 rounded-xl bg-[#FAF3E8] border border-[#E5D1B8]">
            <p className="font-semibold text-[#2A160D] mb-1">Built-in MVP Mode Active</p>
            <p>
              GALI KA ZAIQA works immediately without external keys using its Express API and local
              persistent store. A complete production PostgreSQL schema with Row Level Security
              (RLS) and a single-vendor-per-order trigger is ready in{' '}
              <code className="font-mono text-xs bg-[#FFFBF5] px-1.5 py-0.5 rounded border border-[#E5D1B8]">
                supabase/schema.sql
              </code>
              .
            </p>
          </div>

          <section className="space-y-2">
            <div className="flex items-center gap-2 text-[#2A160D] font-semibold">
              <Database className="w-4 h-4 text-[#EA580C]" />
              <h3>1. Supabase (Hosted PostgreSQL & Auth)</h3>
              <span className="text-xs font-normal text-[#7A5441] ml-auto">
                {supabaseConfigured ? 'Configured' : 'Optional for hosted DB'}
              </span>
            </div>
            <p>
              To connect your own Supabase project, run{' '}
              <code className="font-mono text-xs bg-[#FAF3E8] px-1 py-0.5 rounded">
                supabase/schema.sql
              </code>{' '}
              in the Supabase SQL Editor and set these environment variables:
            </p>
            <ul className="space-y-1 font-mono text-xs bg-[#2A160D] text-[#FFFBF5] p-3.5 rounded-xl">
              <li>SUPABASE_URL=https://your-project.supabase.co</li>
              <li>SUPABASE_SERVICE_ROLE_KEY=your-server-service-role-key</li>
              <li>VITE_SUPABASE_URL=https://your-project.supabase.co</li>
              <li>VITE_SUPABASE_ANON_KEY=your-public-anon-key</li>
            </ul>
          </section>

          <section className="space-y-2">
            <div className="flex items-center gap-2 text-[#2A160D] font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#EA580C]" />
              <h3>2. Admin Access Passcode</h3>
            </div>
            <p>
              Set <code className="font-mono text-xs bg-[#FAF3E8] px-1 py-0.5 rounded">ADMIN_PASSCODE</code>{' '}
              in server environment secrets, or use the first-run Admin Claim form inside the Admin
              tab to set a password hashed with <code className="font-mono text-xs">scrypt</code>.
            </p>
          </section>

          <section className="space-y-2">
            <div className="flex items-center gap-2 text-[#2A160D] font-semibold">
              <MapPin className="w-4 h-4 text-[#EA580C]" />
              <h3>3. Google Maps Platform (Optional)</h3>
              <span className="text-xs font-normal text-[#7A5441] ml-auto">
                {googleMapsConfigured ? 'Configured' : 'Using built-in GPS + areas'}
              </span>
            </div>
            <p>
              Without a key, GALI KA ZAIQA uses browser geolocation (<code className="font-mono text-xs">navigator.geolocation</code>)
              and Pakistani neighborhood coordinates for nearby stall distances. Add{' '}
              <code className="font-mono text-xs bg-[#FAF3E8] px-1 py-0.5 rounded">
                VITE_GOOGLE_MAPS_API_KEY
              </code>{' '}
              when enabling live Places street autocomplete or map pins.
            </p>
          </section>

          <section className="space-y-2">
            <div className="flex items-center gap-2 text-[#2A160D] font-semibold">
              <KeyRound className="w-4 h-4 text-[#EA580C]" />
              <h3>4. SMS OTP & Digital Wallets (Future Extensions)</h3>
            </div>
            <p>
              This MVP supports Email/Password auth and Cash on Delivery (COD). Adding phone OTP or
              JazzCash/EasyPaisa payments later requires server-side merchant/SMS credentials.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
