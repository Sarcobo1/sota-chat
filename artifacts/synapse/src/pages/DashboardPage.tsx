import { Server } from 'lucide-react';

export function DashboardPage() {
  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-white flex items-center gap-3">
            <Server className="w-8 h-8 text-primary" />
            Dashboard
          </h1>
          <p className="text-slate-500 font-medium mt-1">Welcome to your dashboard.</p>
        </div>
      </div>
    </div>
  );
}
