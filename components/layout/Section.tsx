import React from 'react';

export default function Section({
  id,
  title,
  subtitle,
  actions,
  children,
  className = '',
}: {
  id?: string;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`py-8 space-y-4 ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {title && (
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-white">{title}</h2>
            )}
            {subtitle && <p className="text-sm text-slate-400 mt-0.5">{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
