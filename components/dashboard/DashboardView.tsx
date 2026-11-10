"use client";

import { useCallback, useEffect, useState } from "react";

import DashboardHeader from "./DashboardHeader";
import DashboardInfo from "./DashboardInfo";
import DashboardNextUnlocks from "./DashboardNextUnlocks";
import DashboardPendingQuestionnaire from "./DashboardPendingQuestionnaire";
import DashboardProgress from "./DashboardProgress";
import DashboardQuickActions from "./DashboardQuickActions";

import {
  getDashboardData,
  type DashboardData,
} from "@/services/dashboard/dashboard.service";

import "@/components/styles/dashboard.css";

const DASHBOARD_LOAD_ERROR =
  "No se ha podido cargar el panel principal.";

const DASHBOARD_LOADING =
  "Cargando panel...";

const DASHBOARD_REFRESH_INTERVAL = 30_000;

export default function DashboardView() {
  const [dashboard, setDashboard] =
    useState<DashboardData | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError("");
      }

      try {
        const data =
          await getDashboardData();

        setDashboard(data);
        setError("");
      } catch (loadError) {
        if (
          process.env.NODE_ENV ===
          "development"
        ) {
          console.error(loadError);
        }

        // En una actualización silenciosa conservamos
        // los últimos datos válidos del participante.
        if (!silent) {
          setError(DASHBOARD_LOAD_ERROR);
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;

    async function loadInitialDashboard() {
      setLoading(true);
      setError("");

      try {
        const data =
          await getDashboardData();

        if (!cancelled) {
          setDashboard(data);
        }
      } catch (loadError) {
        if (
          process.env.NODE_ENV ===
          "development"
        ) {
          console.error(loadError);
        }

        if (!cancelled) {
          setError(
            DASHBOARD_LOAD_ERROR,
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    function refreshDashboard() {
      if (
        cancelled ||
        document.visibilityState !== "visible"
      ) {
        return;
      }

      void loadDashboard(true);
    }

    void loadInitialDashboard();

    const interval = window.setInterval(
      refreshDashboard,
      DASHBOARD_REFRESH_INTERVAL,
    );

    window.addEventListener(
      "focus",
      refreshDashboard,
    );

    document.addEventListener(
      "visibilitychange",
      refreshDashboard,
    );

    window.addEventListener(
      "alpha-help:progress-updated",
      refreshDashboard,
    );

    return () => {
      cancelled = true;

      window.clearInterval(interval);

      window.removeEventListener(
        "focus",
        refreshDashboard,
      );

      document.removeEventListener(
        "visibilitychange",
        refreshDashboard,
      );

      window.removeEventListener(
        "alpha-help:progress-updated",
        refreshDashboard,
      );
    };
  }, [loadDashboard]);

  if (loading) {
    return (
      <section
        className="dashboard-loading"
        role="status"
        aria-live="polite"
      >
        <p>{DASHBOARD_LOADING}</p>
      </section>
    );
  }

  if (error || !dashboard) {
    return (
      <section
        className="dashboard-error"
        role="alert"
      >
        <p>
          {error ||
            DASHBOARD_LOAD_ERROR}
        </p>
      </section>
    );
  }

  return (
    <section className="dashboard">
      <DashboardHeader
        participantCode={
          dashboard.participantCode
        }
      />

      <DashboardPendingQuestionnaire
        preCompleted={
          dashboard.preCompleted
        }
      />

      <DashboardProgress
        preCompleted={
          dashboard.preCompleted
        }
        postCompleted={
          dashboard.postCompleted
        }
        completedSessions={
          dashboard.completedSessions
        }
        totalSessions={
          dashboard.totalSessions
        }
        completedMaterials={
          dashboard.completedMaterials
        }
        totalMaterials={
          dashboard.totalMaterials
        }
      />

      <DashboardQuickActions />

      <DashboardNextUnlocks
        nextSession={
          dashboard.nextSession
        }
        nextMaterial={
          dashboard.nextMaterial
        }
      />

      <DashboardInfo />
    </section>
  );
}