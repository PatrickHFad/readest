'use client';

import clsx from 'clsx';
import { MdHome, MdMenuBook, MdOndemandVideo, MdRoute, MdStyle } from 'react-icons/md';

export type ReadProTab = 'hoje' | 'livros' | 'cards' | 'videos' | 'trilhas';

const TABS: { key: ReadProTab; label: string; href: string; Icon: typeof MdHome }[] = [
  { key: 'hoje', label: 'Hoje', href: '/hoje', Icon: MdHome },
  { key: 'livros', label: 'Livros', href: '/library', Icon: MdMenuBook },
  { key: 'cards', label: 'Cards', href: '/cards', Icon: MdStyle },
  { key: 'videos', label: 'Vídeos', href: '/videos', Icon: MdOndemandVideo },
  { key: 'trilhas', label: 'Trilhas', href: '/trilhas', Icon: MdRoute },
];

/**
 * Barra de baixo do ReadPro. Links comuns (carga completa da página), porque
 * cada tela tem regras de isolamento diferentes (o player de vídeo exige).
 */
const ReadProTabBar: React.FC<{ active: ReadProTab }> = ({ active }) => (
  <nav
    aria-label='ReadPro'
    className='border-base-300 bg-base-100 flex w-full shrink-0 border-t'
    style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
  >
    {TABS.map(({ key, label, href, Icon }) => (
      <a
        key={key}
        href={href}
        aria-current={key === active ? 'page' : undefined}
        className={clsx(
          'flex flex-1 flex-col items-center gap-0.5 py-2 text-xs',
          key === active ? 'text-primary font-semibold' : 'text-base-content/60',
        )}
      >
        <Icon size={24} />
        {label}
      </a>
    ))}
  </nav>
);

export default ReadProTabBar;
