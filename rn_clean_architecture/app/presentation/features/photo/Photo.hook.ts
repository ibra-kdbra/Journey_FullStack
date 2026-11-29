import {useEffect, useRef, useState} from 'react';

import {of} from 'rxjs';
import {exhaustMap} from 'rxjs/operators';

import {useUseCases} from 'presentation/providers/UseCaseProvider';
import {Hit} from 'domain/entities/photo';

export function useBloc() {
  const [isLoading, setLoading] = useState<boolean>(false);
  const [photos, setPhotos] = useState<Array<Hit>>([]);
  const [error, setError] = useState<string | null>(null);
  const [keyword, setKeyword] = useState<string>();
  const [canLoadMore, setLoadMore] = useState<boolean>(false);
  const {getPhoto: getPhotoUseCase} = useUseCases();
  let currentPageRef = useRef<number>(1);

  useEffect(() => {
    getPhotoPixabay(1);
  }, []);

  const getPhotoPixabay = (page: number, query?: string) => {
    setLoading(true);
    const resultPhoto = of(
      getPhotoUseCase.execute({page: page, query: query}),
    ).pipe(exhaustMap(value => value));
    resultPhoto.subscribe({
      next: result => {
        if (result.status === 'success') {
          const hits: Hit[] = result.data.hits ?? [];
          setError(null);
          if (page === 1) {
            setPhotos(hits);
          } else {
            setPhotos(prev => [...prev, ...hits]);
          }
          setLoadMore(hits.length >= 20);
        } else {
          setLoadMore(false);
          setError(result.error.message || 'Failed to load photos');
        }
      },
      error: (e: unknown) => {
        setLoadMore(false);
        setError(e instanceof Error ? e.message : 'Failed to load photos');
        setLoading(false);
      },
      complete: () => {
        setLoading(false);
      },
    });
  };

  const onLastValueChange = (text?: string) => {
    currentPageRef.current = 1;
    setKeyword(text);
    getPhotoPixabay(1, text);
  };

  const onEndReached = () => {
    if (canLoadMore) {
      currentPageRef.current += 1;
      getPhotoPixabay(currentPageRef.current, keyword);
    }
  };

  const onRefresh = () => {
    currentPageRef.current = 1;
    getPhotoPixabay(currentPageRef.current, keyword);
  };

  return {
    isLoading,
    error,
    photos,
    onLastValueChange,
    onEndReached,
    onRefresh,
  };
}
