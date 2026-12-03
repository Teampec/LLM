import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Database, Layers, Server } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError, cmsApi } from '../../services/api';
import { getDefaultRouteForRole } from '../../shared/navigation';
import type { ModuleKey, ModuleShellMetadata } from '../../shared/types';
import { EmptyState, ErrorState, LoadingSkeleton } from '../common/StateViews';

export function ModuleShellPage({ moduleKey }: { moduleKey: ModuleKey }) {
  const { token, user, navigate } = useAuth();
  const [meta, setMeta] = useState<ModuleShellMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadModuleMeta = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await cmsApi.getModuleShell(token, moduleKey);
      setMeta(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to load module architecture metadata.',
      );
    } finally {
      setLoading(false);
    }
  }, [moduleKey, token]);

  useEffect(() => {
    void loadModuleMeta();
  }, [loadModuleMeta]);

  if (loading && !meta) {
    return <LoadingSkeleton rows={3} />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadModuleMeta()} />;
  }

  if (!meta) {
    return (
      <EmptyState
        title="Module workspace not available"
        description="Module metadata could not be loaded for this route."
      />
    );
  }

  const returnPath = user ? getDefaultRouteForRole(user.role) : '/login';

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {meta.portalLabel} · {meta.readinessStatus}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900">
            {meta.title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">{meta.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => navigate(returnPath)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Dashboard
        </button>
      </div>

      {/* Module Architectural Readiness Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2.5 text-slate-900">
            <Layers className="h-4 w-4 text-blue-700" />
            <h2 className="text-sm font-semibold">Planned Capabilities</h2>
          </div>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
            {meta.plannedCapabilities.map((cap) => (
              <li key={cap} className="leading-relaxed">
                {cap}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2.5 text-slate-900">
            <Server className="h-4 w-4 text-blue-700" />
            <h2 className="text-sm font-semibold">Target REST Endpoints</h2>
          </div>
          <ul className="mt-4 space-y-2">
            {meta.plannedEndpoints.map((ep) => (
              <li
                key={ep}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
              >
                {ep}
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2.5 text-slate-900">
            <Database className="h-4 w-4 text-blue-700" />
            <h2 className="text-sm font-semibold">MySQL Schema Entities</h2>
          </div>
          <ul className="mt-4 space-y-2">
            {meta.schemaTables.map((table) => (
              <li
                key={table}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
              >
                {table}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Empty Ready Workspace Placeholder */}
      <EmptyState
        title={`${meta.title} shell is wired and role-verified`}
        description="Navigation routing, server-side RBAC enforcement, and layout scaffolding are complete. Full business workflows for this module will be implemented in the next phase."
        actionLabel="Return to Portal Overview"
        onAction={() => navigate(returnPath)}
      />
    </div>
  );
}
