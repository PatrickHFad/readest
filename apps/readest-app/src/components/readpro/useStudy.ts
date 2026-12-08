'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useEnv } from '@/context/EnvContext';
import { useLibraryStore } from '@/store/libraryStore';
import { listItems, type StudyItem } from '@/utils/readpro';

/** Fila de estudo da conta + livros da estante deste aparelho. */
export const useStudy = () => {
  const { user } = useAuth();
  const { envConfig } = useEnv();
  const { library, setLibrary } = useLibraryStore();
  const [items, setItems] = useState<StudyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      setItems(await listItems());
      setError(null);
    } catch {
      setError('Sem conexão com a sua conta agora.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (library.length > 0) return;
    void (async () => {
      const appService = await envConfig.getAppService();
      setLibrary(await appService.loadLibraryBooks());
    })();
  }, [envConfig, library.length, setLibrary]);

  const books = library.filter((b) => !b.deletedAt);
  return { user, items, setItems, books, loading, error, reload };
};
