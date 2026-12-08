'use client';

import clsx from 'clsx';
import type { IconType } from 'react-icons';
import BookCover from '@/components/BookCover';
import type { Book } from '@/types/book';

// Peças visuais do ReadPro. Cores: superfícies e texto vêm do tema do app
// (claro/escuro/e-ink); o verde é o acento da marca, legível nos dois modos.
export const ACCENT = 'text-[#2F7A66]';
export const ACCENT_BG = 'bg-[#2F7A66] text-white';

export const PageShell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <main
    className='flex-1 overflow-y-auto px-5 pb-8'
    style={{ paddingTop: 'max(env(safe-area-inset-top), 20px)' }}
  >
    {children}
  </main>
);

export const PageHeader: React.FC<{ eyebrow?: string; title: string; subtitle?: string }> = ({
  eyebrow,
  title,
  subtitle,
}) => (
  <header className='mb-6'>
    {eyebrow && (
      <p className={clsx('mb-1 text-xs font-semibold uppercase tracking-wider', ACCENT)}>
        {eyebrow}
      </p>
    )}
    <h1 className='text-3xl font-bold tracking-tight'>{title}</h1>
    {subtitle && <p className='text-base-content/60 mt-1 text-sm'>{subtitle}</p>}
  </header>
);

export const SectionTitle: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({
  children,
  right,
}) => (
  <div className='mb-3 flex items-baseline justify-between'>
    <h2 className='text-lg font-semibold'>{children}</h2>
    {right && <span className='text-base-content/50 text-xs'>{right}</span>}
  </div>
);

export const Card: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <div className={clsx('eink-bordered bg-base-200 rounded-2xl p-4', className)}>{children}</div>
);

export const EmptyState: React.FC<{
  Icon: IconType;
  title: string;
  text: string;
  children?: React.ReactNode;
}> = ({ Icon, title, text, children }) => (
  <div className='eink-bordered bg-base-200 flex flex-col items-center rounded-2xl px-6 py-8 text-center'>
    <span className={clsx('mb-3 rounded-full bg-[#2F7A66]/10 p-3', ACCENT)}>
      <Icon size={28} />
    </span>
    <p className='font-semibold'>{title}</p>
    <p className='text-base-content/60 mt-1 text-sm'>{text}</p>
    {children && <div className='mt-4 w-full'>{children}</div>}
  </div>
);

export const Progress: React.FC<{ value: number }> = ({ value }) => (
  <div className='bg-base-300 h-1.5 w-full overflow-hidden rounded-full'>
    <div
      className='h-full rounded-full bg-[#2F7A66]'
      style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
    />
  </div>
);

/** Capa em tamanho fixo (a capa do app ocupa toda a largura do pai). */
export const Cover: React.FC<{ book: Book; w: number }> = ({ book, w }) => (
  <div
    className='shrink-0 overflow-hidden rounded-md shadow-sm'
    style={{ width: w, height: Math.round(w * 1.5) }}
  >
    <BookCover book={book} />
  </div>
);

export const Thumb: React.FC<{ src: string | null; w: number }> = ({ src, w }) => (
  <div
    className='bg-base-300 shrink-0 overflow-hidden rounded-md'
    style={{ width: w, aspectRatio: '16 / 9' }}
  >
    {src && <img src={src} alt='' className='h-full w-full object-cover' />}
  </div>
);

export const Chip: React.FC<{
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}> = ({ active, onClick, children }) => (
  <button
    type='button'
    onClick={onClick}
    className={clsx(
      'eink-bordered shrink-0 rounded-full px-3 py-1.5 text-sm',
      active ? ACCENT_BG : 'bg-base-200 text-base-content/70',
    )}
  >
    {children}
  </button>
);
