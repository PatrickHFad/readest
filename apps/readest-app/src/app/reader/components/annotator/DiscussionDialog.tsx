import clsx from 'clsx';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from '@/hooks/useTranslation';
import {
  addBookComment,
  deleteBookComment,
  getCommentAuthorName,
  isSamePassage,
  listBookComments,
  type BookComment,
} from '@/utils/discussion';
import Dialog from '@/components/Dialog';

export interface DiscussionTarget {
  bookKey: string;
  bookHash?: string;
  bookTitle?: string;
  cfi?: string;
  quote?: string;
}

interface DiscussionDialogProps {
  isOpen: boolean;
  target: DiscussionTarget;
  onGoTo?: (cfi: string) => void;
  onClose: () => void;
}

type Scope = 'passage' | 'book';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

const DiscussionDialog: React.FC<DiscussionDialogProps> = ({ isOpen, target, onGoTo, onClose }) => {
  const _ = useTranslation();
  const { user } = useAuth();
  const [comments, setComments] = useState<BookComment[]>([]);
  const [scope, setScope] = useState<Scope>(target.quote ? 'passage' : 'book');
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setComments(await listBookComments(target.bookKey));
    } catch {
      setError(_('Não foi possível carregar a discussão.'));
    } finally {
      setLoading(false);
    }
  }, [target.bookKey, _]);

  useEffect(() => {
    if (isOpen && user) void load();
  }, [isOpen, user, load]);

  const visible = useMemo(
    () => (scope === 'passage' ? comments.filter((c) => isSamePassage(c, target.quote)) : comments),
    [comments, scope, target.quote],
  );

  const handleSend = async () => {
    const body = draft.trim();
    if (!body || !user) return;
    setSending(true);
    setError('');
    try {
      const saved = await addBookComment({
        authorName: getCommentAuthorName(user),
        bookKey: target.bookKey,
        bookHash: target.bookHash,
        bookTitle: target.bookTitle,
        cfi: scope === 'passage' ? target.cfi : undefined,
        quote: scope === 'passage' ? target.quote : undefined,
        body,
      });
      setComments((prev) => [saved, ...prev]);
      setDraft('');
    } catch {
      setError(_('Não foi possível enviar o comentário.'));
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteBookComment(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setError(_('Não foi possível apagar o comentário.'));
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      title={_('Discussão')}
      onClose={onClose}
      aboveKeyboard
      boxClassName='sm:w-[90%]! sm:h-auto sm:max-h-[90vh]! sm:max-w-xl!'
    >
      <div className='flex flex-col gap-3 pb-2'>
        {!user ? (
          <p className='text-base-content/70 text-sm'>
            {_('Entre na sua conta para ver e participar da discussão.')}
          </p>
        ) : (
          <>
            {target.quote && (
              <div className='flex gap-2'>
                {(['passage', 'book'] as Scope[]).map((value) => (
                  <button
                    key={value}
                    type='button'
                    className={clsx(
                      'btn btn-sm eink-bordered',
                      scope === value ? 'btn-contrast' : 'btn-ghost',
                    )}
                    onClick={() => setScope(value)}
                  >
                    {value === 'passage' ? _('Este trecho') : _('Livro todo')}
                  </button>
                ))}
              </div>
            )}

            {scope === 'passage' && target.quote && (
              <blockquote className='border-base-content/30 text-base-content/80 max-h-32 overflow-y-auto border-l-4 ps-3 text-sm italic'>
                {target.quote}
              </blockquote>
            )}

            <div className='flex flex-col gap-2'>
              <textarea
                className='textarea textarea-bordered eink-bordered min-h-20 w-full text-base'
                placeholder={
                  scope === 'passage'
                    ? _('O que você achou deste trecho?')
                    : _('Escreva um comentário sobre o livro')
                }
                maxLength={4000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
              />
              <div className='flex justify-end'>
                <button
                  type='button'
                  className='btn btn-contrast btn-sm'
                  disabled={sending || !draft.trim()}
                  onClick={() => void handleSend()}
                >
                  {sending ? _('Enviando…') : _('Comentar')}
                </button>
              </div>
            </div>

            {error && <p className='text-error text-sm'>{error}</p>}

            <div className='flex flex-col gap-3'>
              {loading ? (
                <p className='text-base-content/60 text-sm'>{_('Carregando…')}</p>
              ) : visible.length === 0 ? (
                <p className='text-base-content/60 text-sm'>
                  {scope === 'passage'
                    ? _('Ninguém comentou este trecho ainda.')
                    : _('Ninguém comentou este livro ainda.')}
                </p>
              ) : (
                visible.map((comment) => {
                  const canGoTo =
                    !!onGoTo && !!comment.cfi && comment.book_hash === target.bookHash;
                  return (
                    <div key={comment.id} className='bg-base-200 eink-bordered rounded-lg p-3'>
                      <div className='flex items-baseline justify-between gap-2 text-xs'>
                        <span className='font-semibold'>{comment.author_name}</span>
                        <span className='text-base-content/60'>
                          {formatDate(comment.created_at)}
                        </span>
                      </div>
                      {scope === 'book' && comment.quote && (
                        <button
                          type='button'
                          disabled={!canGoTo}
                          className='text-base-content/70 mt-2 line-clamp-3 w-full border-l-2 ps-2 text-start text-xs italic'
                          onClick={() => canGoTo && onGoTo?.(comment.cfi!)}
                        >
                          {comment.quote}
                        </button>
                      )}
                      <p className='mt-2 whitespace-pre-wrap text-sm'>{comment.body}</p>
                      {comment.user_id === user.id && (
                        <div className='mt-1 flex justify-end'>
                          <button
                            type='button'
                            className='btn btn-ghost btn-xs'
                            onClick={() => void handleDelete(comment.id)}
                          >
                            {_('Apagar')}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
};

export default DiscussionDialog;
