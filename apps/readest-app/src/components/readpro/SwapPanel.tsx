'use client';

import { updateItem, type StudyItem } from '@/utils/readpro';

/**
 * Fila cheia: em vez de bloquear, pergunta qual dos ativos pausar para dar
 * lugar ao novo. O pausado volta para "Depois", nada é apagado.
 */
const SwapPanel: React.FC<{
  incoming: StudyItem;
  active: StudyItem[];
  onDone: (changed: StudyItem[]) => void;
  onCancel: () => void;
}> = ({ incoming, active, onDone, onCancel }) => {
  const swap = async (out: StudyItem) => {
    const paused = await updateItem(out.id, { status: 'fila' });
    const started = await updateItem(incoming.id, { status: 'ativo' });
    onDone([paused, started]);
  };
  return (
    <div className='eink-bordered bg-base-200 fixed inset-x-4 bottom-24 z-50 rounded-xl p-4 shadow-lg'>
      <p className='mb-3 text-sm'>
        Sua fila está cheia. Pausar qual para começar <b>{incoming.title}</b>?
      </p>
      <ul className='mb-3 flex flex-col gap-2'>
        {active.map((a) => (
          <li key={a.id}>
            <button
              type='button'
              className='btn btn-sm eink-bordered w-full justify-start truncate'
              onClick={() => void swap(a)}
            >
              Pausar: {a.title}
            </button>
          </li>
        ))}
      </ul>
      <button type='button' className='btn btn-ghost btn-sm w-full' onClick={onCancel}>
        Cancelar
      </button>
    </div>
  );
};

export default SwapPanel;
