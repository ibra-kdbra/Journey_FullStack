import {Hit as HitModel, Photos as PhotosModel} from 'data/models/photo';
import {Hit, Photos} from 'domain/entities/photo';
import {DomainError} from 'domain/entities/Result';
import {ErrorType} from 'common/helper/APIHelper';

export function toHit(model: HitModel): Hit {
  return {
    id: model.id,
    pageURL: model.pageURL,
    type: model.type,
    tags: model.tags,
    previewURL: model.previewURL,
    previewWidth: model.previewWidth,
    previewHeight: model.previewHeight,
    webformatURL: model.webformatURL,
    webformatWidth: model.webformatWidth,
    webformatHeight: model.webformatHeight,
    largeImageURL: model.largeImageURL,
    imageWidth: model.imageWidth,
    imageHeight: model.imageHeight,
    imageSize: model.imageSize,
    views: model.views,
    downloads: model.downloads,
    collections: model.collections,
    likes: model.likes,
    comments: model.comments,
    userId: model.userId,
    user: model.user,
    userImageURL: model.userImageURL,
  };
}

export function toPhotos(model: PhotosModel | undefined): Photos {
  return {
    total: model?.total,
    totalHits: model?.totalHits,
    hits: (model?.hits ?? []).map(toHit),
  };
}

export function toDomainError(errors: ErrorType[] | ErrorType): DomainError {
  const first = Array.isArray(errors) ? errors[0] : errors;
  return {
    code: first?.code ?? 'UNKNOWN',
    message: first?.message ?? 'Failed to load photos',
  };
}
