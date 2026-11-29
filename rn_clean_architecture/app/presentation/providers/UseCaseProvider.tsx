import React, {createContext, useContext} from 'react';

import {GetPhotoUseCase} from 'domain/usecases/photo/GetPhotoUseCase';

/**
 * The use cases the presentation layer may call. The composition root (App.tsx)
 * resolves them from the container and provides them here, so features depend
 * on this interface and never import the container themselves.
 */
export type UseCases = {
  getPhoto: Pick<GetPhotoUseCase, 'execute'>;
};

const UseCaseContext = createContext<UseCases | null>(null);

export const UseCaseProvider: React.FC<
  React.PropsWithChildren<{useCases: UseCases}>
> = ({useCases, children}) => (
  <UseCaseContext.Provider value={useCases}>{children}</UseCaseContext.Provider>
);

export function useUseCases(): UseCases {
  const useCases = useContext(UseCaseContext);
  if (!useCases) {
    throw new Error('useUseCases must be used inside a <UseCaseProvider>.');
  }
  return useCases;
}
