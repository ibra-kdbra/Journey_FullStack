import React from 'react';

import {container, TYPES} from 'di';
import {GetPhotoUseCase} from 'domain/usecases/photo/GetPhotoUseCase';
import Photo from 'presentation/features/photo';
import {
  UseCaseProvider,
  UseCases,
} from 'presentation/providers/UseCaseProvider';

// Composition root: the only place the UI layer touches the container.
const useCases: UseCases = {
  getPhoto: container.get<GetPhotoUseCase>(TYPES.GetPhotoUseCase),
};

function App(): React.JSX.Element {
  return (
    <UseCaseProvider useCases={useCases}>
      <Photo />
    </UseCaseProvider>
  );
}
export default App;
