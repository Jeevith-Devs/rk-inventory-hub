import { ArrowLeft, ArrowRight, Pencil, Printer } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface PrintFloatingBarProps {
  docType: string;
  docNumber?: string | null;
  status?: string | null;
  fromName?: string;
  toName?: string;
  amount?: number | null;
  amountLabel?: string;
  issuedDate?: string | null;
  dueDate?: string | null;
  dueLabel?: string;
  onBack: () => void;
  onEdit?: () => void;
  onPrint: () => void;
}

function formatINR(amount: number | null | undefined): string {
  const val = amount || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val);
}

function formatDateSafe(dateStr?: string | null): string {
  if (!dateStr) return '-';
  try {
    return format(new Date(dateStr), 'MMM dd, yyyy');
  } catch {
    return dateStr;
  }
}

export function PrintFloatingBar({
  docType,
  docNumber,
  status,
  fromName = 'RK Enterprises',
  toName = 'Customer',
  amount,
  amountLabel = 'TOTAL',
  issuedDate,
  dueDate,
  dueLabel = 'DUE',
  onBack,
  onEdit,
  onPrint,
}: PrintFloatingBarProps) {
  const isPaidOrAccepted =
    status === 'Paid' || status === 'Accepted';

  return (
    <div className="no-print fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[94vw] max-w-[460px]">
      <div className="rounded-[24px] bg-[#0B0F14] border border-white/15 p-4 sm:p-5 text-white shadow-[0_24px_60px_rgba(0,0,0,0.85)]">
        {/* Top Row: Doc Type + Number + Status */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-white leading-tight">
              {docType}
            </h3>
            <p className="text-xs font-mono text-slate-400 mt-0.5 truncate">
              {docNumber || 'Loading...'}
            </p>
          </div>
          {status && (
            <span
              className={cn(
                'px-2.5 py-0.5 rounded-lg text-[11px] font-bold tracking-wide shrink-0',
                isPaidOrAccepted
                  ? 'bg-[#D4F53C]/15 text-[#D4F53C] border border-[#D4F53C]/30'
                  : 'bg-[#0187DE]/20 text-[#5cb8ff] border border-[#0187DE]/35'
              )}
            >
              {status}
            </span>
          )}
        </div>

        {/* Middle Row: Party -> Party (No PFP icons) */}
        <div className="mt-3.5 flex items-center gap-2">
          <div className="flex-1 min-w-0 rounded-xl bg-[#0B1437] border border-white/10 px-3 py-2">
            <p className="text-xs font-semibold text-white truncate">{fromName}</p>
          </div>

          <div className="h-8 w-8 rounded-full bg-[#0B1437] border border-white/10 flex items-center justify-center shrink-0">
            <ArrowRight className="h-3.5 w-3.5 text-[#D4F53C]" />
          </div>

          <div className="flex-1 min-w-0 rounded-xl bg-[#0B1437] border border-white/10 px-3 py-2">
            <p className="text-xs font-semibold text-white truncate">{toName}</p>
          </div>
        </div>

        {/* Amount & Dates Row */}
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
              {amountLabel}
            </span>
            <span className="text-xl sm:text-2xl font-extrabold font-mono text-white tracking-tight">
              {amount !== undefined && amount !== null ? formatINR(amount) : '-'}
            </span>
          </div>

          <div className="flex items-center gap-4 text-right">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                ISSUED
              </span>
              <span className="text-xs font-semibold text-white">
                {formatDateSafe(issuedDate)}
              </span>
            </div>
            {dueDate && (
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                  {dueLabel}
                </span>
                <span className="text-xs font-semibold text-white">
                  {formatDateSafe(dueDate)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Action Row: Back, Edit, Print */}
        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            title="Go Back"
            className="h-11 w-11 rounded-full bg-[#0B1A5C] hover:bg-[#132985] border border-white/10 text-white flex items-center justify-center transition-colors shrink-0 active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          {onEdit && (
            <button
              type="button"
              onClick={onEdit}
              title="Edit"
              className="h-11 w-11 rounded-full bg-[#0B1A5C] hover:bg-[#132985] border border-white/10 text-white flex items-center justify-center transition-colors shrink-0 active:scale-95"
            >
              <Pencil className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onPrint}
            className="flex-1 h-11 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-[#0B0F14] font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.98]"
          >
            <Printer className="h-4 w-4" />
            <span>Print {docType}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
