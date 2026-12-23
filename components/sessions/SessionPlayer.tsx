"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  CheckCircle2,
  ExternalLink,
  FileVideo,
  LoaderCircle,
  PlayCircle,
  Video,
} from "lucide-react";

import {
  isSessionCompleted,
  markSessionCompleted,
} from "@/services/sessions/session-progress.service";

import type {
  SessionWithStatus,
} from "@/types/study-session";

interface SessionPlayerProps {
  readonly session: SessionWithStatus;
  readonly onCompleted?: () => void;
}

interface StatusCheck {
  readonly sessionId: string;
  readonly checking: boolean;
}

const ERROR_INVALID_ZOOM =
  "La sesión no dispone de un enlace de Zoom válido.";

const ERROR_REGISTER =
  "No se ha podido registrar la visualización de la sesión.";

export default function SessionPlayer({
  session,
  onCompleted,
}: SessionPlayerProps) {
  const hasRegistered = useRef(false);

  const [completed, setCompleted] = useState(false);

  const [statusCheck, setStatusCheck] = useState<StatusCheck>({
    sessionId: "",
    checking: true,
  });

  const [marking, setMarking] = useState(false);
  const [error, setError] = useState("");

  const checkingStatus =
    statusCheck.sessionId !== session.id ||
    statusCheck.checking;

  useEffect(() => {
    let cancelled = false;

    hasRegistered.current = false;
    setCompleted(false);
    setError("");
    setMarking(false);
    setStatusCheck({ sessionId: session.id, checking: true });

    async function syncSessionProgress() {
      try {
        const alreadyCompleted = await isSessionCompleted(session.id);

        if (cancelled) {
          return;
        }

        hasRegistered.current = alreadyCompleted;
        setCompleted(alreadyCompleted);

        // En diferido, abrir el reproductor equivale a registrar el acceso.
        // No se mide el tiempo ni el porcentaje de reproducción.
        if (
          !alreadyCompleted &&
          session.status === "ended" &&
          (session.zoomRecordingUrl?.trim().length ?? 0) > 0
        ) {
          setMarking(true);

          try {
            await markSessionCompleted(session.id);

            if (cancelled) {
              return;
            }

            hasRegistered.current = true;
            setCompleted(true);
            onCompleted?.();
          } catch (err) {
            if (process.env.NODE_ENV === "development") {
              console.error(err);
            }

            if (!cancelled) {
              hasRegistered.current = false;
              setError(ERROR_REGISTER);
            }
          } finally {
            if (!cancelled) {
              setMarking(false);
            }
          }
        }
      } catch (err) {
        if (process.env.NODE_ENV === "development") {
          console.error(err);
        }

        if (!cancelled) {
          setError(ERROR_REGISTER);
        }
      } finally {
        if (!cancelled) {
          setStatusCheck({ sessionId: session.id, checking: false });
        }
      }
    }

    void syncSessionProgress();

    return () => {
      cancelled = true;
    };
  }, [
    session.id,
    session.status,
    session.zoomRecordingUrl,
    onCompleted,
  ]);

  const registerSession = useCallback(async () => {
    if (hasRegistered.current) {
      return;
    }

    hasRegistered.current = true;

    try {
      await markSessionCompleted(session.id);
      setCompleted(true);
      onCompleted?.();
    } catch (err) {
      if (process.env.NODE_ENV === "development") {
        console.error(err);
      }

      hasRegistered.current = false;
      setError(ERROR_REGISTER);
    }
  }, [session.id, onCompleted]);

  async function handleManualMark() {
    if (marking || completed || checkingStatus) {
      return;
    }

    setMarking(true);
    setError("");

    try {
      await registerSession();
    } finally {
      setMarking(false);
    }
  }

  if (session.status === "live") {
    if (!session.zoomUrl.trim()) {
      return (
        <div className="session-player-error" role="alert">
          {ERROR_INVALID_ZOOM}
        </div>
      );
    }

    return (
      <div className="session-player">
        <div className="session-player__zoom-card">
          <div
            className="session-player__zoom-icon"
            aria-hidden="true"
          >
            <Video size={28} />
          </div>

          <div className="session-player__zoom-content">
            <span className="session-player__zoom-label">
              Sesión en directo
            </span>

            <h2 className="session-player__title">
              Acceso a la reunión por Zoom
            </h2>

            <p className="session-player__description">
              La reunión está disponible en directo. Puedes acceder
              desde este momento hasta que el administrador cierre
              la sesión.
            </p>

            <a
              href={session.zoomUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="session-player__zoom-button"
            >
              <ExternalLink size={17} aria-hidden="true" />
              Entrar a Zoom
            </a>
          </div>
        </div>

        <WatchedBar
          completed={completed}
          checkingStatus={checkingStatus}
          marking={marking}
          onMark={handleManualMark}
          error={error}
        />
      </div>
    );
  }

  if (session.status === "ended") {
    return (
      <div className="session-player">
        <div className="session-player__recording-card session-player__recording-card--main">
          <div
            className="session-player__recording-icon"
            aria-hidden="true"
          >
            <PlayCircle size={24} />
          </div>

          <div>
            <span className="session-player__zoom-label">
              Sesión en diferido
            </span>

            <h2 className="session-player__title">
              Grabación de la sesión
            </h2>

            <p className="session-player__description">
              La sesión en directo ya ha finalizado.
            </p>
          </div>
        </div>

        {session.zoomRecordingUrl && session.zoomRecordingUrl.trim() ? (
          <>
            <a
              href={session.zoomRecordingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="session-player__recording-link session-player__recording-link--large"
            >
              <ExternalLink size={17} aria-hidden="true" />
              Ver grabación
            </a>

            <div className="session-player__watched-bar" aria-live="polite">
              {marking || checkingStatus ? (
                <span className="session-player__watched-hint">
                  Registrando el acceso a la sesión...
                </span>
              ) : completed ? (
                <span className="session-player__watched-confirmed">
                  <CheckCircle2 size={18} />
                  Acceso a la sesión registrado.
                </span>
              ) : error ? (
                <>
                  <p className="session-player-error" role="alert">
                    {error}
                  </p>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={handleManualMark}
                    disabled={marking || checkingStatus}
                  >
                    Reintentar registro
                  </button>
                </>
              ) : null}
            </div>
          </>
        ) : (
          <div className="session-player__recording-pending">
            <FileVideo size={20} aria-hidden="true" />
            <span>
              La grabación todavía no ha sido publicada. Podrás
              acceder cuando el administrador añada el enlace.
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="session-player">
      <div className="session-player__upcoming-card">
        <CalendarIcon />

        <div>
          <span className="session-player__zoom-label">
            Próxima sesión
          </span>

          <h2 className="session-player__title">
            Todavía no está disponible el acceso
          </h2>

          <p className="session-player__description">
            El acceso a Zoom se habilitará 15 minutos antes de la
            hora de inicio.
          </p>
        </div>
      </div>
    </div>
  );
}

function CalendarIcon() {
  return (
    <div
      className="session-player__zoom-icon"
      aria-hidden="true"
    >
      <Video size={24} />
    </div>
  );
}

interface WatchedBarProps {
  readonly completed: boolean;
  readonly checkingStatus: boolean;
  readonly marking: boolean;
  readonly onMark: () => void;
  readonly error: string;
}

function WatchedBar({
  completed,
  checkingStatus,
  marking,
  onMark,
  error,
}: WatchedBarProps) {
  return (
    <>
      <div className="session-player__watched-bar">
        {completed ? (
          <span className="session-player__watched-confirmed">
            <CheckCircle2 size={18} />
            Ya has marcado esta sesión como vista.
          </span>
        ) : (
          <button
            type="button"
            className="btn-primary"
            onClick={onMark}
            disabled={marking || checkingStatus}
          >
            {marking ? (
              <>
                <LoaderCircle
                  size={16}
                  className="animate-spin"
                />
                Guardando...
              </>
            ) : (
              "Marcar como vista"
            )}
          </button>
        )}

        <span className="session-player__watched-hint">
          Cuando termines la sesión, márcala como vista para
          registrar tu progreso.
        </span>
      </div>

      {error && (
        <p className="session-player-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}