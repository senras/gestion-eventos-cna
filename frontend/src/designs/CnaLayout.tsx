import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/** Logo del CNA. Si existe /public/logo-cna.png se usa; si no, un isotipo provisional. */
export function CnaLogo({ size = 48 }: { size?: number }) {
  const [failed, setFailed] = useState(false);
  if (!failed) {
    return (
      <img
        src="/logo-cna.png"
        alt="Centro Nikkei Argentino"
        style={{ height: size }}
        className="w-auto object-contain"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Centro Nikkei Argentino">
      <circle cx="32" cy="32" r="30" fill="#fff" stroke="#55b1dd" strokeWidth="3" />
      <circle cx="32" cy="24" r="11" fill="#c8102e" />
      <text x="32" y="52" textAnchor="middle" fontSize="14" fontWeight="700" fill="#134f73" fontFamily="Inter, sans-serif">
        CNA
      </text>
    </svg>
  );
}

export function CnaLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const isPrivileged = Boolean(user && (user.global_role === 'admin' || (user.staff_event_ids?.length ?? 0) > 0));
  const isEventsRoot = pathname === '/';
  const isMyRegs = pathname === '/my-registrations';

  return (
    <div className="theme-cna min-h-screen bg-[#F7FBFE] text-[#0F2942]">
      <div className="h-1.5 bg-gradient-to-r from-[#0F2942] via-[#0284C7] to-[#38BDF8]" />
      <header className="border-b border-[#BAE6FD] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <Link to="/" className="flex items-center">
            <CnaLogo size={52} />
          </Link>

          <nav className="flex items-center gap-6 text-xs font-semibold uppercase tracking-widest">
            <Link
              to="/"
              className={`border-b-2 pb-1 transition ${
                isEventsRoot
                  ? 'border-[#0284C7] text-[#0F2942]'
                  : 'border-transparent text-[#0369A1] hover:border-[#0284C7] hover:text-[#0F2942]'
              }`}
            >
              {isPrivileged ? 'EVENTOS' : 'AGENDA'}
            </Link>
            {user && user.global_role !== 'admin' && (
              <Link
                to="/my-registrations"
                className={`border-b-2 pb-1 transition ${
                  isMyRegs
                    ? 'border-[#0284C7] text-[#0F2942]'
                    : 'border-transparent text-[#0369A1] hover:border-[#0284C7] hover:text-[#0F2942]'
                }`}
              >
                MIS INSCRIPCIONES
              </Link>
            )}
            {user ? (
              <div className="flex items-center gap-3 border-l border-[#BAE6FD] pl-5 normal-case tracking-normal">
                <div className="text-right">
                  <div className="text-xs font-semibold text-[#0F2942]">
                    {user.full_name.replace(/\s*\((Admin|Participante)\)\s*$/i, '')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="rounded p-1.5 text-[#0369A1] hover:bg-[#E0F2FE] hover:text-[#0F2942]"
                  title="Cerrar sesión"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link to="/login" className="rounded-md bg-[#0284C7] px-4 py-2 text-white transition hover:bg-[#0369A1]">
                Ingresar
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
      <footer className="border-t border-[#BAE6FD] py-4 text-center text-[11px] uppercase tracking-widest text-[#0284C7]">
        Centro Nikkei Argentino
      </footer>
    </div>
  );
}
