import React from 'react';
import { ShoppingBag, X, Trash2, Maximize2 } from 'lucide-react';
import { AdminTab } from '../types';
import { ShoppingAssistantChat } from './ShoppingAssistantChat';

interface Props {
  onClose: () => void;
  isEn: boolean;
  language: 'id' | 'en';
  canCurate: boolean;
  /** ID user sesi: kunci riwayat chat di sessionStorage (tidak terlihat akun lain). */
  userId?: string;
  communityName?: string;
  onNavigate: (tab: AdminTab) => void;
}

/**
 * Asisten Belanja sebagai panel kanan yang berdampingan dengan konten (model sama dengan Asisten AI
 * Pengelola): di layar lebar tidak menutupi halaman, dibuka/ditutup dari header admin.
 * Riwayat chat sama dengan halaman penuh.
 */
export const ShoppingAssistantPanel: React.FC<Props> = ({ onClose, isEn, language, canCurate, userId, communityName, onNavigate }) => {
  // Di bawah breakpoint lg panel melayang di atas halaman, jadi ditutup agar menu tujuan terlihat.
  const closeIfOverlay = () => {
    if (!window.matchMedia('(min-width: 1024px)').matches) onClose();
  };

  return (
    <aside
      aria-labelledby="shopping-assistant-panel-title"
      className="fixed inset-0 z-40 bg-white flex flex-col sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[400px] sm:shadow-2xl sm:border-l sm:border-gray-200 lg:static lg:z-auto lg:shadow-none lg:w-[380px] xl:w-[420px] shrink-0"
    >
      <div className="flex flex-col h-full min-h-0 font-poppins">
        <ShoppingAssistantChat
          isEn={isEn}
          language={language}
          canCurate={canCurate}
          userId={userId}
          onNavigate={onNavigate}
          variant="panel"
          onProposalApplied={closeIfOverlay}
          renderToolbar={({ hasMessages, clear }) => (
            <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-gray-200 shrink-0">
              <div className="min-w-0">
                <h2 id="shopping-assistant-panel-title" className="text-sm font-semibold text-[#1F1F1F] flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-[#66000E] shrink-0" />
                  <span className="truncate">{isEn ? 'Shopping Assistant' : 'Asisten Belanja'}</span>
                </h2>
                {communityName && <p className="text-[11px] text-gray-400 truncate">{communityName}</p>}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {hasMessages && (
                  <button
                    onClick={clear}
                    className="p-1.5 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 cursor-pointer"
                    title={isEn ? 'Clear chat' : 'Hapus percakapan'}
                    aria-label={isEn ? 'Clear chat' : 'Hapus percakapan'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => {
                    onNavigate('shopping-assistant');
                    onClose();
                  }}
                  className="p-1.5 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 cursor-pointer"
                  title={isEn ? 'Open full page' : 'Buka halaman penuh'}
                  aria-label={isEn ? 'Open full page' : 'Buka halaman penuh'}
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-md text-gray-500 hover:text-gray-800 hover:bg-gray-100 cursor-pointer"
                  title={isEn ? 'Close' : 'Tutup'}
                  aria-label={isEn ? 'Close' : 'Tutup'}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        />
      </div>
    </aside>
  );
};
