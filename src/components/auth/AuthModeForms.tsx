import React from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  Sparkles,
} from 'lucide-react';

export interface AuthLoginFormProps {
  existingCodeOrName: string;
  onChangeCodeOrName: (value: string) => void;
  existingPin: string;
  onChangePin: (value: string) => void;
  showExistingPin: boolean;
  onToggleShowPin: () => void;
  isEmailInput: boolean;
  needsLegacyMigration: boolean;
  legacyFriendCodeInput: string;
  onChangeLegacyFriendCode: (value: string) => void;
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export const AuthLoginForm: React.FC<AuthLoginFormProps> = ({
  existingCodeOrName,
  onChangeCodeOrName,
  existingPin,
  onChangePin,
  showExistingPin,
  onToggleShowPin,
  isEmailInput,
  needsLegacyMigration,
  legacyFriendCodeInput,
  onChangeLegacyFriendCode,
  isSubmitting,
  onSubmit,
}) => {
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <label
          htmlFor="existing-account-input"
          className="block text-xs font-bold text-slate-800 mb-1"
        >
          ชื่อบัญชี / รหัสเพื่อน / อีเมล
        </label>
        <input
          id="existing-account-input"
          type="text"
          value={existingCodeOrName}
          onChange={(e) => onChangeCodeOrName(e.target.value)}
          placeholder="เช่น กานต์จอมบลัฟ, CT89... หรืออีเมล"
          maxLength={80}
          autoComplete="username"
          className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-semibold text-slate-900 placeholder:text-stone-400 focus:outline-none focus:border-amber-700 focus:bg-white transition-colors min-h-[44px]"
        />
      </div>

      <div>
        <label
          htmlFor="existing-pin-input"
          className="block text-xs font-bold text-slate-800 mb-1"
        >
          {needsLegacyMigration
            ? 'ตั้งรหัส PIN 4 หลักใหม่สำหรับบัญชีนี้'
            : 'รหัส PIN / รหัสผ่าน'}
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="existing-pin-input"
            type={showExistingPin ? 'text' : 'password'}
            inputMode={isEmailInput ? 'text' : 'numeric'}
            maxLength={32}
            value={existingPin}
            onChange={(e) => onChangePin(e.target.value.slice(0, 32))}
            placeholder={
              isEmailInput ? 'กรอกรหัสผ่าน' : 'กรอกรหัส PIN 4 หลัก'
            }
            autoComplete="current-password"
            className="w-full pl-10 pr-11 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-mono font-bold tabular-nums text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:text-stone-400 focus:outline-none focus:border-amber-700 focus:bg-white transition-colors min-h-[44px]"
          />
          <button
            type="button"
            onClick={onToggleShowPin}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-slate-700 transition-colors cursor-pointer"
            aria-label={showExistingPin ? 'ซ่อนรหัส' : 'แสดงรหัส'}
          >
            {showExistingPin ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {needsLegacyMigration && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl space-y-1.5">
          <label
            htmlFor="legacy-friend-code-input"
            className="block text-xs font-bold text-amber-950"
          >
            ยืนยันบัญชีเดิมด้วย Friend Code (เช่น CT891234)
          </label>
          <input
            id="legacy-friend-code-input"
            type="text"
            value={legacyFriendCodeInput}
            onChange={(e) => onChangeLegacyFriendCode(e.target.value)}
            placeholder="กรอก Friend Code ของบัญชีเดิม"
            maxLength={20}
            className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-sm font-mono font-bold text-slate-900 focus:outline-none focus:border-amber-700 transition-colors"
          />
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full py-3 px-5 bg-amber-800 hover:bg-amber-900 disabled:opacity-50 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[46px] whitespace-nowrap"
      >
        {isSubmitting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <LogIn className="w-4 h-4" />
        )}
        <span>{isSubmitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}</span>
        {!isSubmitting && <ArrowRight className="w-4 h-4" />}
      </button>
    </form>
  );
};

export interface AuthSignupFormProps {
  accountName: string;
  onChangeAccountName: (value: string) => void;
  nameAvailability: 'idle' | 'checking' | 'available' | 'taken';
  createPin: string;
  onChangeCreatePin: (value: string) => void;
  showCreatePin: boolean;
  onToggleShowCreatePin: () => void;
  isSubmitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export const AuthSignupForm: React.FC<AuthSignupFormProps> = ({
  accountName,
  onChangeAccountName,
  nameAvailability,
  createPin,
  onChangeCreatePin,
  showCreatePin,
  onToggleShowCreatePin,
  isSubmitting,
  onSubmit,
}) => {
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label
            htmlFor="account-name-input"
            className="block text-xs font-bold text-slate-800"
          >
            ตั้งชื่อบัญชี (ไม่ซ้ำกับผู้อื่น)
          </label>
          {nameAvailability === 'checking' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>ตรวจชื่อ...</span>
            </span>
          )}
          {nameAvailability === 'available' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>ใช้ได้</span>
            </span>
          )}
          {nameAvailability === 'taken' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600">
              <AlertCircle className="w-3.5 h-3.5" />
              <span>ชื่อซ้ำแล้ว</span>
            </span>
          )}
        </div>
        <input
          id="account-name-input"
          type="text"
          value={accountName}
          onChange={(e) => onChangeAccountName(e.target.value)}
          placeholder="เช่น กานต์จอมบลัฟ, หนูเนยสด"
          maxLength={40}
          className={`w-full px-3.5 py-2.5 bg-stone-50 border rounded-xl text-sm font-semibold text-slate-900 placeholder:text-stone-400 focus:outline-none focus:bg-white transition-colors min-h-[44px] ${
            nameAvailability === 'taken'
              ? 'border-rose-400 focus:border-rose-500'
              : 'border-stone-300 focus:border-amber-700'
          }`}
        />
      </div>

      <div>
        <label
          htmlFor="create-pin-input"
          className="block text-xs font-bold text-slate-800 mb-1"
        >
          ตั้งรหัส PIN ตัวเลข 4 หลัก
        </label>
        <div className="relative">
          <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="create-pin-input"
            type={showCreatePin ? 'text' : 'password'}
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={4}
            value={createPin}
            onChange={(e) =>
              onChangeCreatePin(
                e.target.value.replace(/[^0-9]/g, '').slice(0, 4)
              )
            }
            placeholder="ตัวเลข 4 หลัก เช่น 2468"
            className="w-full pl-10 pr-11 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-mono font-bold tabular-nums tracking-[0.2em] text-slate-900 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-stone-400 focus:outline-none focus:border-amber-700 focus:bg-white transition-colors min-h-[44px]"
          />
          <button
            type="button"
            onClick={onToggleShowCreatePin}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-slate-700 transition-colors cursor-pointer"
            aria-label={showCreatePin ? 'ซ่อน PIN' : 'แสดง PIN'}
          >
            {showCreatePin ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      <button
        type="submit"
        disabled={isSubmitting || nameAvailability === 'taken'}
        className="w-full py-3 px-5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-sm rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 min-h-[46px] whitespace-nowrap"
      >
        {isSubmitting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Sparkles className="w-4 h-4 text-amber-300" />
        )}
        <span>
          {isSubmitting ? 'กำลังสร้างบัญชี...' : 'สร้างบัญชีและเข้าเล่น'}
        </span>
        {!isSubmitting && <ArrowRight className="w-4 h-4" />}
      </button>
    </form>
  );
};
